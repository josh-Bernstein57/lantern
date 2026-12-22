using Jellyfin.Plugin.Lantern.Ai;
using MediaBrowser.Model.Tasks;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern.Tasks;

/// <summary>Keeps search by description up to date.</summary>
/// <param name="index">The descriptions.</param>
/// <param name="ai">The AI servers.</param>
/// <param name="quietTime">Whether anyone is watching.</param>
/// <param name="logger">The log.</param>
public class DescriptionsTask(LibraryIndex index, AiClient ai, QuietTime quietTime, ILogger<DescriptionsTask> logger) : IScheduledTask
{
    /// <inheritdoc />
    public string Name => "Read descriptions for search";

    /// <inheritdoc />
    public string Key => "LanternDescriptions";

    /// <inheritdoc />
    public string Description => "Has the AI server read the descriptions of new films and shows, so they can be searched by what they're about. Waits while someone is watching.";

    /// <inheritdoc />
    public string Category => "Lantern";

    /// <inheritdoc />
    public async Task ExecuteAsync(IProgress<double> progress, CancellationToken cancellationToken)
    {
        if (!AiClient.CanCompare)
        {
            return;
        }

        if (!await quietTime.RunAsync(token => index.UpdateAsync(progress, token), cancellationToken).ConfigureAwait(false))
        {
            logger.LogInformation("Someone is watching: the descriptions will be read later");
            await ai.FreeMemoryAsync().ConfigureAwait(false);
        }
    }

    /// <inheritdoc />
    public IEnumerable<TaskTriggerInfo> GetDefaultTriggers() =>
    [
        new TaskTriggerInfo { Type = TaskTriggerInfoType.IntervalTrigger, IntervalTicks = TimeSpan.FromHours(3).Ticks }
    ];
}

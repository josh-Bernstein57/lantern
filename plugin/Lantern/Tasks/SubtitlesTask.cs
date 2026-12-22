using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.Json;
using Jellyfin.Data.Enums;
using Jellyfin.Plugin.Lantern.Ai;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.MediaEncoding;
using MediaBrowser.Controller.Providers;
using MediaBrowser.Controller.Subtitles;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.Globalization;
using MediaBrowser.Model.IO;
using MediaBrowser.Model.Tasks;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern.Tasks;

/// <summary>Makes subtitles for videos without any, from what is said in them.</summary>
/// <param name="library">The library.</param>
/// <param name="encoder">Knows where FFmpeg is.</param>
/// <param name="subtitles">Puts subtitles in their place.</param>
/// <param name="providers">Refreshes the videos.</param>
/// <param name="fileSystem">The file system.</param>
/// <param name="localization">Knows the languages.</param>
/// <param name="ai">The AI servers.</param>
/// <param name="quietTime">Whether anyone is watching.</param>
/// <param name="logger">The log.</param>
public class SubtitlesTask(
    ILibraryManager library,
    IMediaEncoder encoder,
    ISubtitleManager subtitles,
    IProviderManager providers,
    IFileSystem fileSystem,
    ILocalizationManager localization,
    AiClient ai,
    QuietTime quietTime,
    ILogger<SubtitlesTask> logger) : IScheduledTask
{
    private static readonly TimeSpan _pieceLength = TimeSpan.FromMinutes(10);

    /// <inheritdoc />
    public string Name => "Make missing subtitles";

    /// <inheritdoc />
    public string Key => "LanternSubtitles";

    /// <inheritdoc />
    public string Description => "Writes down what is said in films and episodes without subtitles. Off until turned on in Lantern's settings. Stops when someone starts watching.";

    /// <inheritdoc />
    public string Category => "Lantern";

    /// <summary>Videos already tried that gave nothing, so as not to try them every night.</summary>
    private static string SkippedPath => Path.Combine(Plugin.Instance!.DataFolderPath, "no-subtitles.json");

    /// <summary>Writes lines as an SRT file.</summary>
    /// <param name="lines">The lines.</param>
    /// <returns>The file's text.</returns>
    public static string ToSrt(IEnumerable<SpokenLine> lines)
    {
        static string At(double seconds) => TimeSpan.FromSeconds(seconds).ToString(@"hh\:mm\:ss\,fff", CultureInfo.InvariantCulture);
        var text = new StringBuilder();
        var number = 0;
        foreach (var line in lines)
        {
            text.Append(CultureInfo.InvariantCulture, $"{++number}\n{At(line.Start)} --> {At(line.End)}\n{line.Text}\n\n");
        }

        return text.ToString();
    }

    /// <inheritdoc />
    public IEnumerable<TaskTriggerInfo> GetDefaultTriggers() =>
    [
        new TaskTriggerInfo { Type = TaskTriggerInfoType.DailyTrigger, TimeOfDayTicks = TimeSpan.FromHours(2).Ticks, MaxRuntimeTicks = TimeSpan.FromHours(5).Ticks }
    ];

    /// <inheritdoc />
    public async Task ExecuteAsync(IProgress<double> progress, CancellationToken cancellationToken)
    {
        if (!Plugin.Config.MakeSubtitles || !AiClient.CanListen)
        {
            return;
        }

        if (!await quietTime.RunAsync(token => MakeAllAsync(progress, token), cancellationToken).ConfigureAwait(false))
        {
            logger.LogInformation("Someone is watching: the missing subtitles will be made later");
            await ai.FreeMemoryAsync().ConfigureAwait(false);
        }
    }

    private static HashSet<Guid> ReadSkipped()
    {
        try
        {
            return File.Exists(SkippedPath) ? JsonSerializer.Deserialize<HashSet<Guid>>(File.ReadAllText(SkippedPath)) ?? [] : [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private async Task MakeAllAsync(IProgress<double> progress, CancellationToken cancellationToken)
    {
        var skipped = ReadSkipped();
        var videos = library.GetItemList(new InternalItemsQuery
            {
                IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Episode],
                HasSubtitles = false,
                Recursive = true,
                IsVirtualItem = false,
                // What was just added is likely to be watched next
                OrderBy = [(ItemSortBy.DateCreated, Database.Implementations.Enums.SortOrder.Descending)]
            })
            .OfType<Video>()
            .Where(video => video.IsFileProtocol && video.VideoType == VideoType.VideoFile && !skipped.Contains(video.Id))
            .ToList();

        for (var i = 0; i < videos.Count; i++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var hasSubtitles = false;
            try
            {
                hasSubtitles = await MakeAsync(videos[i], cancellationToken).ConfigureAwait(false);
            }
            catch (HttpRequestException e)
            {
                // The server is off or set up wrongly: that's no fault of the video's
                logger.LogError(e, "The speech recognition server doesn't answer as it should");
                return;
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogWarning(e, "Couldn't make subtitles for {Path}", videos[i].Path);
            }

            if (!hasSubtitles)
            {
                skipped.Add(videos[i].Id);
                Directory.CreateDirectory(Path.GetDirectoryName(SkippedPath)!);
                await File.WriteAllTextAsync(SkippedPath, JsonSerializer.Serialize(skipped), cancellationToken).ConfigureAwait(false);
            }

            progress.Report(100.0 * (i + 1) / videos.Count);
        }
    }

    private async Task<bool> MakeAsync(Video video, CancellationToken cancellationToken)
    {
        var length = TimeSpan.FromTicks(video.RunTimeTicks ?? 0);
        var lines = new List<SpokenLine>();
        var languages = new List<string>();
        var folder = Directory.CreateTempSubdirectory("lantern-");
        try
        {
            var file = Path.Combine(folder.FullName, "sound.flac");
            for (var start = TimeSpan.Zero; start < length; start += _pieceLength)
            {
                await ExtractSoundAsync(video.Path, start, file, cancellationToken).ConfigureAwait(false);
                var (language, spoken) = await ai.ListenAsync(file, cancellationToken).ConfigureAwait(false);
                lines.AddRange(spoken.Select(line => line with { Start = line.Start + start.TotalSeconds, End = line.End + start.TotalSeconds }));
                if (language is not null && spoken.Count > 0)
                {
                    languages.Add(language);
                }
            }
        }
        finally
        {
            folder.Delete(true);
        }

        if (lines.Count == 0)
        {
            return false;
        }

        // The language of most of the film: a song in the credits may be in another
        var spokenLanguage = languages.GroupBy(language => language).MaxBy(group => group.Count())?.Key;
        var code = spokenLanguage is null ? null : localization.FindLanguageInfo(spokenLanguage)?.ThreeLetterISOLanguageName;
        using var stream = new MemoryStream(Encoding.UTF8.GetBytes(ToSrt(lines)));
        await subtitles.UploadSubtitle(video, new SubtitleResponse { Format = "srt", Language = code ?? "und", Stream = stream }).ConfigureAwait(false);
        providers.QueueRefresh(video.Id, new MetadataRefreshOptions(new DirectoryService(fileSystem)), RefreshPriority.High);
        logger.LogInformation("Made subtitles for {Path}: {Count} lines", video.Path, lines.Count);
        return true;
    }

    private async Task ExtractSoundAsync(string path, TimeSpan start, string output, CancellationToken cancellationToken)
    {
        var info = new ProcessStartInfo(encoder.EncoderPath) { UseShellExecute = false, CreateNoWindow = true };
        string[] arguments =
        [
            "-nostdin", "-v", "error", "-y",
            "-ss", start.TotalSeconds.ToString(CultureInfo.InvariantCulture), "-t", _pieceLength.TotalSeconds.ToString(CultureInfo.InvariantCulture),
            "-i", "file:" + path, "-map", "0:a:0", "-ac", "1", "-ar", "16000", "-c:a", "flac", output
        ];
        foreach (var argument in arguments)
        {
            info.ArgumentList.Add(argument);
        }

        using var process = Process.Start(info) ?? throw new InvalidOperationException("FFmpeg didn't start.");
        try
        {
            await process.WaitForExitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
            process.Kill(true);
            await process.WaitForExitAsync(CancellationToken.None).ConfigureAwait(false);
            throw;
        }

        if (process.ExitCode != 0)
        {
            throw new InvalidOperationException($"FFmpeg couldn't take the sound out (code {process.ExitCode}).");
        }
    }
}

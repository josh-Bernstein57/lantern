using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;

namespace Jellyfin.Plugin.Lantern;

/// <summary>AI work shares the graphics card with video conversion, so it waits until nobody is watching.</summary>
public class QuietTime
{
    private readonly ISessionManager _sessions;

    /// <summary>Initializes a new instance of the <see cref="QuietTime"/> class.</summary>
    /// <param name="sessions">The devices connected.</param>
    public QuietTime(ISessionManager sessions)
    {
        _sessions = sessions;
    }

    /// <summary>Gets a value indicating whether something is playing.</summary>
    public bool IsSomeoneWatching => _sessions.Sessions.Any(session => session.NowPlayingItem is not null);

    /// <summary>Gets a value indicating whether a video is being converted.</summary>
    public bool IsConverting => _sessions.Sessions.Any(session => session.TranscodingInfo is { IsVideoDirect: false });

    /// <summary>Does work until it's done or something starts playing.</summary>
    /// <param name="work">The work, which stops when its token says so.</param>
    /// <param name="cancellationToken">Stops the work for other reasons.</param>
    /// <returns>Whether the work got to its end.</returns>
    public async Task<bool> RunAsync(Func<CancellationToken, Task> work, CancellationToken cancellationToken)
    {
        using var source = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        void OnPlaybackStart(object? sender, PlaybackProgressEventArgs args) => source.Cancel();
        _sessions.PlaybackStart += OnPlaybackStart;
        try
        {
            if (IsSomeoneWatching)
            {
                return false;
            }

            await work(source.Token).ConfigureAwait(false);
            return true;
        }
        catch (OperationCanceledException) when (source.IsCancellationRequested && !cancellationToken.IsCancellationRequested)
        {
            return false;
        }
        finally
        {
            _sessions.PlaybackStart -= OnPlaybackStart;
        }
    }
}

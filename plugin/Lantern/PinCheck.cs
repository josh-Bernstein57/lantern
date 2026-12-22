using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using MediaBrowser.Common.Extensions;
using MediaBrowser.Controller;

namespace Jellyfin.Plugin.Lantern;

/// <summary>Checks profiles' PINs, which Lantern keeps with each person's preferences.</summary>
public class PinCheck
{
    private const string PreferenceName = "lanternPin";
    private const int Rounds = 5000;
    private const int FreeTries = 5;
    private static readonly TimeSpan _firstWait = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan _longestWait = TimeSpan.FromHours(1);

    private readonly IDisplayPreferencesManager _preferences;
    private readonly ConcurrentDictionary<Guid, (int Count, DateTime Until)> _tries = new();
    private readonly Lock _lock = new();

    /// <summary>Initializes a new instance of the <see cref="PinCheck"/> class.</summary>
    /// <param name="preferences">People's preferences.</param>
    public PinCheck(IDisplayPreferencesManager preferences)
    {
        _preferences = preferences;
    }

    /// <summary>Checks a PIN against what Lantern stored: a salt and a PBKDF2 hash, both hexadecimal.</summary>
    /// <param name="pin">The PIN entered.</param>
    /// <param name="stored">What was stored.</param>
    /// <returns>Whether it's the one.</returns>
    public static bool IsRight(string pin, string stored)
    {
        var parts = stored.Split(':');
        if (parts.Length != 2 || parts[1].Length != 64 || !parts[1].All(char.IsAsciiHexDigit))
        {
            return false;
        }

        // The salt goes in as its text, as in Lantern
        var hash = Rfc2898DeriveBytes.Pbkdf2(Encoding.UTF8.GetBytes(pin), Encoding.UTF8.GetBytes(parts[0]), Rounds, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(hash, Convert.FromHexString(parts[1]));
    }

    /// <summary>Whether a profile has a PIN.</summary>
    /// <param name="userId">Whose.</param>
    /// <returns>True when it has.</returns>
    public bool HasPin(Guid userId) => GetStored(userId).Length > 0;

    /// <summary>Tries a PIN. After five wrong ones there's a wait, which doubles with every further one.</summary>
    /// <param name="userId">Whose PIN.</param>
    /// <param name="pin">The PIN entered.</param>
    /// <returns>Whether it's right, and how many seconds to wait before the next try.</returns>
    public (bool IsRight, int Wait) Try(Guid userId, string pin)
    {
        // One at a time, or many at once would get around the count
        lock (_lock)
        {
            _tries.TryGetValue(userId, out var tries);
            var wait = tries.Until - DateTime.UtcNow;
            if (wait > TimeSpan.Zero)
            {
                return (false, (int)Math.Ceiling(wait.TotalSeconds));
            }

            if (IsRight(pin, GetStored(userId)))
            {
                _tries.TryRemove(userId, out _);
                return (true, 0);
            }

            var count = tries.Count + 1;
            wait = count < FreeTries
                ? TimeSpan.Zero
                : TimeSpan.FromSeconds(Math.Min(_longestWait.TotalSeconds, _firstWait.TotalSeconds * Math.Pow(2, count - FreeTries)));
            _tries[userId] = (count, DateTime.UtcNow + wait);
            return (false, (int)wait.TotalSeconds);
        }
    }

    private string GetStored(Guid userId) =>
        _preferences.ListCustomItemDisplayPreferences(userId, "usersettings".GetMD5(), "emby")
            .GetValueOrDefault(PreferenceName) ?? string.Empty;
}

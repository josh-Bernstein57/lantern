using System.Security.Claims;

namespace Jellyfin.Plugin.Lantern.Api;

/// <summary>Reads what the server knows about who's calling.</summary>
public static class ClaimsExtensions
{
    /// <summary>Whose session it is.</summary>
    /// <param name="user">The caller.</param>
    /// <returns>Their id, or an empty one for API keys.</returns>
    public static Guid GetUserId(this ClaimsPrincipal user) => Guid.TryParse(user.Get("Jellyfin-UserId"), out var id) ? id : Guid.Empty;

    /// <summary>Reads one of the server's claims.</summary>
    /// <param name="user">The caller.</param>
    /// <param name="claim">Which claim.</param>
    /// <returns>Its value.</returns>
    public static string Get(this ClaimsPrincipal user, string claim) => user.FindFirstValue(claim) ?? string.Empty;
}

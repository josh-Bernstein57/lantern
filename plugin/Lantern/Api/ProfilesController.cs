using System.Net.Mime;
using Jellyfin.Data;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Common.Extensions;
using MediaBrowser.Controller.Authentication;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Net;
using MediaBrowser.Controller.Session;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern.Api;

/// <summary>A profile in the household.</summary>
/// <param name="Id">Whose it is.</param>
/// <param name="Name">Their name.</param>
/// <param name="PrimaryImageTag">Their picture.</param>
/// <param name="HasPin">Whether opening it takes a PIN.</param>
/// <param name="NeedsPassword">Whether it only opens with the password.</param>
public record ProfileInfo(Guid Id, string Name, string? PrimaryImageTag, bool HasPin, bool NeedsPassword);

/// <summary>What it takes to open a profile.</summary>
/// <param name="Pin">Its PIN, if it has one.</param>
public record OpenProfileRequest(string? Pin);

/// <summary>Why a profile stays closed.</summary>
/// <param name="Wait">How many seconds to wait before the next try.</param>
public record ClosedProfile(int Wait);

/// <summary>
/// Profiles of a household: on a device where one of them is signed in, the others open without a password. The
/// administrator says who belongs to it.
/// </summary>
[ApiController]
[Authorize]
[Route("Lantern/Profiles")]
[Produces(MediaTypeNames.Application.Json)]
public class ProfilesController(IUserManager users, ISessionManager sessions, PinCheck pins, ILogger<ProfilesController> logger) : ControllerBase
{
    private bool IsMember => Plugin.Config.Household.Contains(User.GetUserId());

    /// <summary>Lists the household's profiles.</summary>
    /// <returns>The profiles.</returns>
    [HttpGet]
    public ActionResult<IEnumerable<ProfileInfo>> GetProfiles()
    {
        if (!IsMember)
        {
            return Forbid();
        }

        return Ok(Plugin.Config.Household
            .Select(id => users.GetUserById(id))
            .Where(user => user is not null && !user.HasPermission(PermissionKind.IsDisabled))
            .Select(user =>
            {
                var hasPin = pins.HasPin(user!.Id);
                return new ProfileInfo(user.Id, user.Username, users.GetUserDto(user).PrimaryImageTag, hasPin, NeedsPassword(user, hasPin));
            }));
    }

    /// <summary>Opens someone's profile on the device that asks.</summary>
    /// <param name="id">Whose.</param>
    /// <param name="request">The PIN.</param>
    /// <returns>Their session, or 401 with how long to wait when the PIN is wrong.</returns>
    [HttpPost("{id}/Open")]
    public async Task<ActionResult<AuthenticationResult>> OpenAsync(Guid id, [FromBody] OpenProfileRequest request)
    {
        if (!IsMember || !Plugin.Config.Household.Contains(id) || users.GetUserById(id) is not { } user || user.HasPermission(PermissionKind.IsDisabled))
        {
            return Forbid();
        }

        var hasPin = pins.HasPin(id);
        if (NeedsPassword(user, hasPin))
        {
            return Forbid();
        }

        if (hasPin && id != User.GetUserId())
        {
            var (isRight, wait) = pins.Try(id, request.Pin ?? string.Empty);
            if (!isRight)
            {
                logger.LogInformation("Wrong PIN for {Name} from {Address}", user.Username, HttpContext.Connection.RemoteIpAddress);
                return StatusCode(StatusCodes.Status401Unauthorized, new ClosedProfile(wait));
            }
        }

        try
        {
            return await sessions.AuthenticateDirect(new AuthenticationRequest
            {
                UserId = id,
                Username = user.Username,
                App = User.Get("Jellyfin-Client"),
                AppVersion = User.Get("Jellyfin-Version"),
                DeviceId = User.Get("Jellyfin-DeviceId"),
                DeviceName = User.Get("Jellyfin-Device"),
                RemoteEndPoint = HttpContext.Connection.RemoteIpAddress?.ToString()
            }).ConfigureAwait(false);
        }
        catch (Exception e) when (e is SecurityException or AuthenticationException)
        {
            // Not allowed now or on this device
            return Forbid();
        }
    }

    /// <summary>An administrator's profile runs the server: without a PIN it doesn't open to everyone.</summary>
    private static bool NeedsPassword(Database.Implementations.Entities.User user, bool hasPin) =>
        user.HasPermission(PermissionKind.IsAdministrator) && !hasPin;
}

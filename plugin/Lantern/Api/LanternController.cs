using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Net.Mime;
using Jellyfin.Plugin.Lantern.Ai;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern.Api;

/// <summary>What the plugin can do as it's set up.</summary>
/// <param name="Version">The plugin's version.</param>
/// <param name="Household">Whether this person shares profiles with others.</param>
/// <param name="Requests">Whether titles can be requested.</param>
/// <param name="Search">Whether titles can be found by description.</param>
/// <param name="Recaps">Whether recaps can be written.</param>
public record PluginAbilities(string Version, bool Household, bool Requests, bool Search, bool Recaps);

/// <summary>A recap.</summary>
/// <param name="Text">What has happened so far.</param>
public record RecapResult(string Text);

/// <summary>Whether a connection works.</summary>
/// <param name="Ok">Whether it does.</param>
/// <param name="Message">What's wrong, if anything.</param>
public record TestResult(bool Ok, string Message);

/// <summary>What the plugin can do, search by description and recaps.</summary>
[ApiController]
[Authorize]
[Route("Lantern")]
[Produces(MediaTypeNames.Application.Json)]
public class LanternController(
    ILibraryManager library,
    IUserManager users,
    LibraryIndex index,
    Recaps recaps,
    AiClient ai,
    SeerrClient seerr,
    QuietTime quietTime,
    ILogger<LanternController> logger) : ControllerBase
{
    /// <summary>Tells what the plugin can do as it's set up.</summary>
    /// <returns>What it can do.</returns>
    [HttpGet("Info")]
    public ActionResult<PluginAbilities> GetInfo() => new PluginAbilities(
        Plugin.Instance!.Version.ToString(),
        Plugin.Config.Household.Contains(User.GetUserId()),
        SeerrClient.IsSetUp,
        AiClient.CanCompare,
        AiClient.CanWrite);

    /// <summary>Finds films and shows by what they're about.</summary>
    /// <param name="query">The description.</param>
    /// <param name="cancellationToken">Stops the search.</param>
    /// <returns>Their ids, the best match first.</returns>
    [HttpGet("Search")]
    public async Task<ActionResult<IReadOnlyList<Guid>>> SearchAsync([FromQuery, Required, StringLength(300)] string query, CancellationToken cancellationToken)
    {
        if (users.GetUserById(User.GetUserId()) is not { } user)
        {
            return Forbid();
        }

        if (!AiClient.CanCompare)
        {
            return NotFound();
        }

        try
        {
            return Ok(await index.SearchAsync(query, user, 12, cancellationToken).ConfigureAwait(false));
        }
        catch (Exception e) when (e is HttpRequestException or InvalidOperationException)
        {
            logger.LogWarning(e, "Search by description failed");
            return StatusCode(StatusCodes.Status502BadGateway);
        }
    }

    /// <summary>Writes what has happened in a video up to where the person asking stopped.</summary>
    /// <param name="itemId">The film or episode.</param>
    /// <param name="language">The language to write in, such as "en-US".</param>
    /// <param name="cancellationToken">Stops the work.</param>
    /// <returns>The recap; 204 when there's nothing to go by, 409 while the graphics card is needed for a video.</returns>
    [HttpPost("Recap/{itemId}")]
    public async Task<ActionResult<RecapResult>> WriteRecapAsync(Guid itemId, [FromQuery] string? language, CancellationToken cancellationToken)
    {
        if (users.GetUserById(User.GetUserId()) is not { } user)
        {
            return Forbid();
        }

        if (!AiClient.CanWrite || library.GetItemById(itemId) is not Video video || !video.IsVisibleStandalone(user))
        {
            return NotFound();
        }

        if (quietTime.IsConverting)
        {
            return Conflict();
        }

        try
        {
            var text = await recaps.WriteAsync(video, user, GetLanguageName(language), cancellationToken).ConfigureAwait(false);
            return text is null ? NoContent() : new RecapResult(text);
        }
        catch (Exception e) when (e is HttpRequestException or InvalidOperationException)
        {
            logger.LogWarning(e, "The recap of {ItemId} failed", itemId);
            return StatusCode(StatusCodes.Status502BadGateway);
        }
    }

    /// <summary>Tries the connections as they're saved.</summary>
    /// <param name="what">Which one: seerr, chat or descriptions.</param>
    /// <param name="cancellationToken">Stops the test.</param>
    /// <returns>Whether it works.</returns>
    [HttpPost("Test/{what}")]
    [Authorize(Policy = "RequiresElevation")]
    public async Task<ActionResult<TestResult>> TestAsync(string what, CancellationToken cancellationToken)
    {
        try
        {
            switch (what)
            {
                case "seerr":
                    var seerrId = await seerr.FindUserAsync(User.GetUserId(), cancellationToken).ConfigureAwait(false);
                    return new TestResult(true, seerrId is null ? "Connected, but you have no account in Seerr yet. Import Jellyfin's users there." : "Connected.");
                case "chat":
                    var answer = await ai.WriteAsync("Answer with the single word: ready", "Are you ready?", cancellationToken).ConfigureAwait(false);
                    return new TestResult(answer.Length > 0, answer.Length > 0 ? "The model answers." : "The model gave an empty answer.");
                case "descriptions":
                    var vector = await ai.EmbedAsync(["a lighthouse"], true, cancellationToken).ConfigureAwait(false);
                    return new TestResult(vector[0].Length > 0, "The model works. Titles are read by the task \"Read descriptions for search\".");
                default:
                    return NotFound();
            }
        }
        catch (Exception e) when (e is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            return new TestResult(false, e.Message);
        }
    }

    private static string GetLanguageName(string? code)
    {
        try
        {
            // Only names of real languages get into what the model is told
            var culture = CultureInfo.GetCultureInfo(code ?? "en", true);
            return culture.IsNeutralCulture ? culture.EnglishName : culture.Parent.EnglishName;
        }
        catch (CultureNotFoundException)
        {
            return "English";
        }
    }
}

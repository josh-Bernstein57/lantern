using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Net;
using System.Net.Mime;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern.Api;

/// <summary>How far a title is.</summary>
public enum TitleState
{
    /// <summary>Not in the library, and not asked for.</summary>
    None,

    /// <summary>Waits for approval.</summary>
    Pending,

    /// <summary>Approved, on its way.</summary>
    Processing,

    /// <summary>Some seasons are in the library.</summary>
    Partial,

    /// <summary>In the library.</summary>
    Available,

    /// <summary>Asked for and declined.</summary>
    Declined
}

/// <summary>A film or show that can be requested.</summary>
/// <param name="Id">Its id at TMDB.</param>
/// <param name="Type">movie or tv.</param>
/// <param name="Name">Its name.</param>
/// <param name="Year">When it came out.</param>
/// <param name="Overview">What it's about.</param>
/// <param name="PosterPath">Its poster at TMDB.</param>
/// <param name="State">How far it is.</param>
/// <param name="ItemId">Its id in the library, once it's there.</param>
public record RequestTitle(int Id, string Type, string Name, int? Year, string? Overview, string? PosterPath, TitleState State, string? ItemId);

/// <summary>A season of a show.</summary>
/// <param name="Number">Its number.</param>
/// <param name="Name">Its name.</param>
/// <param name="Episodes">How many episodes it has.</param>
/// <param name="State">How far it is.</param>
public record RequestSeason(int Number, string Name, int Episodes, TitleState State);

/// <summary>What to request.</summary>
/// <param name="Id">The id at TMDB.</param>
/// <param name="Type">movie or tv.</param>
/// <param name="Seasons">Which seasons of a show.</param>
public record TitleRequest(int Id, [RegularExpression("^(movie|tv)$")] string Type, int[]? Seasons);

/// <summary>Requests through Seerr, each in the name of whoever makes it.</summary>
[ApiController]
[Authorize]
[Route("Lantern/Requests")]
[Produces(MediaTypeNames.Application.Json)]
public class RequestsController(SeerrClient seerr, ILogger<RequestsController> logger) : ControllerBase
{
    private const int MaxListed = 20;

    /// <summary>Finds films and shows, whether or not they're in the library.</summary>
    /// <param name="query">What to look for.</param>
    /// <param name="cancellationToken">Stops the search.</param>
    /// <returns>What was found.</returns>
    [HttpGet("Search")]
    public Task<ActionResult<List<RequestTitle>>> SearchAsync([FromQuery, Required, StringLength(200)] string query, CancellationToken cancellationToken) => AsUserAsync(async seerrId =>
    {
        var answer = await seerr.SendAsync(HttpMethod.Get, "search?query=" + Uri.EscapeDataString(query), seerrId, null, cancellationToken).ConfigureAwait(false);
        return (answer?["results"]?.AsArray() ?? [])
            .Where(result => result?["mediaType"]?.GetValue<string>() is "movie" or "tv")
            .Select(result => ToTitle(result!, result!["mediaType"]!.GetValue<string>(), result["mediaInfo"]))
            .Take(MaxListed)
            .ToList();
    });

    /// <summary>Lists what the person asking has requested, the latest first.</summary>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>Their requests.</returns>
    [HttpGet]
    public Task<ActionResult<List<RequestTitle>>> GetOwnAsync(CancellationToken cancellationToken) => AsUserAsync(async seerrId =>
    {
        var path = string.Create(CultureInfo.InvariantCulture, $"request?take={MaxListed}&sort=added&requestedBy={seerrId}");
        var answer = await seerr.SendAsync(HttpMethod.Get, path, seerrId, null, cancellationToken).ConfigureAwait(false);
        var requests = (answer?["results"]?.AsArray() ?? []).Where(request => request?["media"]?["tmdbId"] is not null)
            .DistinctBy(request => (request!["type"]?.GetValue<string>(), request["media"]!["tmdbId"]!.GetValue<int>()));
        // Requests come without names
        var titles = await Task.WhenAll(requests.Select(async request =>
        {
            var type = request!["type"]?.GetValue<string>() == "tv" ? "tv" : "movie";
            var media = request["media"]!;
            var id = media["tmdbId"]!.GetValue<int>();
            var details = await seerr.SendAsync(HttpMethod.Get, string.Create(CultureInfo.InvariantCulture, $"{type}/{id}"), seerrId, null, cancellationToken).ConfigureAwait(false);
            var title = ToTitle(details!, type, media);
            const int Declined = 3;
            return request["status"]?.GetValue<int>() == Declined && title.State is (TitleState.None or TitleState.Pending)
                ? title with { State = TitleState.Declined }
                : title;
        })).ConfigureAwait(false);
        return titles.ToList();
    });

    /// <summary>Lists a show's seasons.</summary>
    /// <param name="id">The show's id at TMDB.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The seasons, without the specials.</returns>
    [HttpGet("Shows/{id:int}/Seasons")]
    public Task<ActionResult<List<RequestSeason>>> GetSeasonsAsync(int id, CancellationToken cancellationToken) => AsUserAsync(async seerrId =>
    {
        var show = await seerr.SendAsync(HttpMethod.Get, string.Create(CultureInfo.InvariantCulture, $"tv/{id}"), seerrId, null, cancellationToken).ConfigureAwait(false);
        var states = GetSeasonStates(show?["mediaInfo"]);
        return (show?["seasons"]?.AsArray() ?? [])
            .Where(season => season?["seasonNumber"]?.GetValue<int>() > 0)
            .Select(season =>
            {
                var number = season!["seasonNumber"]!.GetValue<int>();
                return new RequestSeason(number, season["name"]?.GetValue<string>() ?? string.Empty, season["episodeCount"]?.GetValue<int>() ?? 0, states.GetValueOrDefault(number));
            })
            .ToList();
    });

    /// <summary>Requests a film, or seasons of a show.</summary>
    /// <param name="request">What.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>How far it is now.</returns>
    [HttpPost]
    public Task<ActionResult<TitleState>> RequestAsync([FromBody] TitleRequest request, CancellationToken cancellationToken) => AsUserAsync(async seerrId =>
    {
        var body = new JsonObject { ["mediaType"] = request.Type, ["mediaId"] = request.Id };
        if (request.Type == "tv")
        {
            body["seasons"] = new JsonArray((request.Seasons ?? []).Select(number => (JsonNode)number).ToArray());
        }

        var answer = await seerr.SendAsync(HttpMethod.Post, "request", seerrId, body, cancellationToken).ConfigureAwait(false);
        const int Approved = 2;
        return answer?["status"]?.GetValue<int>() == Approved ? TitleState.Processing : TitleState.Pending;
    });

    private static TitleState ToState(JsonNode? status) => status?.GetValue<int>() switch
    {
        2 => TitleState.Pending,
        3 => TitleState.Processing,
        4 => TitleState.Partial,
        5 => TitleState.Available,
        _ => TitleState.None
    };

    private static RequestTitle ToTitle(JsonNode title, string type, JsonNode? media)
    {
        var name = (title["title"] ?? title["name"])?.GetValue<string>() ?? string.Empty;
        var date = (title["releaseDate"] ?? title["firstAirDate"])?.GetValue<string>();
        return new RequestTitle(
            title["id"]!.GetValue<int>(),
            type,
            name,
            date?.Length >= 4 && int.TryParse(date.AsSpan(0, 4), CultureInfo.InvariantCulture, out var year) ? year : null,
            title["overview"]?.GetValue<string>(),
            title["posterPath"]?.GetValue<string>(),
            ToState(media?["status"]),
            media?["jellyfinMediaId"]?.GetValue<string>());
    }

    /// <summary>What's in the library, and what has been asked for.</summary>
    private static Dictionary<int, TitleState> GetSeasonStates(JsonNode? media)
    {
        var states = new Dictionary<int, TitleState>();
        foreach (var request in media?["requests"]?.AsArray() ?? [])
        {
            const int Declined = 3;
            if (request?["status"]?.GetValue<int>() != Declined)
            {
                foreach (var season in request?["seasons"]?.AsArray() ?? [])
                {
                    states[season!["seasonNumber"]!.GetValue<int>()] = TitleState.Pending;
                }
            }
        }

        foreach (var season in media?["seasons"]?.AsArray() ?? [])
        {
            var state = ToState(season!["status"]);
            if (state != TitleState.None)
            {
                states[season["seasonNumber"]!.GetValue<int>()] = state;
            }
        }

        return states;
    }

    /// <summary>Does something as the Seerr account of whoever asks; without one there's no request, never the key's own rights.</summary>
    private async Task<ActionResult<T>> AsUserAsync<T>(Func<int, Task<T>> action)
    {
        if (!SeerrClient.IsSetUp)
        {
            return NotFound();
        }

        try
        {
            var seerrId = await seerr.FindUserAsync(User.GetUserId(), HttpContext.RequestAborted).ConfigureAwait(false);
            return seerrId is null ? StatusCode(StatusCodes.Status403Forbidden) : Ok(await action(seerrId.Value).ConfigureAwait(false));
        }
        catch (SeerrException e) when (e.Status is HttpStatusCode.Forbidden or HttpStatusCode.Conflict)
        {
            // Over the limit, not allowed, or already requested: Seerr says which
            return StatusCode((int)e.Status, new TestResult(false, e.Message));
        }
        catch (Exception e) when (e is SeerrException or HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(e, "Seerr didn't answer as it should");
            return StatusCode(StatusCodes.Status502BadGateway);
        }
    }
}

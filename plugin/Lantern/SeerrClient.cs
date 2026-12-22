using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Jellyfin.Plugin.Lantern;

/// <summary>Something Seerr wouldn't do, in its own words.</summary>
/// <param name="status">The status of its answer.</param>
/// <param name="message">What it said.</param>
public class SeerrException(HttpStatusCode status, string message) : Exception(message)
{
    /// <summary>Gets the status of Seerr's answer.</summary>
    public HttpStatusCode Status { get; } = status;
}

/// <summary>Talks to Seerr on people's behalf. The key stays here, and Seerr applies each person's own limits.</summary>
public class SeerrClient
{
    private readonly IHttpClientFactory _http;

    /// <summary>Initializes a new instance of the <see cref="SeerrClient"/> class.</summary>
    /// <param name="http">Makes the connections.</param>
    public SeerrClient(IHttpClientFactory http)
    {
        _http = http;
    }

    /// <summary>Gets a value indicating whether Seerr has been set up.</summary>
    public static bool IsSetUp => Plugin.Config.SeerrUrl.Length > 0 && Plugin.Config.SeerrKey.Length > 0;

    /// <summary>Finds the Seerr account of someone on this server.</summary>
    /// <param name="userId">Their id here.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>Their id in Seerr, or null when they have no account there.</returns>
    public async Task<int?> FindUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        const int PageSize = 100;
        for (var skip = 0; ; skip += PageSize)
        {
            var page = await SendAsync(HttpMethod.Get, $"user?take={PageSize}&skip={skip}", null, null, cancellationToken).ConfigureAwait(false);
            var users = page?["results"]?.AsArray() ?? [];
            foreach (var user in users)
            {
                if (Guid.TryParse(user?["jellyfinUserId"]?.GetValue<string>(), out var id) && id == userId)
                {
                    return user!["id"]!.GetValue<int>();
                }
            }

            if (users.Count < PageSize)
            {
                return null;
            }
        }
    }

    /// <summary>Calls Seerr.</summary>
    /// <param name="method">The method.</param>
    /// <param name="path">What to call, after /api/v1/.</param>
    /// <param name="seerrUserId">On whose behalf.</param>
    /// <param name="body">What to send.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The answer.</returns>
    public async Task<JsonNode?> SendAsync(HttpMethod method, string path, int? seerrUserId, JsonNode? body, CancellationToken cancellationToken)
    {
        var config = Plugin.Config;
        using var request = new HttpRequestMessage(method, $"{config.SeerrUrl.TrimEnd('/')}/api/v1/{path}");
        request.Headers.Add("X-Api-Key", config.SeerrKey);
        if (seerrUserId is not null)
        {
            request.Headers.Add("X-API-User", seerrUserId.Value.ToString(System.Globalization.CultureInfo.InvariantCulture));
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        using var client = _http.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(20);
        using var response = await client.SendAsync(request, cancellationToken).ConfigureAwait(false);
        var text = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        JsonNode? answer = null;
        try
        {
            answer = text.Length > 0 ? JsonNode.Parse(text) : null;
        }
        catch (JsonException)
        {
            if (response.IsSuccessStatusCode)
            {
                throw new SeerrException(HttpStatusCode.BadGateway, "The answer isn't Seerr's. Check the address.");
            }
        }

        if (!response.IsSuccessStatusCode)
        {
            throw new SeerrException(response.StatusCode, (answer as JsonObject)?["message"]?.ToString() ?? $"Seerr answered {(int)response.StatusCode}.");
        }

        return answer;
    }
}

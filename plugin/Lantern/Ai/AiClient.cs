using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern.Ai;

/// <summary>A line of speech.</summary>
/// <param name="Start">Where it starts, in seconds.</param>
/// <param name="End">Where it ends, in seconds.</param>
/// <param name="Text">What is said.</param>
public record SpokenLine(double Start, double End, string Text);

/// <summary>Talks to the household's own AI servers, through the API most of them share.</summary>
public partial class AiClient
{
    private readonly IHttpClientFactory _http;
    private readonly ILogger<AiClient> _logger;

    /// <summary>Initializes a new instance of the <see cref="AiClient"/> class.</summary>
    /// <param name="http">Makes the connections.</param>
    /// <param name="logger">The log.</param>
    public AiClient(IHttpClientFactory http, ILogger<AiClient> logger)
    {
        _http = http;
        _logger = logger;
    }

    /// <summary>Gets a value indicating whether recaps can be written.</summary>
    public static bool CanWrite => Plugin.Config.AiUrl.Length > 0 && Plugin.Config.ChatModel.Length > 0;

    /// <summary>Gets a value indicating whether descriptions can be compared.</summary>
    public static bool CanCompare => Plugin.Config.AiUrl.Length > 0 && Plugin.Config.EmbeddingModel.Length > 0;

    /// <summary>Gets a value indicating whether speech can be written down.</summary>
    public static bool CanListen => Plugin.Config.SpeechUrl.Length > 0;

    /// <summary>Turns texts into vectors that lie close together when the texts mean alike.</summary>
    /// <param name="texts">The texts.</param>
    /// <param name="isQuery">Whether they're searches rather than descriptions (some models tell them apart).</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>A vector of length one for each.</returns>
    public async Task<float[][]> EmbedAsync(IReadOnlyList<string> texts, bool isQuery, CancellationToken cancellationToken)
    {
        var model = Plugin.Config.EmbeddingModel;
        var prefix = string.Empty;
        // Nomic's own prefixes are left out on purpose: with them, what fits stands out less
        if (model.Contains("embeddinggemma", StringComparison.OrdinalIgnoreCase))
        {
            prefix = isQuery ? "task: search result | query: " : "title: none | text: ";
        }

        var input = new JsonArray(texts.Select(text => (JsonNode)(prefix + text)).ToArray());
        var answer = await PostAsync(Plugin.Config.AiUrl, "embeddings", JsonContent.Create(new JsonObject { ["model"] = model, ["input"] = input }), cancellationToken).ConfigureAwait(false);
        var vectors = answer["data"]!.AsArray()
            .OrderBy(entry => entry!["index"]?.GetValue<int>() ?? 0)
            .Select(entry => Normalize(entry!["embedding"]!.AsArray().Select(value => value!.GetValue<float>()).ToArray()))
            .ToArray();
        return vectors.Length == texts.Count ? vectors : throw new InvalidOperationException("The AI server left some texts out.");
    }

    /// <summary>Has the model write something.</summary>
    /// <param name="instructions">What to do.</param>
    /// <param name="text">What to do it with.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>What it wrote.</returns>
    public async Task<string> WriteAsync(string instructions, string text, CancellationToken cancellationToken)
    {
        var body = new JsonObject
        {
            ["model"] = Plugin.Config.ChatModel,
            ["temperature"] = 0.2,
            ["stream"] = false,
            ["messages"] = new JsonArray(
                new JsonObject { ["role"] = "system", ["content"] = instructions },
                new JsonObject { ["role"] = "user", ["content"] = text })
        };
        var answer = await PostAsync(Plugin.Config.AiUrl, "chat/completions", JsonContent.Create(body), cancellationToken).ConfigureAwait(false);
        var written = answer["choices"]?[0]?["message"]?["content"]?.GetValue<string>() ?? string.Empty;
        // Some models think aloud first
        return Thoughts().Replace(written, string.Empty).Trim();
    }

    /// <summary>Writes down what is said in a sound file.</summary>
    /// <param name="path">The file.</param>
    /// <param name="cancellationToken">Stops the call.</param>
    /// <returns>The language, as the server names it, and the lines.</returns>
    public async Task<(string? Language, IReadOnlyList<SpokenLine> Lines)> ListenAsync(string path, CancellationToken cancellationToken)
    {
        var stream = File.OpenRead(path);
        await using (stream.ConfigureAwait(false))
        {
            var file = new StreamContent(stream);
            file.Headers.ContentType = new MediaTypeHeaderValue("audio/flac");
            var form = new MultipartFormDataContent
            {
                { file, "file", Path.GetFileName(path) },
                { new StringContent(Plugin.Config.SpeechModel), "model" },
                { new StringContent("verbose_json"), "response_format" }
            };
            var answer = await PostAsync(Plugin.Config.SpeechUrl, "audio/transcriptions", form, cancellationToken).ConfigureAwait(false);
            var lines = (answer["segments"]?.AsArray() ?? [])
                .Select(line => new SpokenLine(line!["start"]!.GetValue<double>(), line["end"]!.GetValue<double>(), line["text"]!.GetValue<string>().Trim()))
                .Where(line => line.Text.Length > 0 && !Noise().IsMatch(line.Text))
                .ToList();
            return (answer["language"]?.GetValue<string>(), lines);
        }
    }

    /// <summary>What speech models write where nobody speaks: [BLANK_AUDIO], (upbeat music), ♪.</summary>
    [GeneratedRegex(@"^(?:\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|[♪♫\s.\-])+$")]
    private static partial Regex Noise();

    /// <summary>Asks Ollama to give the graphics card's memory back now, not in five minutes. Other servers ignore it.</summary>
    /// <returns>A task.</returns>
    public async Task FreeMemoryAsync()
    {
        var config = Plugin.Config;
        foreach (var model in new[] { config.ChatModel, config.EmbeddingModel }.Where(model => model.Length > 0 && config.AiUrl.Length > 0))
        {
            try
            {
                using var client = _http.CreateClient();
                client.Timeout = TimeSpan.FromSeconds(5);
                using var response = await client.PostAsJsonAsync($"{GetRoot(config.AiUrl)}/api/generate", new { model, keep_alive = 0 }).ConfigureAwait(false);
            }
            catch (Exception e) when (e is HttpRequestException or OperationCanceledException)
            {
                _logger.LogDebug(e, "Couldn't ask the AI server to free its memory");
            }
        }
    }

    /// <summary>The address without what comes after the server's own, however it was entered.</summary>
    private static string GetRoot(string url)
    {
        var root = url.Trim().TrimEnd('/');
        return root.EndsWith("/v1", StringComparison.OrdinalIgnoreCase) ? root[..^3] : root;
    }

    private static float[] Normalize(float[] vector)
    {
        var length = MathF.Sqrt(vector.Sum(value => value * value));
        return length > 0 ? vector.Select(value => value / length).ToArray() : vector;
    }

    [GeneratedRegex("<think>.*?</think>", RegexOptions.Singleline)]
    private static partial Regex Thoughts();

    private async Task<JsonNode> PostAsync(string url, string path, HttpContent content, CancellationToken cancellationToken)
    {
        using (content)
        {
            using var client = _http.CreateClient();
            client.Timeout = TimeSpan.FromMinutes(10);
            using var response = await client.PostAsync($"{GetRoot(url)}/v1/{path}", content, cancellationToken).ConfigureAwait(false);
            var text = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode)
            {
                throw new HttpRequestException($"The AI server answered {(int)response.StatusCode}: {text[..Math.Min(text.Length, 300)]}", null, response.StatusCode);
            }

            return JsonNode.Parse(text) ?? throw new InvalidOperationException("The AI server's answer is empty.");
        }
    }
}

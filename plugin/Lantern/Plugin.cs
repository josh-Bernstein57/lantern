using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.Lantern;

/// <summary>What the administrator sets on the plugin's page. Only administrators can read it.</summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Gets or sets a value indicating whether everyone gets Lantern at the server's address.</summary>
    public bool ServeWeb { get; set; } = true;

    /// <summary>Gets or sets the people who share screens, and switch between their profiles without a password.</summary>
    public Guid[] Household { get; set; } = [];

    /// <summary>Gets or sets the address of Seerr (or Jellyseerr).</summary>
    public string SeerrUrl { get; set; } = string.Empty;

    /// <summary>Gets or sets Seerr's API key, which stays on the server.</summary>
    public string SeerrKey { get; set; } = string.Empty;

    /// <summary>Gets or sets the address of a local AI server with an OpenAI-style API, such as Ollama.</summary>
    public string AiUrl { get; set; } = string.Empty;

    /// <summary>Gets or sets the model that writes recaps.</summary>
    public string ChatModel { get; set; } = string.Empty;

    /// <summary>Gets or sets the model that compares descriptions.</summary>
    public string EmbeddingModel { get; set; } = string.Empty;

    /// <summary>Gets or sets the address of a speech recognition server with an OpenAI-style API.</summary>
    public string SpeechUrl { get; set; } = string.Empty;

    /// <summary>Gets or sets the speech recognition model.</summary>
    public string SpeechModel { get; set; } = "whisper-1";

    /// <summary>Gets or sets a value indicating whether subtitles are made for videos without any.</summary>
    public bool MakeSubtitles { get; set; }
}

/// <summary>The Lantern plugin.</summary>
public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    /// <summary>Initializes a new instance of the <see cref="Plugin"/> class.</summary>
    /// <param name="paths">The server's folders.</param>
    /// <param name="serializer">Reads and writes the configuration.</param>
    public Plugin(IApplicationPaths paths, IXmlSerializer serializer)
        : base(paths, serializer)
    {
        Instance = this;
    }

    /// <summary>Gets the running plugin.</summary>
    public static Plugin? Instance { get; private set; }

    /// <summary>Gets the current settings.</summary>
    public static PluginConfiguration Config => Instance?.Configuration ?? new PluginConfiguration();

    /// <inheritdoc />
    public override string Name => "Lantern";

    /// <inheritdoc />
    public override Guid Id => Guid.Parse("6f0b7f52-54d1-4c0e-9d3a-3a5d1c7e8b21");

    /// <inheritdoc />
    public override string Description => "The Lantern interface for everyone, and what it needs a server for.";

    /// <inheritdoc />
    public IEnumerable<PluginPageInfo> GetPages() =>
    [
        new PluginPageInfo { Name = Name, EmbeddedResourcePath = $"{GetType().Namespace}.configPage.html" }
    ];
}

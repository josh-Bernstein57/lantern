using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Configuration;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Lantern;

/// <summary>
/// Serves Lantern, which comes with the plugin, where the server has its own web pages. None of the server's files
/// change: with the plugin off or removed, its own pages are back.
/// </summary>
public class WebClient : IStartupFilter
{
    private readonly IServerConfigurationManager _configuration;
    private readonly ILogger<WebClient> _logger;

    /// <summary>Initializes a new instance of the <see cref="WebClient"/> class.</summary>
    /// <param name="configuration">The server's settings.</param>
    /// <param name="logger">The log.</param>
    public WebClient(IServerConfigurationManager configuration, ILogger<WebClient> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    /// <inheritdoc />
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        var folder = Path.Combine(Path.GetDirectoryName(typeof(WebClient).Assembly.Location)!, "web");
        if (File.Exists(Path.Combine(folder, "index.html")))
        {
            Serve(app, folder);
        }
        else
        {
            _logger.LogInformation("This build of the plugin comes without Lantern's pages: the server's own stay");
        }

        next(app);
    };

    private void Serve(IApplicationBuilder app, string folder)
    {
        var baseUrl = _configuration.GetNetworkConfiguration().BaseUrl?.TrimEnd('/') ?? string.Empty;
        var path = new PathString(baseUrl + "/web");
        var files = new PhysicalFileProvider(folder);
        var types = new FileExtensionContentTypeProvider();
        types.Mappings[".data"] = "application/octet-stream";
        types.Mappings[".webmanifest"] = "application/manifest+json";

        // Anything Lantern has no file for (plugins' pages among them) goes on to the server
        app.UseWhen(
            context => Plugin.Config.ServeWeb && context.Request.Path.StartsWithSegments(path),
            branch =>
            {
                branch.UseResponseCompression();
                branch.UseDefaultFiles(new DefaultFilesOptions
                {
                    RequestPath = path,
                    FileProvider = files,
                    DefaultFileNames = ["index.html"],
                    // The server sends /web on to /web/ itself
                    RedirectToAppendTrailingSlash = false
                });
                branch.UseStaticFiles(new StaticFileOptions
                {
                    RequestPath = path,
                    FileProvider = files,
                    ContentTypeProvider = types,
                    // Always asked for again: after an update, or with the switch off, an old page would be missing files
                    OnPrepareResponse = context => context.Context.Response.Headers.CacheControl = "no-cache"
                });
            });
        _logger.LogInformation("Lantern's pages are served at {Path}", path);
    }
}

using Jellyfin.Plugin.Lantern.Ai;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.Lantern;

/// <summary>Adds the plugin's parts to the server's.</summary>
public class ServiceRegistrator : IPluginServiceRegistrator
{
    /// <inheritdoc />
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton<IStartupFilter, WebClient>();
        serviceCollection.AddSingleton<QuietTime>();
        serviceCollection.AddSingleton<AiClient>();
        serviceCollection.AddSingleton<LibraryIndex>();
        serviceCollection.AddSingleton<Recaps>();
        serviceCollection.AddSingleton<SeerrClient>();
        serviceCollection.AddSingleton<PinCheck>();
    }
}

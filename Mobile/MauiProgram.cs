using Microsoft.AspNetCore.Components.Web;
using Microsoft.AspNetCore.Components.WebView.Maui;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Maui.Controls.Hosting;

namespace souvenir;

public static class MauiProgram
{
    public static MauiApp CreateMauiApp()
    {
        var builder = MauiApp.CreateBuilder();
        builder.UseMauiApp<MobileApplication>();
        builder.Services.AddMauiBlazorWebView();
        builder.Services.AddScoped(_ => new HttpClient(new TrailHandler())
        {
            BaseAddress = new Uri("https://app.local/")
        });
        return builder.Build();
    }

    // The shared home page requests the GPX through HttpClient. Never send this
    // request over the network, even when the phone is connected.
    private sealed class TrailHandler : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
        {
            if (request.RequestUri?.AbsolutePath != "/trails/trails.gpx")
                return new HttpResponseMessage(System.Net.HttpStatusCode.NotFound);

            token.ThrowIfCancellationRequested();
            var stream = await FileSystem.Current.OpenAppPackageFileAsync("wwwroot/trails/trails.gpx");
            return new HttpResponseMessage(System.Net.HttpStatusCode.OK) { Content = new StreamContent(stream) };
        }
    }
}

public sealed class MobileApplication : Application
{
    protected override Window CreateWindow(IActivationState? activationState)
    {
        var browser = new BlazorWebView { HostPage = "wwwroot/index.html" };
#if ANDROID
        browser.BlazorWebViewInitialized += (_, args) =>
        {
            if (args.PlatformWebView is not Android.Webkit.WebView webView) return;
            // Progress is localStorage-backed. No service needs third-party cookies.
            if (webView.Settings != null) webView.Settings.DomStorageEnabled = true;
            Android.Webkit.CookieManager.Instance?.SetAcceptThirdPartyCookies(webView, false);
            var original = OperatingSystem.IsAndroidVersionAtLeast(26) ? webView.WebChromeClient : null;
            webView.SetWebChromeClient(new CameraClient(original));
        };
#endif
        browser.RootComponents.Add(new RootComponent { Selector = "#app", ComponentType = typeof(MobileShell) });
        browser.RootComponents.Add(new RootComponent { Selector = "head::after", ComponentType = typeof(HeadOutlet) });
        var page = new ContentPage
        {
            Content = browser,
            BackgroundColor = Color.FromArgb("#FFFDF2"),
            SafeAreaEdges = SafeAreaEdges.All
        };
        return new Window(page);
    }
}

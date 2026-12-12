using Android.Webkit;
using Microsoft.Maui.ApplicationModel;

namespace souvenir;

// Only the packaged Blazor page may use the rear-camera comparison.
[System.Runtime.Versioning.SupportedOSPlatform("android24.0")]
internal sealed class CameraClient(WebChromeClient? original) : WebChromeClient
{
    private PermissionRequest? pending;

    // Keep Blazor's image picker for the shutter and external links for the archive.
    public override bool OnShowFileChooser(Android.Webkit.WebView? view, IValueCallback? callback, FileChooserParams? options)
        => original?.OnShowFileChooser(view, callback, options) ?? base.OnShowFileChooser(view, callback, options);

    public override bool OnCreateWindow(Android.Webkit.WebView? view, bool dialog, bool gesture, Android.OS.Message? result)
        => original?.OnCreateWindow(view, dialog, gesture, result) ?? base.OnCreateWindow(view, dialog, gesture, result);

    public override async void OnPermissionRequest(PermissionRequest? request)
    {
        if (request is null) return;
        var origin = request.Origin;
        if (pending != null || origin?.Scheme != "https" || origin.Host != "0.0.0.1" ||
            origin.Port is not (-1 or 443) ||
            request.GetResources() is not [PermissionRequest.ResourceVideoCapture])
        {
            request.Deny();
            return;
        }

        pending = request;
        var allowed = false;
        try
        {
            allowed = await Permissions.RequestAsync<Permissions.Camera>() == PermissionStatus.Granted;
        }
        catch (Exception ex) { System.Diagnostics.Debug.WriteLine(ex.GetType().Name); }
        if (pending != request) return;
        pending = null;
        if (allowed) request.Grant([PermissionRequest.ResourceVideoCapture]);
        else request.Deny();
    }

    public override void OnPermissionRequestCanceled(PermissionRequest? request)
    {
        if (request == pending) pending = null;
    }
}

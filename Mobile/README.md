# Les lignes du souvenir for Android

This .NET MAUI Blazor Hybrid host links the web game’s Razor pages, puzzles, GPX parser and shared `wwwroot` assets. The trail, map illustrations, postcards, original films and French and English narration travel with the app. If an audio file cannot play, the app requests an installed voice in the selected language. Location and camera access are requested separately when the player chooses them.

Single-device profiles and progress stay in the app’s local WebView storage. For family sync, enter the reachable HTTPS address of the family server in the app. Include the [Blazor WebView origin](https://learn.microsoft.com/en-us/dotnet/maui/user-interface/controls/blazorwebview#host-content-using-the-legacy-behavior) `https://0.0.0.1` in the server’s `FamilyOrigin` setting. See [the server guide](../Server/README.md) for deployment details.

The Time Shutter uses the `photo-api` address in `wwwroot/index.html` for community photos. It defaults to `https://ctx.nsrddyn.com`. Local comparisons and GPS remain on the device. Only explicit submissions send a resized image, stop, year, optional caption and permission to publish.

## Build from this directory

Use .NET 11, the `maui-android` workload, OpenJDK 25 and the Android SDK with API 37, build tools and platform tools. Review and accept the applicable Android SDK terms in SDK Manager before installing those packages. Set `ANDROID_HOME` and `JAVA_HOME` to the SDK and JDK directories.

```powershell
dotnet workload install maui-android
dotnet build Souvenir.Mobile.csproj -c Debug -p:AndroidSdkDirectory="$env:ANDROID_HOME" -p:JavaSdkDirectory="$env:JAVA_HOME"
```

Look for the signed debug APK in `bin/Debug/net11.0-android/`. For a connected phone with USB debugging enabled, add `-t:Run` to the build command. Use a current Android System WebView.

If `dotnet workload list` reports a missing `maui-android` entry, check the installed MAUI workload for the active .NET SDK. If the build reports `XA5300`, check the [Android SDK installation](https://aka.ms/dotnet-android-install-sdk) and the path in `ANDROID_HOME`. The .NET Android reference assemblies alone cannot produce an APK.

To check the launcher icon, splash and app asset paths before packaging, run this after restoring the project.

```powershell
dotnet msbuild Souvenir.Mobile.csproj "-t:ResizetizeCollectItems;ProcessMauiSplashScreens;ResizetizeImages;ProcessMauiAssets;_ComputeAndroidAssetsPaths" -getItem:_AndroidAssetsDest
```

## Device checks

Run `node --test tests/phone.cjs` with Node.js 22.16 or later to exercise GPS and speech cancellation with a simulated phone. Then verify on a device.

- In airplane mode, choose L87, visit each stop, play its narration, watch the Ogy and Flobecq films and complete a puzzle. Check that the stamp survives an app restart.
- Deny location access and check manual travel. Enable precise location, switch away from the app and confirm that tracking stops. Return and start location again.
- Open the shutter, allow camera access, slide the divider, then leave the shutter. Confirm that Android’s camera indicator switches off. On Android 8 or later, also deny access and check the photo picker fallback.
- In **Compare**, move the Flobecq photo divider. Choose **Try demo**, drag the cutout onto the dotted outline and take a photo. Test **Retake**, then **Live camera** and rotate the phone. Check that the camera stops after capture. Open **3D station** on a WebGL 2 device. At Lessines, check the gateway comparison and the independent photo of the N42 crossing.
- Tap Gaston at Flobecq and open **Gaston 3D** during the story. Switch to **His view** and check that the audio continues. Close the scene and confirm the cab reappears. Try **Ask Gaston** between stops and confirm that the manual brake stays on when you return.
- Online, connect a second device using the same server and family code. Refresh the album and check the ranking.

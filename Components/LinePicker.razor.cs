using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;
using souvenir.Services;
using static souvenir.Services.Language;

namespace souvenir.Components;

public partial class LinePicker : IAsyncDisposable
{
    [Inject] private IJSRuntime JS { get; set; } = null!;
    [Parameter] public int Earned { get; set; }
    [Parameter] public bool Boarded { get; set; }
    [Parameter] public TrailRoute? Route { get; set; }
    [Parameter] public EventCallback<Boarding> OnSelect { get; set; }
    [Parameter] public EventCallback OnFamily { get; set; }
    [Parameter] public EventCallback OnLanguage { get; set; }
    [Parameter] public EventCallback OnClose { get; set; }
    public readonly record struct Boarding(int Stop, bool Reverse, bool Manual = false);

    private ElementReference settings;
    private IJSObjectReference? gps;
    private RailLine? detail;
    private bool cover, searching, refocus, disposed, mapFailed;
    private ElementReference overview;
    private double[]? position;
    private bool redraw, outside, unavailable;
    private double? distance;

    private string? Location
    {
        get
        {
            if (unavailable) return T("No precise fix. Tap to retry.", "Position imprécise ou refusée. Réessayer");
            if (distance is not double metres) return null;
            if (metres > 50000) return T("L87 is over 50 km away.", "La L87 est à plus de 50 km.");
            var label = metres < 100 ? T("under 100 m", "moins de 100 m") :
                (metres / 1000).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture).Replace('.', French ? ',' : '.') + " km";
            return T($"Distance to the L87 · {label}", $"Distance à la L87 · {label}");
        }
    }

    private void Open(RailLine line)
    {
        detail = line;
        refocus = true;
        mapFailed = false;
        redraw = line.Playable;
    }
    private Task Back()
    {
        if (detail != null) detail = null;
        else if (Boarded) return OnClose.InvokeAsync();
        else cover = !cover;
        refocus = true;
        return Task.CompletedTask;
    }
    private Task KeyDown(KeyboardEventArgs ev) => ev.Key == "Escape" ? Back() : Task.CompletedTask;
    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        var draw = detail?.Playable == true && redraw && Route != null;
        if (!refocus && !draw) return;
        var focus = refocus;
        refocus = false;
        if (draw) redraw = false;
        try
        {
            gps ??= await JS.InvokeAsync<IJSObjectReference>("import","./js/boarding.js");
            if (disposed) return;
            if (focus) await gps.InvokeVoidAsync("focusSheet");
            if (draw)
            {
                var stations = Station.All.Select(s => new { s.Name, s.Latitude, s.Longitude }).ToArray();
                var result = await gps.InvokeAsync<string>("drawOverview", overview, Route!.Geometry, stations, position);
                if (disposed || detail?.Playable != true || result == "cancelled") return;
                mapFailed = result == "failed";
                outside = result == "outside";
                StateHasChanged();
            }
        }
        catch (JSException ex) { Console.Error.WriteLine(ex); }
    }
    private async Task Find()
    {
        if (searching || Route is null) return;
        searching = true;
        distance = null;
        outside = unavailable = false;
        redraw = true;
        position = null;
        try
        {
            gps ??= await JS.InvokeAsync<IJSObjectReference>("import","./js/boarding.js");
            if (disposed) return;
            var point = await gps.InvokeAsync<double[]?>("position");
            if (disposed) return;
            if (point is not [var lat, var lon, var accuracy] || accuracy > 350)
            {
                unavailable = true;
                return;
            }
            position = point;
            distance = Route.Nearest(lat, lon)[1];
        }
        catch (JSException) { unavailable = true; }
        finally { searching = false; redraw = true; }
    }
    public async ValueTask DisposeAsync()
    {
        disposed = true;
        if (gps == null) return;
        try { await gps.InvokeVoidAsync("cancel"); }
        catch (JSException ex) { Console.Error.WriteLine(ex); }
        finally { await gps.DisposeAsync(); }
    }
}

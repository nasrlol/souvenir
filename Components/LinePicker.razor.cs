using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;
using souvenir.Services;
using static souvenir.Services.Language;

namespace souvenir.Components;

public partial class LinePicker : IAsyncDisposable
{
    [Inject] private IJSRuntime JS { get; set; } = null!;
    [Parameter] public int Selected { get; set; }
    [Parameter] public int Earned { get; set; }
    [Parameter] public bool Reverse { get; set; }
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
    private bool cover, backwards, searching, refocus, disposed;
    private int start;
    private string? location;

    protected override void OnParametersSet()
    {
        if (detail != null || location != null) return;
        start = Selected;
        backwards = Reverse;
    }
    private void Open(RailLine line)
    {
        detail = line;
        refocus = true;
    }
    private void SetDirection(bool reverse)
    {
        if (backwards == reverse) return;
        backwards = reverse;
        start = reverse ? Station.All.Length - 1 : 0;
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
        if (!refocus) return;
        refocus = false;
        try
        {
            gps ??= await JS.InvokeAsync<IJSObjectReference>("import","./js/boarding.js");
            if (!disposed) await gps.InvokeVoidAsync("focusSheet");
        }
        catch (JSException ex) { Console.Error.WriteLine(ex); }
    }
    private async Task Find()
    {
        if (searching || Route is null) return;
        searching = true;
        try
        {
            gps ??= await JS.InvokeAsync<IJSObjectReference>("import","./js/boarding.js");
            if (disposed) return;
            var point = await gps.InvokeAsync<double[]?>("position");
            if (disposed) return;
            if (point is not [var lat, var lon, var accuracy] || accuracy > 350)
            {
                location = T("No precise fix. Tap to retry.", "Position imprécise ou refusée. Réessayer");
                return;
            }
            var fix = Route.Nearest(lat, lon);
            if (fix[1] > 50000)
            {
                location = T("L87 is over 50 km away.", "La L87 est à plus de 50 km.");
                return;
            }
            var distance = fix[1] < 100 ? T("under 100 m", "moins de 100 m") :
                (fix[1] / 1000).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture).Replace('.', French ? ',' : '.') + " km";
            location = T($"L87 is about {distance} away.", $"La L87 passe à {distance}.");
            if (detail == null && fix[1] <= 350)
            {
                start = Enumerable.Range(0,Station.All.Length)
                    .MinBy(i => Math.Abs(Route.Nearest(Station.All[i].Latitude, Station.All[i].Longitude)[0] - fix[0]));
                backwards = start == Station.All.Length-1;
            }
        }
        catch (JSException) { location = T("Location unavailable. Retry","Localisation indisponible. Réessayer"); }
        finally { searching = false; }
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

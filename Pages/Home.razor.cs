using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;
using souvenir.Components;
using souvenir.Puzzles.Content;
using souvenir.Puzzles.Contracts;
using souvenir.Services;
using static souvenir.Services.Language;

namespace souvenir.Pages;

public partial class Home : IAsyncDisposable
{
    [Inject] private HttpClient Http { get; set; } = null!;
    [Inject] private IJSRuntime JS { get; set; } = null!;
    [SupplyParameterFromQuery(Name = "ride")] public string? Ride { get; set; }
    [SupplyParameterFromQuery(Name = "station")] public string? StationName { get; set; }
    [SupplyParameterFromQuery(Name = "lang")] public string? Lang { get; set; }
    [SupplyParameterFromQuery(Name = "demo")] public string? Demo { get; set; }
    [SupplyParameterFromQuery(Name = "view")] public string? InitialView { get; set; }
    private StationHistory.Mode historyMode;
    private bool reverse, boarded, starting, initialized, manual, atStation = true, passing, filmDismissed;
    private DriverPanel? driver;
    private record Turn(string Name, string Next, int Count);
    private Turn turn = new("", "", 1);
    private int Step => reverse ? -1 : 1;
    private int Order => reverse ? Stations.Length - 1 - stop : stop;
    private bool AtEnd => Order == Stations.Length - 1;
    private int Following => AtEnd ? (reverse ? Stations.Length-1 : 0) : stop + Step;

    private static Station[] Stations => Station.All;
    private Station current => Stations[stop];
    private int stop, questionMetres;
    private string status = "", view = "cab";
    private FamilyBoard? family;
    private IJSObjectReference? map, speech, ui;
    private DotNetObjectReference<Home>? self;
    private TrailRoute? route;
    private bool loaded, speaking, tracking, french = true, transcript, sound, ready, newFinale;
    private readonly HashSet<string> fragments = [];
    private HashSet<string> earned = [];
    private enum Panel { Ride, Lines, Shutter, History, Book, Notes, Films, Puzzle, Bonus, Finale, Questions }
    private Panel panel;
    private bool playing => panel is Panel.Puzzle or Panel.Bonus or Panel.Finale;
    private bool hasSheet => panel != Panel.Ride && !playing;
    private bool bonus => panel == Panel.Bonus;
    private bool finale => panel == Panel.Finale;
    private bool finished => earned.Contains(PuzzleIds.FinalePuzzle);
    private bool Done => stop < 3 && fragments.Contains(PuzzleIds.FragmentsInOrder[stop]);
    private int Next => Enumerable.Range(0,3).Select(i => reverse ? 2-i : i).FirstOrDefault(i => !fragments.Contains(PuzzleIds.FragmentsInOrder[i]), 2);
    private string SpokenText => french ? current.French : current.Story;
    private string? focus;

    protected override void OnInitialized()
    {
        if (Lang is "en" or "fr") French = Lang == "fr";
        manual = Demo == "1";
        stop = Math.Max(0, Array.FindIndex(Stations, s => s.Slug == StationName));
        var historical = InitialView is "3d" or "gaston" or "360" or "street";
        boarded = historical || manual || Ride == "1";
        panel = historical ? Panel.History : boarded ? Panel.Ride : Panel.Lines;
        focus = hasSheet ? "sheet" : null;
        historyMode = InitialView switch
        {
            "3d" => StationHistory.Mode.Model,
            "gaston" => StationHistory.Mode.Conductor,
            "360" => StationHistory.Mode.Panorama,
            _ => StationHistory.Mode.Street
        };
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (firstRender)
        {
            self = DotNetObjectReference.Create(this);
            try
            {
                ui = await JS.InvokeAsync<IJSObjectReference>("import", "./js/player.js");
                French = await ui.InvokeAsync<bool>("language", Lang);
                await RestoreTurn(await ui.InvokeAsync<string[]>("progress"));
                if (!boarded)
                {
                    var last = await ui.InvokeAsync<int[]>("lastStop");
                    if (last.Length == 2 && (uint)last[0] < Stations.Length)
                    {
                        stop = last[0];
                        reverse = last[1] < 0;
                    }
                }
                var invitation = await ui.InvokeAsync<string>("invitation");
                if (invitation.Length > 0 && family != null) await family.Show(invitation);
            }
            catch (JSException ex)
            {
                Console.Error.WriteLine(ex);
                status = T("Local profiles unavailable.", "Profils locaux indisponibles.");
            }
            try
            {
                route = GpxParser.ReadTrack(await Http.GetStringAsync("trails/trails.gpx"));
            }
            catch (Exception ex) { MapUnavailable(ex); }
            initialized = true;
            StateHasChanged();
        }

        // The picker needs only station metadata. Start workers and audio on boarding.
        if (boarded && !starting && initialized && panel == Panel.Ride)
        {
            starting = true;
            try
            {
                speech ??= await JS.InvokeAsync<IJSObjectReference>("import", "./js/voice.js");
                if (route != null)
                {
                    map = await JS.InvokeAsync<IJSObjectReference>("import", "./js/journey.js");
                    await map.InvokeVoidAsync("start", self, route.Geometry,
                        route.Nearest(Stations[1].Latitude, Stations[1].Longitude)[0],
                        route.Nearest(Stations[2].Latitude, Stations[2].Longitude)[0], stop, reverse);
                    loaded = true;
                    if (manual) await map.InvokeVoidAsync("manual", true, stop, reverse);
                }
                else manual = false;
            }
            catch (Exception ex) { MapUnavailable(ex); }
            StateHasChanged();
        }
        if (focus is { } target)
        {
            focus = null;
            await Invoke(ui, "moveFocus", target);
        }
    }

    private void MapUnavailable(Exception error)
    {
        manual = false;
        Console.Error.WriteLine(error);
        status = T("Map unavailable. Choose a station from Lines.", "Carte indisponible. Choisissez une gare dans Lignes.");
    }

    private async Task ChangeLanguage()
    {
        French = !French;
        await Invoke(ui, "language", T("en", "fr"));
        focus = "sheet";
    }

    private async Task Board(LinePicker.Boarding choice)
    {
        reverse = choice.Reverse;
        boarded = true;
        if (choice.Manual)
        {
            SetStop(choice.Stop, true);
            panel = Panel.Ride;
            focus = "home";
            await StartDemo();
        }
        else await Travel(choice.Stop);
    }

    private async Task Invoke(IJSObjectReference? module, string method, params object?[] args)
    {
        try { if (module != null) await module.InvokeVoidAsync(method, args); }
        catch (JSException ex) { Console.Error.WriteLine(ex); status = T("This feature is unavailable in your browser.", "Cette fonction est indisponible dans votre navigateur."); }
    }

    private async Task View(string mode)
    {
        view = view == mode ? "cab" : mode;
        await Invoke(map, "view", view);
    }

    private async Task Locate()
    {
        if (!tracking && view != "explore") await View("explore");
        await Invoke(map, "locate", !tracking);
    }

    private async Task StartDemo()
    {
        manual = atStation = true;
        status = "";
        speaking = tracking = transcript = false;
        view = "cab";
        if (!loaded) return;
        await Invoke(map, "view", "cab");
        await Invoke(map, "audio", sound);
        await Invoke(map, "manual", true, stop, reverse);
    }

    private async Task EndDemo()
    {
        manual = speaking = false;
        atStation = true;
        view = "cab";
        focus = "home";
        await Invoke(map, "manual", false, stop, reverse);
        await Invoke(map, "view", "cab");
    }

    private async Task Drive(int level)
    {
        if (!manual || !loaded) return;
        if (level != 0)
        {
            SetStop(stop, false);
            speaking = false;
        }
        await Invoke(map, "audio", sound);
        await Invoke(map, "drive", level);
    }

    // Keep a dismissal through map changes and repeated fixes at the platform.
    // Leaving the station makes the film eligible on the next visit.
    private void SetStop(int index, bool arrived)
    {
        if (index != stop || !arrived) filmDismissed = false;
        stop = index;
        atStation = arrived;
    }

    [JSInvokable]
    public void Arrived(int index)
    {
        if (manual || tracking || index != stop || atStation) return;
        atStation = true;
        StateHasChanged();
    }

    [JSInvokable]
    public void Driving(int level, int speed, int remaining, int next, int arrived, bool backwards)
    {
        if (!manual) return;
        reverse = backwards;
        if (arrived >= 0)
        {
            SetStop(arrived, true);
            StateHasChanged();
        }
        // Only the instrument panel renders for speed and distance changes.
        driver?.Report(level, speed, remaining, next);
    }

    private async Task ToggleSound()
    {
        sound = !sound;
        await Invoke(map, "audio", sound);
    }
    private async Task Speak()
    {
        try { speech ??= await JS.InvokeAsync<IJSObjectReference>("import", "./js/voice.js"); }
        catch (JSException ex)
        {
            Console.Error.WriteLine(ex);
            Voice(false, "Gaston’s voice is unavailable.");
            return;
        }
        if (!speaking) await Invoke(map, "audio", false);
        await Invoke(speech, "playVoice", self, speaking ? "" : SpokenText, current.Slug, french);
    }
    private async Task SwitchVoice()
    {
        french = !french;
        if (speaking) await Invoke(speech, "playVoice", self, SpokenText, current.Slug, french);
    }
    [JSInvokable] public void Voice(bool active, string? error)
    {
        speaking = active;
        if (error != null) status = T(error, "Voix indisponible. Touchez « Lire le récit » pour suivre Gaston.");
        if (!active && sound) _ = Invoke(map, "audio", true);
        StateHasChanged();
    }
    [JSInvokable] public float[] Snap(double latitude, double longitude) => route!.Nearest(latitude, longitude);
    [JSInvokable] public async Task Position(bool active, string message, int index, bool nearStation)
    {
        if (manual || panel != Panel.Ride) return;
        tracking = active;
        status = message;
        if (active && index >= 0)
        {
            var changed = stop != index;
            SetStop(index, nearStation);
            if (changed)
            {
                speaking = false;
                await Invoke(speech, "stopVoice");
            }
        }
        StateHasChanged();
    }
    [JSInvokable] public async Task SelectStation(int index)
    {
        await VisitStation(index);
        StateHasChanged();
    }

    private async Task VisitStation(int index)
    {
        if ((uint)index >= Stations.Length || panel != Panel.Ride) return;
        if (index == stop && atStation && view != "cab" && StationViews.All[current.Slug].HasModel)
        {
            await History(StationHistory.Mode.Model);
            return;
        }
        if (manual)
        {
            SetStop(index, true);
            await StartDemo();
        }
        else if (index == stop && view == "explore") await Show(Panel.Notes);
        else await Travel(index);
    }
    private async Task Travel(int index)
    {
        if (index < 0 || index >= Stations.Length) return;
        if (panel != Panel.Ride) focus = "home";
        manual = false;
        panel = Panel.Ride;
        speaking = tracking = transcript = ready = false;
        view = "cab";
        // The first boarding starts at the selected platform without a ride.
        SetStop(index, !loaded || (index == stop && atStation));
        if (loaded) status = "";
        await Invoke(map, "audio", sound);
        if (loaded) await Invoke(map, "travel", index, reverse);
        else await Invoke(speech, "stopVoice");
        await Invoke(ui, "rememberStop", index, Step);
    }

    private async Task Pause(bool keepStory = false)
    {
        if (!keepStory) speaking = false;
        tracking = false;
        if (loaded) status = "";
        await Invoke(ui, "rememberFocus");
        await Invoke(map, "pause", keepStory);
        if (!loaded && !keepStory) await Invoke(speech, "stopVoice");
    }

    private async Task AskGaston()
    {
        if (panel != Panel.Ride || !loaded || map == null) return;
        await Invoke(ui, "rememberFocus");
        try { questionMetres = await map.InvokeAsync<int>("stopHere"); }
        catch (JSException ex) { MapUnavailable(ex); return; }
        speaking = tracking = false;
        status = "";
        panel = Panel.Questions;
        focus = "sheet";
    }

    private async Task LeaveQuestions()
    {
        if (panel != Panel.Questions) return;
        Close();
        await Invoke(map, "audio", sound);
        await Invoke(map, "continueRide");
    }
    private async Task Show(Panel next)
    {
        if (panel == Panel.History && speaking) await Speak();
        var pause = !hasSheet;
        if (next == Panel.Films) filmDismissed = true;
        newFinale = next == Panel.Finale && !finished;
        ready = false;
        panel = next;
        focus = playing ? "puzzle" : "sheet";
        if (pause) await Pause(speaking && next == Panel.History && historyMode == StationHistory.Mode.Conductor);
    }
    private Task History(StationHistory.Mode mode)
    {
        historyMode = mode;
        return Show(Panel.History);
    }
    private async Task ShowFamily()
    {
        await Pause();
        if (family != null) await family.Show();
    }
    private void Close()
    {
        if (panel == Panel.History && speaking)
        {
            speaking = false;
            _ = Invoke(speech, "stopVoice");
        }
        panel = Panel.Ride;
        ready = false;
        focus = "home";
    }
    private async Task KeyDown(KeyboardEventArgs ev)
    {
        if (ev.Key != "Escape") return;
        if (panel == Panel.Questions) await LeaveQuestions();
        else if (panel is Panel.Films or Panel.Notes or Panel.Lines or Panel.History) Close();
    }
    private void Ready()
    {
        if (!playing || bonus) return;
        ready = true;
        if (!finale || newFinale) focus = "reward";
    }

    private async Task Pass()
    {
        if (passing || ui == null || turn.Count < 2) return;
        passing = true;
        try
        {
            await ui.InvokeVoidAsync("pass");
            await RestoreTurn(await ui.InvokeAsync<string[]>("progress"));
            if (playing) Close();
        }
        catch (JSException ex) { Console.Error.WriteLine(ex); }
        finally { passing = false; }
    }

    private async Task RestoreTurn(string[] saved)
    {
        Restore(saved);
        if (ui == null) return;
        try { turn = await ui.InvokeAsync<Turn>("turn"); }
        catch (JSException ex) { Console.Error.WriteLine(ex); }
    }

    private void Restore(string[] saved)
    {
        earned = saved.ToHashSet();
        fragments.Clear();
        fragments.UnionWith(PuzzleIds.FragmentsInOrder.Intersect(saved));
        if (fragments.Count != 3) earned.Remove(PuzzleIds.FinalePuzzle);
    }
    private async Task Award(string id)
    {
        if (earned.Add(id)) await Invoke(ui, "save", id);
    }
    private Task Stamp() => Award(current.BonusId);
    private Task Collect(PuzzleCompletedArgs args)
    {
        fragments.Add(args.FragmentId);
        return Award(args.FragmentId);
    }
    private Task Finish(FinaleCompletedArgs args) => Award(PuzzleIds.FinalePuzzle);

    public async ValueTask DisposeAsync()
    {
        await Invoke(map, "dispose");
        await Invoke(speech, "stopVoice");
        self?.Dispose();
        if (map != null) await map.DisposeAsync();
        if (speech != null) await speech.DisposeAsync();
        if (ui != null) await ui.DisposeAsync();
    }
}

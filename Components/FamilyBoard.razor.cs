using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;
using static souvenir.Services.Language;

namespace souvenir.Components;

public partial class FamilyBoard : IAsyncDisposable
{
    [Inject] private IJSRuntime JS { get; set; } = null!;
    [Parameter] public EventCallback<string[]> OnPlayer { get; set; }
    private record Row(string Id, string Name, int Score, bool Local);
    private record Board(string Current, string Name, string Room, string Endpoint, Row[] Rows, string[] Saved, string Message);
    private IJSObjectReference? module;
    private ElementReference dialog, input, connection;
    private string? focus;
    private PeriodicTimer? timer;
    private Board? board;
    private string nickname = "", endpoint = "", room = "", link = "";
    private string? error, copyMessage;
    private bool open, show, busy, editing, invited;
    private int revision;
    private bool Connected => board?.Room.Length > 0;
    private bool NameFixed => Connected && board!.Saved.Length > 0;
    // Let the first name replace the untouched default profile so a family of
    // two won't have a third, unused turn. Existing collections stay intact.
    private bool FirstPlayer => board is { Name: "Explorer", Saved.Length: 0 }
        && board.Rows.Count(row => row.Local) == 1;
    private string ShareNotice => T(
        "Share this phone’s nicknames and card scores with everyone who has the link. Names are fixed after the first shared card.",
        "Les pseudos et les scores de ce téléphone seront visibles avec le lien. Les pseudos sont fixes dès la première carte partagée.");
    private string SyncStatus(string message) => message switch
    {
        "" => "",
        "Storage unavailable. Progress lasts until you close this tab." => T(message, "Stockage indisponible. Votre progression sera perdue à la fermeture de cet onglet."),
        "Offline. Your cards are saved here. Retrying while the board is open." => T(message, "Hors ligne. Vos cartes sont enregistrées ici. Gardez le classement ouvert pour réessayer."),
        _ => message
    };
    private bool CanName => nickname.Trim().Length > 0 &&
        !board!.Rows.Any(r => r.Local && string.Equals(r.Name, nickname.Trim(), StringComparison.OrdinalIgnoreCase));

    public async Task Show(string invite = "")
    {
        if (open) return;
        open = show = true;
        invited = invite.Length > 0;
        room = invite;
        CancelEdit();
        await Change("refresh", "");
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        try
        {
            if (show && module != null && board != null)
            {
                show = false;
                await module.InvokeVoidAsync("show", dialog);
            }
            else if (focus is { } target)
            {
                focus = null;
                if (target == "home")
                {
                    await using var player = await JS.InvokeAsync<IJSObjectReference>("import", "./js/player.js");
                    await player.InvokeVoidAsync("moveFocus", "home");
                }
                else await (target == "input" ? input : connection).FocusAsync();
            }
        }
        catch (JSException ex) { Console.Error.WriteLine(ex); if (open) { Close(); StateHasChanged(); } }
    }

    private void Edit()
    {
        editing = true;
        nickname = board!.Name;
        focus = "input";
    }
    private void CancelEdit()
    {
        editing = false;
        nickname = "";
    }
    private void Decline()
    {
        invited = false;
        room = "";
        endpoint = board!.Endpoint;
    }
    private Task SaveName() => CanName ? Change(editing || FirstPlayer ? "rename" : "add", nickname) : Task.CompletedTask;
    private async Task Select(string id)
    {
        if (board!.Current != id) await Change("select", id);
        if (board.Current == id) Close();
    }
    private void Close()
    {
        revision++;
        open = busy = show = invited = false;
        focus = "home";
        timer?.Dispose();
        timer = null;
    }
    private async Task Share()
    {
        try
        {
            copyMessage = (await module!.InvokeAsync<string>("shareInvite")) switch
            {
                "shared" or "cancel" => null,
                "copied" => T("Link copied.", "Lien copié."),
                _ => link
            };
        }
        catch (JSException) { copyMessage = link; }
    }
    private async Task Copy()
    {
        try
        {
            await module!.InvokeVoidAsync("copyCode");
            copyMessage = T("Code copied.", "Code copié.");
        }
        catch (JSException) { copyMessage = T("Select the code above and copy it manually.", "Sélectionnez le code ci-dessus et copiez-le manuellement."); }
    }

    private Task Refresh() => Change("refresh", "");
    private async Task Change(string action, string value)
    {
        if (busy) return;
        busy = true;
        error = copyMessage = null;
        int version = ++revision;
        try
        {
            module ??= await JS.InvokeAsync<IJSObjectReference>("import", "./js/family.js");
            var snapshot = action == "refresh"
                ? await module.InvokeAsync<Board>("board")
                : await module.InvokeAsync<Board>("change", action, value, endpoint);
            if (version != revision) return;
            board = snapshot;
            if (action is "add" or "select" or "rename")
            {
                if (action == "add" || action == "rename" && !editing) focus = "input";
                CancelEdit();
                await OnPlayer.InvokeAsync(board.Saved);
            }
            if (board.Room == room || action is "connect" or "leave") invited = false;
            if (show || action is "connect" or "leave")
            {
                endpoint = invited ? await module.InvokeAsync<string>("defaultEndpoint") : board.Endpoint;
                if (!invited) room = "";
                link = Connected ? await module.InvokeAsync<string>("invite") : "";
            }
            if (action is "connect" or "leave") focus = "connection";
        }
        catch (JSException)
        {
            error = action == "connect"
                ? T("Check the family code and HTTPS server address.", "Vérifiez le code familial et l’adresse HTTPS du serveur.")
                : T("Could not update this player.", "Impossible de mettre à jour ce joueur.");
            if (board == null) { open = show = false; }
        }
        finally
        {
            if (version == revision) { busy = false; StateHasChanged(); }
        }
        if (version != revision) return;
        if (!Connected)
        {
            timer?.Dispose();
            timer = null;
            return;
        }
        if (timer == null) _ = Poll(timer = new PeriodicTimer(TimeSpan.FromSeconds(10)));
        await Update(version, action == "refresh");
    }

    private async Task Poll(PeriodicTimer clock)
    {
        while (await clock.WaitForNextTickAsync())
        {
            if (open && Connected && !busy) await InvokeAsync(() => Update(revision));
        }
    }

    private async Task Update(int version, bool fresh = false)
    {
        try
        {
            var synced = await module!.InvokeAsync<Board>("sync", fresh);
            if (version != revision) return;
            board = synced;
        }
        catch (JSException) { if (version == revision) error = T("Could not refresh scores.", "Impossible d’actualiser les scores."); }
        if (version == revision) StateHasChanged();
    }

    public async ValueTask DisposeAsync()
    {
        Close();
        if (module != null) await module.DisposeAsync();
    }
}

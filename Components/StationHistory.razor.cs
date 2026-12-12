using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;
using souvenir.Services;
using static souvenir.Services.Language;

namespace souvenir.Components;

public partial class StationHistory : IAsyncDisposable
{
    public enum Mode { Street, Site, End, Postcard, Panorama, Model, Conductor }

    [Inject] private IJSRuntime JS { get; set; } = null!;
    [Parameter] public int Stop { get; set; }
    [Parameter] public Mode InitialMode { get; set; }
    [Parameter] public EventCallback OnShutter { get; set; }
    [Parameter] public EventCallback OnClose { get; set; }
    [Parameter] public EventCallback OnSpeak { get; set; }
    [Parameter] public bool Speaking { get; set; }
    private ElementReference root;
    private IJSObjectReference? module;
    private Mode mode;
    private readonly string id = Guid.NewGuid().ToString("N");
    private bool closed, changed, failed, expanded;
    private Station Place => Station.All[Stop];
    private StationViews Views => StationViews.All[Place.Slug];
    private Mode DefaultPhotos => Views.Comparison == null ? Mode.Street : Mode.Postcard;
    private bool Flat => mode is not (Mode.Panorama or Mode.Model);
    private bool Split => mode is Mode.Street or Mode.Postcard or Mode.Site || mode is Mode.Panorama && Views.Panoramas.Length == 2;
    private bool Cropped => Flat && Stop is 0 or 1;
    private StreetPhoto Earlier => mode == Mode.Street && Views.Other != null ? Views.Other : Views.Earlier;
    private StreetPhoto Recent => mode switch
    {
        Mode.Postcard => Views.Square ?? Views.Trackside,
        Mode.End => Views.Trackside,
        _ => Views.Recent
    };
    private StreetPhoto[] Credits => mode switch
    {
        Mode.Panorama => Views.Panoramas,
        Mode.Postcard or Mode.End => [Recent],
        _ => [Earlier, Recent]
    };

    private string LeftLabel => mode switch
    {
        Mode.Postcard => RailwayLabel,
        Mode.Panorama => Views.Panoramas[0].Label,
        _ => Earlier.Label
    };
    private string RailwayLabel => Views.Square != null ? T("c. 1910","Vers 1910") : T("Railway era","Époque du rail");
    private string RightLabel => mode == Mode.Panorama ? Views.Panoramas[1].Label : Recent.Label;
    private string CanvasLabel => mode == Mode.Model ? T("3D station","Gare 3D") : T("Street panorama","Panorama de rue");
    private string Pressed(Mode option) => mode == option ? "true" : "false";
    private string Hint => mode switch
    {
        Mode.End => T("Trail end · 2025","Fin du parcours · 2025"),
        Mode.Model => T("Drag to look around. Pinch to zoom.", "Glissez pour regarder autour de vous. Pincez pour zoomer."),
        Mode.Panorama when Split => T("Drag to look around. Slide the handle to compare.", "Glissez pour regarder autour de vous. Déplacez le curseur pour comparer."),
        Mode.Panorama => T("Drag to explore the full panorama.", "Glissez pour explorer le panorama."),
        _ => T("Slide the divider to compare.", "Glissez le curseur pour comparer.")
    };
    private string Title => mode switch
    {
        Mode.Model => T("The station in the postcards","La gare des cartes postales"),
        Mode.Panorama when Stop == 1 => T("Winter to spring", "De l’hiver au printemps"),
        Mode.Panorama => T("Rue Mont · December 2024", "Rue Mont · décembre 2024"),
        Mode.End => T("Crossing the N42", "La traversée de la N42"),
        Mode.Postcard => Views.Comparison!.Caption,
        _ => Stop switch
        {
            0 => T("Where the station stood", "À l’emplacement de la gare"),
            1 => T("The station façade", "La façade de la gare"),
            2 => T("The cycle crossing", "La traversée cyclable"),
            _ => T("The blue gateway", "La porte bleue")
        }
    };
    private string Description => mode switch
    {
        Mode.Model => T("The buildings follow the old postcards. Dimensions, colours and surroundings are estimates.",
            "Les bâtiments reprennent les cartes postales anciennes. Les dimensions, les couleurs et les environs sont estimés."),
        Mode.Panorama when Stop == 1 => T("Follow the crossing to the trees. The two cameras were in opposite lanes, so nearby objects shift as you compare.",
            "Suivez le passage jusqu’aux arbres. Les photos ont été prises depuis deux voies opposées. Les objets proches se décalent quand on compare."),
        Mode.Panorama => T("Look for the red brick building at the crossing. This bicycle panorama tilts in places.",
            "Repérez le bâtiment en briques rouges au carrefour. Ce panorama pris à vélo penche par endroits."),
        Mode.End => T("The route ends here, north of Lessines. The location of the Baraque Marcel postcard remains uncertain.",
            "Le parcours s’arrête ici, au nord de Lessines. Le lieu de la carte de Baraque Marcel reste incertain."),
        Mode.Site => T("The car park and the former track bed show two sides of the old station site.",
            "Le parking et l’ancienne voie montrent deux côtés du site de la gare."),
        Mode.Postcard when Stop == 0 => T("The 1906 postmark dates the mailing. The passenger building was taken down in 1995. The viewpoints differ.",
            "Le cachet de 1906 date l’envoi. Le bâtiment des voyageurs a été démoli en 1995. Les angles de vue diffèrent."),
        Mode.Postcard when Stop == 1 => T("Follow the rails curving across the cobbles. The station gable on the left and the brick houses on the right still frame the square.",
            "Suivez les rails qui tournent sur les pavés. Le pignon de la gare à gauche et les maisons en briques à droite encadrent encore la place."),
        Mode.Postcard when Stop == 2 => T("Look for the Ogy sign above the platform. The 2025 photo follows the former track bed towards the crossing, from a different viewpoint.",
            "Repérez la plaque Ogy au-dessus du quai. En 2025, le sentier suit l’ancienne voie vers la traversée, sous un autre angle."),
        _ => Stop switch
        {
            0 => T("Look along the former tracks towards the brick houses. These photos were taken a few metres apart.",
                "Suivez l’ancienne voie vers les maisons en briques. Ces photos ont été prises à quelques mètres d’écart."),
            1 => T("Find the round gable window in both views. The camera moves along the square.",
                "Retrouvez la fenêtre ronde du pignon dans les deux vues. Le point de vue change le long de la place."),
            2 => T("Find the same cycle sign beside the brick wall. The close-up was already online in July 2023.",
                "Repérez le même panneau cyclable près du mur de briques. Le gros plan était déjà en ligne en juillet 2023."),
            _ => T("This gateway stands about 195 m before the N42. We have no verified railway postcard of this spot.",
                "Cette porte se trouve à environ 195 m de la N42. Aucune carte de l’époque du rail n’a pu être localisée ici.")
        }
    };

    protected override void OnInitialized()
    {
        mode = InitialMode switch
        {
            Mode.Model or Mode.Conductor when Views.HasModel => Mode.Model,
            Mode.Panorama when Views.HasPanorama => Mode.Panorama,
            _ => DefaultPhotos
        };
        expanded = mode == Mode.Model && InitialMode == Mode.Conductor;
        changed = true;
    }

    private async Task Choose(Mode next)
    {
        if (mode == next) return;
        if (Speaking) await OnSpeak.InvokeAsync();
        expanded = false;
        mode = next;
        changed = true;
    }

    private void Retry() => changed = true;

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (!changed || closed) return;
        changed = false;
        try
        {
            module ??= await JS.InvokeAsync<IJSObjectReference>("import", "./js/history/viewer.js");
            if (closed) { await module.DisposeAsync(); return; }
            if (failed)
            {
                failed = false;
                changed = true;
                StateHasChanged();
                return;
            }
            await module.InvokeVoidAsync("open", id, root, Place.Slug, Views.Panoramas, Views.Bearing);
        }
        catch (JSException ex)
        {
            Console.Error.WriteLine(ex);
            failed = true;
            if (!closed) StateHasChanged();
        }
    }

    public async ValueTask DisposeAsync()
    {
        closed = true;
        if (module == null) return;
        try { await module.InvokeVoidAsync("close", id); }
        catch (JSException ex) { Console.Error.WriteLine(ex); }
        finally { await module.DisposeAsync(); }
    }
}

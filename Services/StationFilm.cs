using static souvenir.Services.Language;

namespace souvenir.Services;

public sealed record StationFilm(int? Stop, string File, int Seconds, string Card, (string En, string Fr) Titles,
    (string En, string Fr) CardCaptions, (string En, string Fr) FilmCaptions, string? Preview = null)
{
    public string Duration => $"{Seconds / 60}:{Seconds % 60:00}";
    public string Title => T(Titles.En, Titles.Fr);
    public string CardDescription => T(CardCaptions.En, CardCaptions.Fr);
    public string Description => T(FilmCaptions.En, FilmCaptions.Fr);

    public static StationFilm? ForStop(int stop)
    {
        foreach (var film in All)
            if (film.Stop == stop) return film;
        return null;
    }

    // Keep the full edits from resources/ai-renders. The unlabeled montage spans
    // multiple locations, so it must never be selected by GPS as a station film.
    public static readonly StationFilm[] All = [
        new(1, "original-flobecq", 36, "puzzles/img/flobecq-la-gare-train.jpg",
            ("Flobecq station", "Gare de Flobecq"),
            ("A steam locomotive beside the platform at Flobecq.", "Une locomotive à vapeur le long du quai de Flobecq."),
            ("A poster announces festivities on 8 June 1882. A train pulls in, then the view moves across the square to the Hôtel National.",
             "Une affiche annonce les festivités du 8 juin 1882. Un train entre en gare. De l’autre côté de la place apparaît l’Hôtel National."), "films/original-flobecq.webp"),
        new(2, "original-ogy", 32, "puzzles/img/ogy-1-vue-du-chemin-de-fer.jpg",
            ("Ogy station", "Gare d’Ogy"),
            ("Seven sheep graze in the meadow below Ogy station. Can you spot the black one?",
             "Sept moutons broutent dans le pré au pied de la gare d’Ogy. Voyez-vous le mouton noir ?"),
            ("Follow the route from the meadow up Rue de la Station. Look for the Ogy sign as the view reaches the platform.",
             "Depuis le pré, remontez la rue de la Station. En arrivant sur le quai, cherchez la pancarte « Ogy »."), "films/original-ogy.webp"),
        new(null, "original-montage", 21, "gallery/flobecq.jpg",
            ("Along the railway", "Au fil du rail"),
            ("The platform at Flobecq, seen in the opening shot.", "Le quai de Flobecq que l’on voit au début du film."),
            ("The film opens at Flobecq and continues along the street at Ogy. The locations of the final two scenes are unconfirmed.",
             "Le film commence à Flobecq et se poursuit dans une rue d’Ogy. Les deux derniers lieux restent à identifier."))
    ];
}

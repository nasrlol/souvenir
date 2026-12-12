using souvenir.Puzzles.Logic;
using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Content;

/// <summary>A supplied historical photograph, served unmodified from wwwroot/puzzles/img.</summary>
/// <param name="Src">Web path.</param>
/// <param name="Width">Intrinsic width in pixels (for layout before load).</param>
/// <param name="Height">Intrinsic height in pixels.</param>
public sealed record PuzzleImage(string Src, int Width, int Height)
{
    public double Aspect => (double)Width / Height;
    public string AspectCss => FormattableString.Invariant($"{Width} / {Height}");
}

/// <summary>
/// Gameplay data: which archival photographs are used and where the interactive
/// regions sit on them (normalised 0..1, calibrated against the full-resolution
/// files). Player-facing wording lives in <see cref="PuzzleText"/>.
/// </summary>
public static class PuzzleAssets
{
    private const string Base = "puzzles/img/";

    // ---- Photographs (copied byte-for-byte from resources/postcards) ----
    public static readonly PuzzleImage Ellezelles1906 = new(Base + "ellezelles-la-gare-1906.jpg", 1625, 1062);
    public static readonly PuzzleImage FlobecqRue = new(Base + "flobecq-rue-de-la-gare.jpg", 1625, 1013);
    public static readonly PuzzleImage FlobecqHotel = new(Base + "flobecq-la-station-hotel-national.jpg", 1625, 1123);
    public static readonly PuzzleImage FlobecqFacade = new(Base + "flobecq-la-gare-facade.jpg", 1468, 916);
    public static readonly PuzzleImage FlobecqTrain = new(Base + "flobecq-la-gare-train.jpg", 1600, 1034);
    public static readonly PuzzleImage OgyPlatform = new(Base + "ogy-4-tout-le-monde-descend.jpg", 718, 1132);
    public static readonly PuzzleImage OgyPanorama = new(Base + "ogy-1-vue-du-chemin-de-fer.jpg", 1625, 1028);

    public static IEnumerable<PuzzleImage> All =>
        [Ellezelles1906, FlobecqRue, FlobecqHotel, FlobecqFacade, FlobecqTrain, OgyPlatform, OgyPanorama];

    // ---- Shared regions ----
    public static readonly NormRect EllezellesNameSign = new(0.79, 0.37, 0.92, 0.45);
    public static readonly NormRect EllezellesPostmark = new(0.02, 0.02, 0.22, 0.30);
    public static readonly NormRect EllezellesRoundWindow = new(0.82, 0.22, 0.88, 0.32);
    public static readonly NormRect FlobecqFacadeRoundWindow = new(0.52, 0.21, 0.59, 0.30);
    public static readonly NormRect OgyRoundWindow = new(0.52, 0.23, 0.62, 0.29);
    public static readonly NormRect OgyNameSign = new(0.77, 0.345, 0.88, 0.38);

    // ---- Stop 1: Ellezelles — Discover ----
    public const string TargetCyclist = "cyclist";
    public const string TargetNameSign = "name-sign";
    public const string TargetPostmark = "postmark";

    public static IReadOnlyList<DiscoveryTarget> EllezellesTargets =>
    [
        // The bicycle and its rider; four other men stand on the tracks close by.
        new(TargetCyclist, new NormRect(0.31, 0.75, 0.385, 0.855), Distractors:
        [
            new NormRect(0.25, 0.745, 0.282, 0.85), new NormRect(0.285, 0.745, 0.31, 0.85),
            new NormRect(0.40, 0.745, 0.428, 0.85), new NormRect(0.445, 0.745, 0.475, 0.85),
        ]),
        new(TargetNameSign, EllezellesNameSign),
        new(TargetPostmark, EllezellesPostmark, Required: false),
    ];

    // ---- Stop 2: Flobecq — Explore ----
    public const string CardRue = "rue-de-la-gare";
    public const string CardHotel = "hotel-national";
    public const string CardFacade = "facade";
    public const string CardTrain = "train";

    public static IReadOnlyDictionary<string, PuzzleImage> FlobecqCards { get; } = new Dictionary<string, PuzzleImage>
    {
        [CardRue] = FlobecqRue,
        [CardHotel] = FlobecqHotel,
        [CardFacade] = FlobecqFacade,
        [CardTrain] = FlobecqTrain,
    };

    /// <summary>Table layout order; deliberately not a geographic or chronological sequence.</summary>
    public static IReadOnlyList<string> FlobecqTableOrder => [CardHotel, CardTrain, CardRue, CardFacade];

    /// <summary>
    /// From immediate recognition to close comparison: the locomotive, then the
    /// trees, then a text-free detail of the Hôtel National (its lace-curtained
    /// window in the brick wall). Order matters for fairness: the hotel is also
    /// visible on Rue de la gare, so that card is explored (out of play) before
    /// the hotel round.
    /// </summary>
    public static IReadOnlyList<MatchRound> FlobecqRounds =>
    [
        new("locomotive", CardTrain, new NormRect(0.66, 0.30, 0.82, 0.68)),
        new("trees", CardRue, new NormRect(0.40, 0.08, 0.62, 0.62)),
        new("hotel", CardHotel, new NormRect(0.78, 0.30, 0.92, 0.56)),
    ];

    // ---- Stop 3: Ogy — Remember ----
    public const string TargetPlatformPerson = "platform-person";
    public const string TargetSignPerson = "sign-person";

    /// <summary>
    /// After the reveal: "can you spot someone who's still here?" — either of the two
    /// people visible on the postcard is a correct answer (finding one completes the stop).
    /// </summary>
    public static IReadOnlyList<DiscoveryTarget> OgyObserveTargets =>
    [
        new(TargetPlatformPerson, new NormRect(0.195, 0.475, 0.235, 0.55)),
        new(TargetSignPerson, new NormRect(0.785, 0.395, 0.825, 0.45)),
    ];

    /// <summary>Centre line between the two rails, from the near end to the platform.</summary>
    public static IReadOnlyList<NormPoint> OgyTrackPath =>
    [
        new(0.90, 0.762), new(0.75, 0.715), new(0.55, 0.66), new(0.38, 0.625), new(0.24, 0.598),
    ];

    // ---- Finale ----
    public const string MemoryEllezelles = "memory-ellezelles";
    public const string MemoryFlobecq = "memory-flobecq";
    public const string MemoryOgy = "memory-ogy";

    public static IReadOnlyList<(ThreadCard Card, PuzzleImage Image)> FinaleMemories =>
    [
        (new ThreadCard(MemoryEllezelles, EllezellesRoundWindow,
            [new(EllezellesNameSign, "sign"), new(EllezellesPostmark, "postmark")]), Ellezelles1906),
        (new ThreadCard(MemoryFlobecq, FlobecqFacadeRoundWindow, []), FlobecqFacade),
        (new ThreadCard(MemoryOgy, OgyRoundWindow, [new(OgyNameSign, "sign")]), OgyPlatform),
    ];

    /// <summary>
    /// The postcard is shown without the dealer's watermark strip along its bottom
    /// edge (display crop only). Fraction of the image height kept on screen.
    /// </summary>
    public const double PanoramaVisibleHeight = 0.975;

    /// <summary>Area covering the printed caption, hidden on loose pieces to keep the mystery.</summary>
    public static readonly NormRect PanoramaCaption = new(0.0, 0.0, 0.34, 0.085);

    /// <summary>Round window on the panorama (board coordinates), glints on reveal.</summary>
    public static readonly NormRect PanoramaRoundWindow = new(0.43, 0.335, 0.465, 0.395);

    public const int PieceCount = 3;

    /// <summary>
    /// Which slot each fragment belongs in. Fragments are earned in progression
    /// order (Ellezelles, Flobecq, Ogy) and show the left, right and centre of the postcard.
    /// </summary>
    public static IReadOnlyList<int> CorrectSlotForFragment => [0, 2, 1];
}

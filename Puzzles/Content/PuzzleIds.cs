namespace souvenir.Puzzles.Content;

/// <summary>Stable identifiers exposed to the rest of the application.</summary>
public static class PuzzleIds
{
    public const string Ellezelles = "ellezelles";
    public const string Flobecq = "flobecq";
    public const string Ogy = "ogy";

    public const string EllezellesPuzzle = "ellezelles.discover";
    public const string FlobecqPuzzle = "flobecq.explore";
    public const string OgyPuzzle = "ogy.remember";
    public const string FinalePuzzle = "line.finale";

    public const string EllezellesFragment = "ellezelles.fragment";
    public const string FlobecqFragment = "flobecq.fragment";
    public const string OgyFragment = "ogy.fragment";

    /// <summary>Fragment ids in progression order (positions 1, 2, 3).</summary>
    public static readonly IReadOnlyList<string> FragmentsInOrder =
        [EllezellesFragment, FlobecqFragment, OgyFragment];

    public static int PositionOf(string fragmentId) =>
        FragmentsInOrder.ToList().IndexOf(fragmentId) + 1;
}

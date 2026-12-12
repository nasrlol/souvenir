namespace souvenir.Puzzles.Contracts;

/// <summary>
/// Raised exactly once when a stop's puzzle is solved.
/// Provisional contract — agreed with the puzzle owner, to be confirmed with
/// the teammate responsible for railway progression.
/// </summary>
/// <param name="StopId">Stable stop id: "ellezelles", "flobecq" or "ogy".</param>
/// <param name="PuzzleId">Stable puzzle id, e.g. "ellezelles.discover".</param>
/// <param name="Position">Progression position along the line: 1, 2 or 3.</param>
/// <param name="FragmentId">Reward id, e.g. "ellezelles.fragment".</param>
/// <param name="AssistanceUsed">True if a strong hint or "Show me" was used.</param>
public sealed record PuzzleCompletedArgs(
    string StopId,
    string PuzzleId,
    int Position,
    string FragmentId,
    bool AssistanceUsed);

/// <summary>
/// Raised exactly once when the grand finale (common detail + fragment
/// assembly + reveal) is completed. The host uses this to trigger the
/// cinematic reward and the Lessines next-adventure teaser.
/// </summary>
/// <param name="PuzzleId">Always "line.finale".</param>
/// <param name="FragmentIds">The fragments assembled, in board order.</param>
/// <param name="AssistanceUsed">True if a strong hint or "Show me" was used.</param>
public sealed record FinaleCompletedArgs(
    string PuzzleId,
    IReadOnlyList<string> FragmentIds,
    bool AssistanceUsed);

namespace souvenir.Puzzles.Logic;

/// <summary>
/// Guarantees a completion is reported at most once, even if a success path
/// is re-entered (double taps, replayed or interrupted animations, re-renders).
/// </summary>
public sealed class CompletionGuard
{
    private int _completed;

    public bool IsCompleted => Volatile.Read(ref _completed) == 1;

    /// <summary>Returns true only for the first caller.</summary>
    public bool TryComplete() => Interlocked.Exchange(ref _completed, 1) == 0;

    /// <summary>Marks the puzzle as already completed (host-restored progress) without reporting.</summary>
    public void MarkAlreadyCompleted() => Interlocked.Exchange(ref _completed, 1);
}

namespace souvenir.Puzzles.Logic;

/// <summary>
/// Player-controlled hints. Nothing is revealed automatically:
/// the player asks via "Need a hint?" and each request goes one level deeper —
/// 1 = subtle verbal clue, 2 = more specific clue, 3 = brief highlight of the area.
/// After level 3, an explicit assisted completion ("Show me") becomes available.
///
/// Time and misses never reveal anything; after prolonged inactivity or several
/// incorrect attempts the ladder only <see cref="SuggestHint">suggests</see> asking.
/// Time is advanced explicitly so the ladder is deterministic and testable.
/// </summary>
public sealed class HintLadder
{
    public const int MaxLevel = 3;

    private readonly double _suggestAfterSeconds;
    private readonly int _suggestAfterMisses;
    private double _idle;
    private int _misses;

    public HintLadder(double suggestAfterSeconds = 30, int suggestAfterMisses = 3)
    {
        _suggestAfterSeconds = suggestAfterSeconds;
        _suggestAfterMisses = suggestAfterMisses;
    }

    /// <summary>Deepest hint requested for the current goal (0 = none).</summary>
    public int Level { get; private set; }

    /// <summary>Sticky: true once the player has requested any hint during this puzzle.</summary>
    public bool AnyHintUsed { get; private set; }

    /// <summary>A gentle nudge to use the hint button (never reveals anything itself).</summary>
    public bool SuggestHint { get; private set; }

    public bool CanRequest => Level < MaxLevel;

    /// <summary>Explicit assisted completion is offered once all three hints have been seen.</summary>
    public bool ShowMeAvailable => Level >= MaxLevel;

    /// <summary>The player asked for a hint: go one level deeper. Returns the new level.</summary>
    public int Request()
    {
        if (Level < MaxLevel) Level++;
        AnyHintUsed = true;
        SuggestHint = false;
        _idle = 0;
        _misses = 0;
        return Level;
    }

    /// <summary>Advances the inactivity timer; returns true if the suggestion state changed.</summary>
    public bool Advance(double seconds)
    {
        _idle += Math.Max(0, seconds);
        return Recompute();
    }

    /// <summary>An incorrect attempt (counts as activity); returns true if the suggestion state changed.</summary>
    public bool RegisterMiss()
    {
        _misses++;
        _idle = 0;
        return Recompute();
    }

    /// <summary>Any interaction resets the inactivity timer (but not the miss count).</summary>
    public void NoteActivity() => _idle = 0;

    /// <summary>A new goal begins: hints and suggestions restart (the assistance flag stays).</summary>
    public void Reset()
    {
        Level = 0;
        _idle = 0;
        _misses = 0;
        SuggestHint = false;
    }

    private bool Recompute()
    {
        var suggest = CanRequest && (_idle >= _suggestAfterSeconds || _misses >= _suggestAfterMisses);
        if (suggest == SuggestHint) return false;
        SuggestHint = suggest;
        return true;
    }
}

using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>A tempting-but-wrong region with its own gentle explanation.</summary>
/// <param name="Region">Where it is on the photograph.</param>
/// <param name="MessageKey">Which explanation to show (see PuzzleText).</param>
public sealed record NearMiss(NormRect Region, string MessageKey);

/// <summary>One memory card in the finale and where the shared detail is on it.</summary>
public sealed record ThreadCard(string Id, NormRect Target, IReadOnlyList<NearMiss> NearMisses);

public enum ThreadOutcome { Correct, NearMiss, Miss, AlreadySolved }

public readonly record struct ThreadResult(ThreadOutcome Outcome, string? MessageKey = null);

/// <summary>
/// Finale step A: spot the detail that all the station photographs share.
/// Tapping it on any one card solves the step (it then lights up on all of them).
/// </summary>
public sealed class CommonThreadState
{
    private readonly List<ThreadCard> _cards;

    public CommonThreadState(IEnumerable<ThreadCard> cards)
    {
        _cards = cards.ToList();
        if (_cards.Count < 2) throw new ArgumentException("At least two cards are needed.", nameof(cards));
    }

    public IReadOnlyList<ThreadCard> Cards => _cards;
    public bool IsSolved { get; private set; }
    public bool AssistanceUsed { get; private set; }

    public ThreadResult Tap(int cardIndex, double x, double y, double minWidth = 0, double minHeight = 0)
    {
        if (IsSolved) return new(ThreadOutcome.AlreadySolved);
        if (cardIndex < 0 || cardIndex >= _cards.Count) return new(ThreadOutcome.Miss);
        var card = _cards[cardIndex];

        var regions = new List<NormRect> { card.Target };
        regions.AddRange(card.NearMisses.Select(n => n.Region));
        var hit = HitTesting.Find(regions, x, y, 0.25, minWidth, minHeight);

        switch (hit)
        {
            case 0:
                IsSolved = true;
                return new(ThreadOutcome.Correct);
            case int i:
                return new(ThreadOutcome.NearMiss, card.NearMisses[i - 1].MessageKey);
            default:
                return new(ThreadOutcome.Miss);
        }
    }

    /// <summary>Keyboard / screen-reader path: choose the shared detail directly on a card.</summary>
    public ThreadResult SelectTarget()
    {
        if (IsSolved) return new(ThreadOutcome.AlreadySolved);
        IsSolved = true;
        return new(ThreadOutcome.Correct);
    }

    /// <summary>"Show me": solves the step and records assistance.</summary>
    public void Reveal()
    {
        if (IsSolved) return;
        AssistanceUsed = true;
        IsSolved = true;
    }

    public void MarkAssistanceUsed() => AssistanceUsed = true;
}

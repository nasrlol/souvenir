using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>One magnifier round: a detail that appears in exactly one available postcard.</summary>
/// <param name="Id">Stable id, also used as a text key.</param>
/// <param name="CorrectCardId">The postcard the detail comes from.</param>
/// <param name="Detail">The detail's region inside that postcard.</param>
public sealed record MatchRound(string Id, string CorrectCardId, NormRect Detail);

public enum PickOutcome { Correct, Wrong, Unavailable }

/// <summary>
/// "Which postcard is this detail from?" across several rounds. A solved card
/// is marked explored and can't be picked again, so later rounds stay unambiguous.
/// </summary>
public sealed class MatchRoundsState
{
    private readonly List<string> _cards;
    private readonly List<MatchRound> _rounds;
    private readonly HashSet<string> _explored = [];

    public MatchRoundsState(IEnumerable<string> cardIds, IEnumerable<MatchRound> rounds)
    {
        _cards = cardIds.ToList();
        _rounds = rounds.ToList();
        if (_rounds.Count == 0) throw new ArgumentException("At least one round is needed.", nameof(rounds));
        if (_rounds.Any(r => !_cards.Contains(r.CorrectCardId)))
            throw new ArgumentException("Every round's answer must be one of the cards.", nameof(rounds));
        if (_rounds.Select(r => r.CorrectCardId).Distinct().Count() != _rounds.Count)
            throw new ArgumentException("Each card can be the answer to only one round.", nameof(rounds));
    }

    public IReadOnlyList<string> Cards => _cards;
    public IReadOnlyList<MatchRound> Rounds => _rounds;
    public IReadOnlySet<string> Explored => _explored;
    public int RoundIndex { get; private set; }
    public MatchRound? Current => RoundIndex < _rounds.Count ? _rounds[RoundIndex] : null;
    public bool IsComplete => RoundIndex >= _rounds.Count;
    public bool AssistanceUsed { get; private set; }

    public bool IsAvailable(string cardId) => _cards.Contains(cardId) && !_explored.Contains(cardId);

    public PickOutcome Pick(string cardId)
    {
        if (Current is null || !IsAvailable(cardId)) return PickOutcome.Unavailable;
        if (cardId != Current.CorrectCardId) return PickOutcome.Wrong;

        _explored.Add(cardId);
        RoundIndex++;
        return PickOutcome.Correct;
    }

    public void MarkAssistanceUsed() => AssistanceUsed = true;

    /// <summary>"Show me": answers the current round and records assistance.</summary>
    public PickOutcome RevealAnswer()
    {
        if (Current is null) return PickOutcome.Unavailable;
        AssistanceUsed = true;
        return Pick(Current.CorrectCardId);
    }
}

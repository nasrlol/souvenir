using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>A thing to find in a photograph.</summary>
/// <param name="Id">Stable id, also used as a text key.</param>
/// <param name="Region">Where it is, in normalised image coordinates.</param>
/// <param name="Required">Required targets complete the puzzle; optional ones are bonus discoveries.</param>
/// <param name="Distractors">
/// Nearby look-alikes (e.g. other people). A tap squarely on one is a miss even if it
/// falls inside this target's enlarged touch area, so neighbours never count as correct.
/// </param>
public sealed record DiscoveryTarget(string Id, NormRect Region, bool Required = true,
    IReadOnlyList<NormRect>? Distractors = null);

public enum DiscoveryOutcome { Found, AlreadyFound, Miss }

public readonly record struct DiscoveryResult(DiscoveryOutcome Outcome, DiscoveryTarget? Target);

/// <summary>
/// "Find the objects in the photograph". Supports any number of required and
/// optional targets; completes once every required target has been found.
/// </summary>
public sealed class DiscoveryState
{
    private readonly List<DiscoveryTarget> _targets;
    private readonly HashSet<string> _found = [];

    public DiscoveryState(IEnumerable<DiscoveryTarget> targets)
    {
        _targets = targets.ToList();
        if (_targets.Count == 0 || !_targets.Any(t => t.Required))
            throw new ArgumentException("At least one required target is needed.", nameof(targets));
        if (_targets.Select(t => t.Id).Distinct().Count() != _targets.Count)
            throw new ArgumentException("Target ids must be unique.", nameof(targets));
    }

    public IReadOnlyList<DiscoveryTarget> Targets => _targets;
    public IReadOnlySet<string> Found => _found;
    public bool AssistanceUsed { get; private set; }

    public int RequiredCount => _targets.Count(t => t.Required);
    public int RequiredFound => _targets.Count(t => t.Required && _found.Contains(t.Id));
    public bool IsComplete => RequiredFound == RequiredCount;

    /// <summary>The next required target not yet found (used for hints and "Show me").</summary>
    public DiscoveryTarget? NextRequired => _targets.FirstOrDefault(t => t.Required && !_found.Contains(t.Id));

    public DiscoveryResult Tap(double x, double y, double minWidth = 0, double minHeight = 0)
    {
        foreach (var t in _targets)
        {
            if (t.Distractors is { Count: > 0 } ds && !t.Region.Contains(x, y) && ds.Any(d => d.Contains(x, y)))
                return new(DiscoveryOutcome.Miss, null);
        }

        var index = HitTesting.Find(_targets.Select(t => t.Region).ToList(), x, y, 0.2, minWidth, minHeight);
        if (index is null) return new(DiscoveryOutcome.Miss, null);

        var target = _targets[index.Value];
        return _found.Add(target.Id)
            ? new(DiscoveryOutcome.Found, target)
            : new(DiscoveryOutcome.AlreadyFound, target);
    }

    /// <summary>Keyboard / screen-reader path: select a target directly.</summary>
    public DiscoveryResult Select(string targetId)
    {
        var target = _targets.FirstOrDefault(t => t.Id == targetId);
        if (target is null) return new(DiscoveryOutcome.Miss, null);
        return _found.Add(target.Id)
            ? new(DiscoveryOutcome.Found, target)
            : new(DiscoveryOutcome.AlreadyFound, target);
    }

    /// <summary>"Show me": reveals the next required target and records assistance.</summary>
    public DiscoveryResult RevealNext()
    {
        var next = NextRequired;
        if (next is null) return new(DiscoveryOutcome.AlreadyFound, null);
        AssistanceUsed = true;
        _found.Add(next.Id);
        return new(DiscoveryOutcome.Found, next);
    }

    public void MarkAssistanceUsed() => AssistanceUsed = true;
}

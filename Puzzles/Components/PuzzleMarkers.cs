using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Components;

public enum MarkerKind
{
    /// <summary>Correct selection: gold ripple + outline around the object.</summary>
    Found,
    /// <summary>Incorrect selection: small neutral ring at the tap point.</summary>
    Miss,
    /// <summary>Near miss: soft amber ring at the tap point.</summary>
    Near,
}

/// <summary>A temporary selection marker drawn over a photograph.</summary>
public sealed record PuzzleMarker(int Id, NormRect Area, MarkerKind Kind);

/// <summary>A surface tap in normalised coordinates plus the rendered size (for minimum touch targets).</summary>
public readonly record struct SurfaceTap(double X, double Y, double RenderedWidth, double RenderedHeight)
{
    /// <summary>Minimum touch target (44 CSS px) expressed in normalised units.</summary>
    public double MinWidth => RenderedWidth > 0 ? 44 / RenderedWidth : 0;
    public double MinHeight => RenderedHeight > 0 ? 44 / RenderedHeight : 0;
}

/// <summary>A keyboard / screen-reader alternative to tapping a region of a photograph.</summary>
public sealed record AccessibleTarget(string Label, NormRect Area, Func<Task> Activate);

/// <summary>
/// Owns temporary markers and removes each one automatically after its
/// animation (the CSS also fades them out, so they disappear even if removal
/// is delayed).
/// </summary>
internal sealed class MarkerSet
{
    public const int FoundLifetimeMs = 1100;
    public const int MissLifetimeMs = 650;

    private readonly List<PuzzleMarker> _markers = [];
    private int _nextId;

    public IReadOnlyList<PuzzleMarker> Items => _markers;

    public PuzzleMarker Add(NormRect area, MarkerKind kind, Func<Task> onExpired, CancellationToken lifetime)
    {
        var marker = new PuzzleMarker(++_nextId, area, kind);
        _markers.Add(marker);
        _ = ExpireAsync(marker, kind == MarkerKind.Found ? FoundLifetimeMs : MissLifetimeMs, onExpired, lifetime);
        return marker;
    }

    public static NormRect PointArea(double x, double y, double size = 0.001) =>
        new(x - size, y - size, x + size, y + size);

    private async Task ExpireAsync(PuzzleMarker marker, int ms, Func<Task> onExpired, CancellationToken lifetime)
    {
        try
        {
            await Task.Delay(ms, lifetime);
        }
        catch (TaskCanceledException)
        {
            return;
        }
        if (_markers.Remove(marker)) await onExpired();
    }
}

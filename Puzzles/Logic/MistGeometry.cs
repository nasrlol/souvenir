using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>
/// Maps track progress to a CSS linear-gradient mask, so the mist clears in the
/// direction of travel. Pure maths, no rendering.
/// </summary>
public sealed class MistGeometry
{
    private readonly double _width;
    private readonly double _height;
    private readonly double _cornerFraction;
    private readonly double _startFraction;
    private readonly double _endFraction;

    public MistGeometry(NormPoint start, NormPoint end, double imageWidth, double imageHeight)
    {
        _width = imageWidth;
        _height = imageHeight;

        var dx = (end.X - start.X) * imageWidth;
        var dy = (end.Y - start.Y) * imageHeight;
        // CSS gradient angles: 0deg points up, 90deg points right (y grows downwards).
        AngleDegrees = (Math.Atan2(dx, -dy) * 180 / Math.PI + 360) % 360;

        // Begin fully misty: the clear edge starts behind the nearest image corner,
        // then sweeps quickly to the lantern's start so clearing follows the player.
        _cornerFraction = new[] { new NormPoint(0, 0), new NormPoint(1, 0), new NormPoint(0, 1), new NormPoint(1, 1) }
            .Min(FractionAlongGradient) - 0.08;
        _startFraction = Math.Max(_cornerFraction, FractionAlongGradient(start) - 0.02);
        _endFraction = FractionAlongGradient(end);
    }

    public double AngleDegrees { get; }

    /// <summary>Where the clear/misty boundary sits (0..1 along the gradient line) for a progress value.</summary>
    public double EdgeFraction(double progress)
    {
        if (progress >= 1) return 1.5; // fully clear
        const double lead = 0.08;
        var p = Math.Clamp(progress, 0, 1);
        if (p < lead) return _cornerFraction + p / lead * (_startFraction - _cornerFraction);
        return _startFraction + (p - lead) / (1 - lead) * (_endFraction - _startFraction);
    }

    /// <summary>Projects a point onto the gradient line (0 = gradient start, 1 = gradient end).</summary>
    public double FractionAlongGradient(NormPoint p) => FractionAlong(p, AngleDegrees);

    /// <summary>Angle of a gradient running across the track (perpendicular to travel).</summary>
    public double CrossAngleDegrees => (AngleDegrees + 90) % 360;

    /// <summary>
    /// Where the track runs across the perpendicular gradient: the centre (0..1) and a
    /// half-width (0..1) wide enough to cover every path point plus a margin in pixels.
    /// Used to thin the mist along the rails so they're recognisable before dragging.
    /// </summary>
    public (double Centre, double HalfWidth) TrackBand(IReadOnlyList<NormPoint> path, double marginPx)
    {
        var fractions = path.Select(p => FractionAlong(p, CrossAngleDegrees)).ToList();
        var min = fractions.Min();
        var max = fractions.Max();
        var rad = CrossAngleDegrees * Math.PI / 180;
        var length = Math.Abs(_width * Math.Sin(rad)) + Math.Abs(_height * Math.Cos(rad));
        return ((min + max) / 2, (max - min) / 2 + marginPx / length);
    }

    private double FractionAlong(NormPoint p, double angleDegrees)
    {
        var rad = angleDegrees * Math.PI / 180;
        var ux = Math.Sin(rad);
        var uy = -Math.Cos(rad);
        var length = Math.Abs(_width * ux) + Math.Abs(_height * uy);
        var px = (p.X - 0.5) * _width;
        var py = (p.Y - 0.5) * _height;
        return 0.5 + (px * ux + py * uy) / length;
    }
}

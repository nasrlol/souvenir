using System.Globalization;

namespace souvenir.Puzzles.Model;

/// <summary>
/// A rectangle in normalised image coordinates (0..1 on both axes), so hit
/// regions stay aligned with the photograph at any rendered size.
/// </summary>
public readonly record struct NormRect(double X1, double Y1, double X2, double Y2)
{
    public double Width => X2 - X1;
    public double Height => Y2 - Y1;
    public double CenterX => (X1 + X2) / 2;
    public double CenterY => (Y1 + Y2) / 2;

    public bool Contains(double x, double y) => x >= X1 && x <= X2 && y >= Y1 && y <= Y2;

    /// <summary>Grows the rectangle by a fraction of its own size on each side.</summary>
    public NormRect Inflate(double fraction) => new(
        X1 - Width * fraction, Y1 - Height * fraction,
        X2 + Width * fraction, Y2 + Height * fraction);

    /// <summary>Inline CSS that positions an absolutely placed element over this region.</summary>
    public string ToCss() => string.Create(CultureInfo.InvariantCulture,
        $"left:{X1 * 100:0.###}%;top:{Y1 * 100:0.###}%;width:{Width * 100:0.###}%;height:{Height * 100:0.###}%;");
}

/// <summary>A point in normalised image coordinates.</summary>
public readonly record struct NormPoint(double X, double Y);

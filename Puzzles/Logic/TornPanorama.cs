using System.Globalization;
using System.Text;
using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>Geometry of one torn piece of the panorama.</summary>
/// <param name="Left">Left edge of the piece's bounding box (board fraction).</param>
/// <param name="Right">Right edge of the piece's bounding box (board fraction).</param>
/// <param name="ClipPath">CSS clip-path polygon in the piece's own coordinates.</param>
public sealed record TornPiece(double Left, double Right, string ClipPath)
{
    public double Width => Right - Left;
    public NormRect Slot => new(Left, 0, Right, 1);
}

/// <summary>
/// Cuts the postcard into vertical pieces with irregular "torn" seams. A seam is
/// shared by both neighbouring pieces, so their edges fit together exactly. This
/// is display-only (CSS clip-path); the photograph file itself is never altered.
/// </summary>
public static class TornPanorama
{
    // Deterministic seam wobble (board fractions), so the tear always looks the same.
    private static readonly double[] Wobble = [0.000, 0.014, -0.008, 0.017, -0.013, 0.006, -0.016, 0.011, -0.004, 0.013, -0.010, 0.002];

    public static IReadOnlyList<TornPiece> Cut(int pieces)
    {
        if (pieces < 1) throw new ArgumentOutOfRangeException(nameof(pieces));

        // seams[k] = list of (x, y) points from top (y=0) to bottom (y=1)
        var seams = new List<(double X, double Y)[]>();
        for (var k = 0; k <= pieces; k++)
        {
            var baseX = (double)k / pieces;
            if (k == 0 || k == pieces)
            {
                seams.Add([(baseX, 0), (baseX, 1)]);
                continue;
            }
            var points = new (double, double)[Wobble.Length];
            for (var i = 0; i < Wobble.Length; i++)
            {
                var y = (double)i / (Wobble.Length - 1);
                var w = Wobble[(i + k * 5) % Wobble.Length];
                points[i] = (baseX + w, y);
            }
            seams.Add(points);
        }

        var result = new List<TornPiece>(pieces);
        for (var k = 0; k < pieces; k++)
        {
            var leftSeam = seams[k];
            var rightSeam = seams[k + 1];
            var left = leftSeam.Min(p => p.X);
            var right = rightSeam.Max(p => p.X);
            var width = right - left;

            var sb = new StringBuilder("polygon(");
            var first = true;
            void Add(double x, double y)
            {
                if (!first) sb.Append(',');
                first = false;
                sb.Append(CultureInfo.InvariantCulture, $"{(x - left) / width * 100:0.###}% {y * 100:0.###}%");
            }
            foreach (var p in leftSeam) Add(p.X, p.Y);                 // down the left edge
            foreach (var p in rightSeam.Reverse()) Add(p.X, p.Y);      // up the right edge
            sb.Append(')');

            result.Add(new TornPiece(left, right, sb.ToString()));
        }
        return result;
    }
}

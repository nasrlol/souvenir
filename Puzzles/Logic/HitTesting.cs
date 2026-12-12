using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>Shared, forgiving hit-testing for regions on a photograph.</summary>
public static class HitTesting
{
    /// <summary>
    /// Returns the region the point falls in, or null. Each region is inflated by
    /// <paramref name="padding"/> (fraction of its size) and grown to at least
    /// <paramref name="minWidth"/> x <paramref name="minHeight"/> (normalised units,
    /// e.g. 44 px converted for the rendered size) so small details stay easy to tap.
    /// When regions overlap, the one whose centre is closest wins.
    /// </summary>
    public static int? Find(IReadOnlyList<NormRect> regions, double x, double y,
        double padding = 0.2, double minWidth = 0, double minHeight = 0)
    {
        int? best = null;
        var bestDistance = double.MaxValue;
        for (var i = 0; i < regions.Count; i++)
        {
            var r = Expand(regions[i], padding, minWidth, minHeight);
            if (!r.Contains(x, y)) continue;
            var dx = x - r.CenterX;
            var dy = y - r.CenterY;
            var d = dx * dx + dy * dy;
            if (d < bestDistance)
            {
                bestDistance = d;
                best = i;
            }
        }
        return best;
    }

    public static NormRect Expand(NormRect r, double padding, double minWidth, double minHeight)
    {
        var inflated = r.Inflate(padding);
        var halfW = Math.Max(inflated.Width, minWidth) / 2;
        var halfH = Math.Max(inflated.Height, minHeight) / 2;
        return new NormRect(inflated.CenterX - halfW, inflated.CenterY - halfH,
            inflated.CenterX + halfW, inflated.CenterY + halfH);
    }
}

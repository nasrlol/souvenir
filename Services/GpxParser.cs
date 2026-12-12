using System.Runtime.InteropServices;
using System.Runtime.Intrinsics;
using System.Xml;

namespace souvenir.Services;

// Store adjacent segments contiguously for four-way SIMD projection on each GPS fix.
public sealed class TrailRoute
{
    private readonly float[] east, south, dx, dy, inverse, lengths;
    private readonly int segments;
    public byte[] Geometry { get; }

    internal TrailRoute(List<float> x, List<float> y)
    {
        segments = x.Count - 1;
        if (segments < 1) throw new InvalidDataException("GPX track is empty");
        int count = (segments + 3) & ~3;
        east = new float[count];
        south = new float[count];
        dx = new float[count];
        dy = new float[count];
        inverse = new float[count];
        lengths = new float[segments + 1];
        // Packed XYZ triples use Blazor's binary interop path. Z is distance along the trail.
        Geometry = new byte[x.Count * 3 * sizeof(float)];
        var buffer = MemoryMarshal.Cast<byte, float>(Geometry);
        double total = 0;
        for (int i = 0; i <= segments; i++)
        {
            buffer[3*i] = x[i];
            buffer[3*i+1] = y[i];
            buffer[3*i+2] = lengths[i] = (float)total;
            if (i == segments) break;
            east[i] = x[i];
            south[i] = y[i];
            dx[i] = x[i+1] - x[i];
            dy[i] = y[i+1] - y[i];
            float squared = dx[i]*dx[i] + dy[i]*dy[i];
            inverse[i] = 1 / squared;
            total += Math.Sqrt(squared);
        }
    }

    public float[] Nearest(double latitude, double longitude)
    {
        var x = Vector128.Create((float)((longitude - 3.6745) * 70600));
        var y = Vector128.Create((float)((50.745 - latitude) * 111200));
        float best = float.PositiveInfinity, at = 0;
        for (int i = 0; i < segments; i += 4)
        {
            var a = x - Vector128.Create(east, i);
            var b = y - Vector128.Create(south, i);
            var u = Vector128.Create(dx, i);
            var v = Vector128.Create(dy, i);
            var t = Vector128.Clamp((a*u + b*v) * Vector128.Create(inverse, i),
                Vector128<float>.Zero, Vector128<float>.One);
            a -= t*u;
            b -= t*v;
            var squared = a*a + b*b;
            if (!Vector128.LessThanAny(squared, Vector128.Create(best))) continue;
            for (int j = 0; j < 4 && i+j < segments; j++)
            {
                if (squared[j] >= best) continue;
                best = squared[j];
                at = lengths[i+j] + t[j]*(lengths[i+j+1]-lengths[i+j]);
            }
        }
        return [at, MathF.Sqrt(best)];
    }
}

public static class GpxParser
{
    public static TrailRoute ReadTrack(string xml)
    {
        using var reader = XmlReader.Create(new StringReader(xml));
        List<float> x = [], y = [];
        while (reader.Read())
        {
            if (reader.NodeType != XmlNodeType.Element || reader.LocalName != "trkpt") continue;
            float a = (float)((XmlConvert.ToDouble(reader["lon"]!) - 3.6745) * 70600);
            float b = (float)((50.745 - XmlConvert.ToDouble(reader["lat"]!)) * 111200);
            if (x.Count > 0 && a == x[^1] && b == y[^1]) continue;
            x.Add(a);
            y.Add(b);
        }
        return new TrailRoute(x, y);
    }
}

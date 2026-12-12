using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Runtime.Intrinsics;
using System.Text.Json;
using System.Xml.Linq;

using souvenir.Services;

static class RouteCheck
{
    // Match the trail's metre projection independently of the application's float buffers.
    readonly record struct Point(double X, double Y)
    {
        public static Point FromGps(double lat, double lon) =>
            new((lon - 3.6745) * 70600, (50.745 - lat) * 111200);
        public double Lat => 50.745 - Y / 111200;
        public double Lon => 3.6745 + X / 70600;
        public double DistanceTo(Point p) => double.Hypot(p.X - X, p.Y - Y);
        public Point Lerp(Point p, double t) => new(X + (p.X - X) * t, Y + (p.Y - Y) * t);
        public double FractionOn(Point a, Point b)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y;
            if (dx == 0 && dy == 0) return 0;
            return Math.Clamp(((X - a.X) * dx + (Y - a.Y) * dy) / (dx * dx + dy * dy), 0, 1);
        }
    }

    static void Check(bool success, string reason)
    {
        if (!success) throw new InvalidDataException(reason);
    }

    static void AssertNear(double actual, double expected, double tolerance, string context)
    {
        Check(Math.Abs(actual - expected) <= tolerance,
            $"{context} expected {expected:F6} m, got {actual:F6} m (tolerance {tolerance:F4} m)");
    }

    static void Main()
    {
        SyntheticTests();
        string xml = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "trails.gpx"));
        TrailRoute route = GpxParser.ReadTrack(xml);
        Point[] reference = LoadReference(xml);
        double[] distances = CheckGeometry(route, reference);
        CheckStations(route, distances[^1]);
        CheckAtlas(reference);
        Point[] queries = CheckMatches(route, reference, distances);
        Profile(route, queries);
    }

    static string Track(IEnumerable<Point> points) =>
        new XElement("gpx", new XElement("trk", new XElement("trkseg",
            points.Select(p => new XElement("trkpt", new XAttribute("lat", p.Lat),
                new XAttribute("lon", p.Lon)))))).ToString();

    static void SyntheticTests()
    {
        Point start = new(300, 400);
        foreach (var xml in new[] { "<gpx/>", Track([start]), Track([start, start]) })
        {
            try { GpxParser.ReadTrack(xml); }
            catch (InvalidDataException) { continue; }
            throw new InvalidDataException("A route with no usable segment was accepted.");
        }

        // Exercise every possible SIMD tail and bounds on both sides of the trail.
        for (int n = 1; n <= 8; n++)
        {
            Point[] line = Enumerable.Range(0, n + 1).Select(i => new Point(300 + i * 10, 400)).ToArray();
            var route = GpxParser.ReadTrack(Track(line.SelectMany(p => new[] { p, p, p })));
            Check(route.Geometry.Length == (n + 1) * 3 * sizeof(float), "Consecutive duplicate points survived.");
            Test(new(0, 0), 0, 500); // Padded lanes at the origin must be ignored.
            Test(new(295, 400), 0, 5);
            Test(new(307.5, 403), 7.5, 3);
            Test(new(300 + 10 * n, 400), 10 * n, 0);
            Test(new(303 + 10 * n, 396), 10 * n, 5);

            void Test(Point fix, double along, double offset)
            {
                var match = route.Nearest(fix.Lat, fix.Lon);
                AssertNear(match[0], along, 0.001, $"Segment count {n}, along");
                AssertNear(match[1], offset, 0.001, $"Segment count {n}, offset");
            }
        }

        var retrace = GpxParser.ReadTrack(Track([start, new(310, 400), start]));
        Check(retrace.Geometry.Length == 9 * sizeof(float), "A non-consecutive revisit was removed.");
        Point tie = new(305, 400);
        AssertNear(retrace.Nearest(tie.Lat, tie.Lon)[0], 5, 0.001, "First segment wins equal-distance ties");
        Console.WriteLine("Passed empty routes, duplicates, revisits, projection bounds, ties and SIMD tails.");
    }

    static Point[] LoadReference(string xml)
    {
        var points = new List<Point>();
        foreach (var node in XDocument.Parse(xml).Descendants().Where(n => n.Name.LocalName == "trkpt"))
        {
            Point p = Point.FromGps((double)node.Attribute("lat")!, (double)node.Attribute("lon")!);
            if (points.Count == 0 || p != points[^1]) points.Add(p);
        }
        Check(points.Count > 1, "Missing GPX reference.");
        return points.ToArray();
    }

    static double[] CheckGeometry(TrailRoute route, Point[] points)
    {
        var data = MemoryMarshal.Cast<byte, float>(route.Geometry.AsSpan());
        Check(data.Length == 3 * points.Length, "Packed geometry count disagrees with XML.");
        var lengths = new double[points.Length];
        for (int i = 0; i < points.Length; i++)
        {
            if (i > 0) lengths[i] = lengths[i - 1] + points[i - 1].DistanceTo(points[i]);
            AssertNear(data[i * 3], points[i].X, .001, $"Point {i} east");
            AssertNear(data[i * 3 + 1], points[i].Y, .001, $"Point {i} south");
            AssertNear(data[i * 3 + 2], lengths[i], .05, $"Point {i} route distance");
        }
        Console.WriteLine($"Passed {points.Length} packed points across {lengths[^1]:F2} m.");
        return lengths;
    }

    static void CheckStations(TrailRoute route, double length)
    {
        // A reversed or unrelated GPX can agree perfectly with its own scalar reference.
        // Pin the four playable chapters to their approximate locations on this fixture.
        (string Name, double Metres)[] stops =
            [("Ellezelles", 0), ("Flobecq", 5740), ("Ogy", 9180), ("Lessines", length)];
        Check(Station.All.Length == stops.Length, "The playable route and station list differ.");
        AssertNear(length, 13230, 50, "L87 trail length");
        for (int i = 0; i < stops.Length; i++)
        {
            var station = Station.All[i];
            Check(station.Name == stops[i].Name, $"Unexpected station at position {i}.");
            var fix = route.Nearest(station.Latitude, station.Longitude);
            AssertNear(fix[0], stops[i].Metres, 100, station.Name + " along trail");
            // The modern trail takes a short road connection past Flobecq.
            AssertNear(fix[1], 0, 100, station.Name + " distance to trail");
            Console.WriteLine($"{station.Name} at {fix[0]:F2} m, {fix[1]:F2} m from trail.");
        }
    }

    static void CheckAtlas(Point[] track)
    {
        using var atlas = JsonDocument.Parse(File.ReadAllBytes(
            Path.Combine(AppContext.BaseDirectory, "pays-des-collines.json")));
        var root = atlas.RootElement;
        // Unlike the paths, town tuples are [name, longitude, latitude, source id].
        var towns = root.GetProperty("towns");
        Check(towns.GetArrayLength() > 0, "Missing atlas towns.");
        foreach (var town in towns.EnumerateArray())
        {
            Point location = Point.FromGps(town[2].GetDouble(), town[1].GetDouble());
            Check(track.Any(p => p.DistanceTo(location) < 15000),
                $"Atlas town {town[0]} is outside the trail region. Check coordinate order and units.");
        }

        // SPW, Ligne 87, Infos pratiques. Coordinates converted from DMS to decimal degrees.
        // https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines/de-ellezelles-a-lessines.html
        var start = Point.FromGps(50.7449861, 3.6745028);
        var end = Point.FromGps(50.7265722, 3.8354778);
        // The GPX includes a short extra bend at the N42 crossing.
        AssertNear(track[0].DistanceTo(start), 0, 20, "GPX start at Rue Mont (N519)");
        AssertNear(track[^1].DistanceTo(end), 0, 20, "GPX end at Chaussée de Grammont (N42)");

        foreach (var key in new[] { "fields", "wood", "urban", "rivers", "lanes" })
            _ = Segments(root, key).Count();
        // A junction can be mid-segment in the simplified offline OSM roads.
        var roads = Segments(root, "roads").ToArray();
        double startRoad = Nearest(track[0], roads), endRoad = Nearest(track[^1], roads);
        AssertNear(startRoad, 0, 5, "GPX start to atlas road");
        AssertNear(endRoad, 0, 5, "GPX end to atlas road");
        Console.WriteLine($"Passed atlas layers and towns. Endpoint road offsets {startRoad:F2} m and {endRoad:F2} m.");

        using var local = JsonDocument.Parse(File.ReadAllBytes(
            Path.Combine(AppContext.BaseDirectory, "local-streets.json")));
        var streets = Segments(local.RootElement, "streets").ToArray();
        var network = streets.Concat(Segments(local.RootElement, "paths")).ToArray();
        // Check the independently sourced GPX against the simplified local OSM layer.
        double worst = track.Max(point => Nearest(point, network));
        AssertNear(worst, 0, 10, "Largest GPX vertex offset from local streets and paths");
        foreach (var station in Station.All.Where(s => s.Name is "Flobecq" or "Ogy"))
            AssertNear(Nearest(Point.FromGps(station.Latitude, station.Longitude), streets), 0, 15,
                station.Name + " distance to local street");
        Console.WriteLine($"Passed local street coverage. Maximum GPX vertex offset {worst:F2} m.");

        static double Nearest(Point p, (Point A, Point B)[] segments) =>
            segments.Min(s => p.DistanceTo(s.A.Lerp(s.B, p.FractionOn(s.A, s.B))));
    }

    static IEnumerable<(Point A, Point B)> Segments(JsonElement root, string key)
    {
        var paths = root.GetProperty(key);
        Check(paths.GetArrayLength() > 0, $"Empty map layer {key}.");
        int minimum = key is "fields" or "wood" or "urban" ? 6 : 4;
        foreach (var path in paths.EnumerateArray())
        {
            int count = path.GetArrayLength();
            Check(count >= minimum && count % 2 == 0, $"Incomplete coordinate pairs in {key}.");
            Point previous = default;
            for (int i = 0; i < count; i += 2)
            {
                Point point = new(path[i].GetDouble(), path[i + 1].GetDouble());
                Check(double.IsFinite(point.X) && double.IsFinite(point.Y), $"Invalid coordinate in {key}.");
                if (i > 0) yield return (previous, point);
                previous = point;
            }
        }
    }

    static (double along, double error) ReferenceMatch(Point query, Point[] points, double[] distances)
    {
        double best = double.PositiveInfinity, along = 0;
        for (int i = 1; i < points.Length; i++)
        {
            Point a = points[i - 1], b = points[i];
            double t = query.FractionOn(a, b);
            Point nearest = a.Lerp(b, t);
            double ex = query.X - nearest.X, ey = query.Y - nearest.Y;
            double squared = ex * ex + ey * ey;
            if (squared >= best) continue;
            best = squared;
            along = distances[i - 1] + t * (distances[i] - distances[i - 1]);
        }
        return (along, Math.Sqrt(best));
    }

    static Point[] CheckMatches(TrailRoute route, Point[] points, double[] distances)
    {
        var fixes = new List<Point> { points[0] };
        double[] offsets = [-500, -350, -40, -3, 3, 40, 350, 500];
        for (int i = 1; i < points.Length; i++)
        {
            Point a = points[i - 1], b = points[i], mid = a.Lerp(b, .5);
            fixes.Add(mid);
            fixes.Add(b);
            if (i % 11 != 0) continue;
            foreach (double offset in offsets)
            {
                double k = offset / a.DistanceTo(b);
                fixes.Add(new(mid.X - (b.Y - a.Y) * k, mid.Y + (b.X - a.X) * k));
            }
        }
        double maxAlong = 0, maxOffset = 0;
        foreach (var p in fixes)
        {
            var result = route.Nearest(p.Lat, p.Lon);
            var expected = ReferenceMatch(p, points, distances);
            AssertNear(result[1], expected.error, .003, $"Cross-track at {p}");
            AssertNear(result[0], expected.along, .1, $"Along-track at {p}");
            maxAlong = Math.Max(maxAlong, Math.Abs(result[0] - expected.along));
            maxOffset = Math.Max(maxOffset, Math.Abs(result[1] - expected.error));
        }
        Console.WriteLine($"Passed {fixes.Count} fixes. Max along-track deviation {maxAlong:F4} m, cross-track {maxOffset:F4} m.");
        return fixes.ToArray();
    }

    static void Profile(TrailRoute route, Point[] fixes)
    {
        // Warm up the same inputs before timing. No XML work or assertions in the timed loop.
        const int rounds = 48;
        double checksum = Run(8);
        long bytes = GC.GetAllocatedBytesForCurrentThread();
        long started = Stopwatch.GetTimestamp();
        checksum += Run(rounds);
        var elapsed = Stopwatch.GetElapsedTime(started);
        long allocated = GC.GetAllocatedBytesForCurrentThread() - bytes;
        int n = fixes.Length * rounds;
        Console.WriteLine($"{RuntimeInformation.ProcessArchitecture} Vector128 acceleration {Vector128.IsHardwareAccelerated}");
        Console.WriteLine($"{n} fixes, {elapsed.TotalMicroseconds / n:F2} us/fix, {(double)allocated / n:F2} B/fix, checksum {checksum:F1}");

        double Run(int repeat)
        {
            double total = 0;
            for (int i = 0; i < repeat; i++)
                foreach (var p in fixes)
                {
                    var r = route.Nearest(p.Lat, p.Lon);
                    total += r[0] + r[1];
                }
            return total;
        }
    }
}

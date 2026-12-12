using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

/// <summary>
/// "Follow the rails to the platform". Progress is the furthest point reached
/// along a fixed path. It never moves backwards and is kept when the finger
/// lifts, so the player can't lose progress.
/// </summary>
public sealed class TrackRevealState
{
    private readonly NormPoint[] _path;
    private readonly double[] _cumulative; // cumulative length at each vertex, in image-width units
    private readonly double _heightOverWidth;
    private readonly double _corridor;
    private readonly double _maxLead;

    /// <param name="path">Path vertices from start to finish, normalised image coordinates.</param>
    /// <param name="imageWidth">Image width in pixels (only the aspect ratio matters).</param>
    /// <param name="imageHeight">Image height in pixels.</param>
    /// <param name="corridor">How far from the path (in image widths) a pointer still counts.</param>
    /// <param name="maxLead">How far ahead of current progress (fraction of path) one update may jump.</param>
    /// <param name="autoCompleteAt">Progress at which the rest of the path completes by itself.</param>
    public TrackRevealState(IReadOnlyList<NormPoint> path, double imageWidth, double imageHeight,
        double corridor = 0.22, double maxLead = 0.3, double autoCompleteAt = 0.85)
    {
        if (path.Count < 2) throw new ArgumentException("A path needs at least two points.", nameof(path));
        _path = path.ToArray();
        _heightOverWidth = imageHeight / imageWidth;
        _corridor = corridor;
        _maxLead = maxLead;
        AutoCompleteAt = autoCompleteAt;

        _cumulative = new double[_path.Length];
        for (var i = 1; i < _path.Length; i++)
            _cumulative[i] = _cumulative[i - 1] + Distance(_path[i - 1], _path[i]);
    }

    public IReadOnlyList<NormPoint> Path => _path;
    public double AutoCompleteAt { get; }
    public double Progress { get; private set; }
    public bool IsComplete => Progress >= 1;
    public bool AssistanceUsed { get; private set; }

    private double TotalLength => _cumulative[^1];

    /// <summary>Feeds a pointer position; returns true if progress increased.</summary>
    public bool Update(double x, double y)
    {
        if (IsComplete) return false;
        var (t, distance) = Project(new NormPoint(x, y));
        if (distance > _corridor || t <= Progress) return false;

        var next = Math.Min(t, Progress + _maxLead);
        return SetProgress(next);
    }

    /// <summary>Accessible "hold to arrive" path: advances by a fraction of the route.</summary>
    public bool Advance(double fraction) => !IsComplete && SetProgress(Progress + Math.Max(0, fraction));

    /// <summary>"Show me" / skip: completes the route and records assistance.</summary>
    public void CompleteWithAssistance()
    {
        AssistanceUsed = true;
        Progress = 1;
    }

    /// <summary>The point on the path at fraction <paramref name="t"/> (0..1).</summary>
    public NormPoint PointAt(double t)
    {
        var target = Math.Clamp(t, 0, 1) * TotalLength;
        for (var i = 1; i < _path.Length; i++)
        {
            if (target > _cumulative[i] && i < _path.Length - 1) continue;
            var segment = _cumulative[i] - _cumulative[i - 1];
            var u = segment <= 0 ? 0 : Math.Clamp((target - _cumulative[i - 1]) / segment, 0, 1);
            var a = _path[i - 1];
            var b = _path[i];
            return new NormPoint(a.X + (b.X - a.X) * u, a.Y + (b.Y - a.Y) * u);
        }
        return _path[^1];
    }

    /// <summary>Nearest position on the path as (fraction along path, distance in image widths).</summary>
    public (double T, double Distance) Project(NormPoint p)
    {
        var bestT = 0.0;
        var bestDistance = double.MaxValue;
        for (var i = 1; i < _path.Length; i++)
        {
            var a = _path[i - 1];
            var b = _path[i];
            var abx = b.X - a.X;
            var aby = (b.Y - a.Y) * _heightOverWidth;
            var apx = p.X - a.X;
            var apy = (p.Y - a.Y) * _heightOverWidth;
            var lengthSquared = abx * abx + aby * aby;
            var u = lengthSquared <= 0 ? 0 : Math.Clamp((apx * abx + apy * aby) / lengthSquared, 0, 1);
            var dx = apx - abx * u;
            var dy = apy - aby * u;
            var distance = Math.Sqrt(dx * dx + dy * dy);
            if (distance < bestDistance)
            {
                bestDistance = distance;
                var along = _cumulative[i - 1] + (_cumulative[i] - _cumulative[i - 1]) * u;
                bestT = TotalLength <= 0 ? 0 : along / TotalLength;
            }
        }
        return (bestT, bestDistance);
    }

    private bool SetProgress(double value)
    {
        var clamped = Math.Clamp(value, 0, 1);
        if (clamped >= AutoCompleteAt) clamped = 1;
        if (clamped <= Progress) return false;
        Progress = clamped;
        return true;
    }

    private double Distance(NormPoint a, NormPoint b)
    {
        var dx = b.X - a.X;
        var dy = (b.Y - a.Y) * _heightOverWidth;
        return Math.Sqrt(dx * dx + dy * dy);
    }
}

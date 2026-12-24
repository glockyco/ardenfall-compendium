using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>A spot at which the player might get from one part of the ground to another.</summary>
/// <param name="FromPart">The part of the ground, which <see cref="Ground.Links"/> hold together.</param>
/// <param name="Distance">Seen from above, from the edge of the ground to the target.</param>
/// <param name="RunUp">Ground behind the start for a sprint, the farthest point first. Empty when a stand is enough.</param>
/// <param name="Group">The spots of one group are other tries at the same way.</param>
/// <param name="Enough">How many clear spots of a group say all that there is to say.</param>
public sealed record CrossingSpot(
    Ref Map,
    int FromTriangle,
    int FromPart,
    Vector3 From,
    int ToTriangle,
    int ToPart,
    Vector3 To,
    float Distance,
    IReadOnlyList<Vector3> RunUp,
    int Group = 0,
    int Enough = 1)
{
    public float Rise => To.y - From.y;
}

/// <summary>Finds the spots at which two separate parts of the ground come close enough for a new character.</summary>
/// <remarks>
/// It works on the navigation mesh alone, which ends the same way at a ledge, a fence and a wall. What
/// stands between the parts is the question of <see cref="CrossingTest"/>. The mesh of a whole world takes
/// some seconds on several threads, and nothing here asks the engine.
/// </remarks>
public sealed class CrossingFinder
{
    /// <summary>A deeper drop costs a new character more than half of the health.</summary>
    private const float DeepestDrop = 45;

    /// <summary>The farthest targets, in metres from the edge of the mesh. A sprint gets a little less far.</summary>
    public const float Farthest = 5.75f;

    // A small target can be close by, and a far one is worth fewer tries.
    private static readonly float[] Distances =
    {
        0.25f, 0.5f, 0.75f, 1, 1.25f, 1.5f, 1.75f, 2, 2.25f, 2.5f, 2.75f, 3, 3.5f, 4, 4.5f, 5, Farthest,
    };

    private const int Threads = 6;

    /// <summary>The distance between two starts along an edge.</summary>
    private const float Spacing = 0.5f;

    /// <summary>The size of the squares over which the spots of two parts are spread.</summary>
    private const float Square = 2;

    /// <summary>The spots in each square between two large parts, whose border can be long and have one opening.</summary>
    private const int SpotsPerSquare = 3;

    /// <summary>All spots between two parts of which one is small. Most are the tops of rocks, roofs and crates.</summary>
    private const int SpotsOfSmallPart = 8;

    private const int EnoughOfSmallPart = 3;

    /// <summary>In square metres.</summary>
    private const float Large = 100;

    /// <summary>How far the start stands behind the edge, because the body is wider than the one of the mesh.</summary>
    private const float Inset = 0.15f;

    /// <summary>A sprint needs its full speed before the jump.</summary>
    private const float RunUpLength = 2;

    // Straight out, and to both sides of it.
    private static readonly float[] Turns = { 0, 35, -35 };

    private readonly Ground _ground;
    private readonly Vector3[] _corners;
    private readonly PlayerBody _body;
    private readonly Func<Vector3, bool> _isBuilt;
    private readonly int[] _parts;
    private readonly float[] _sizes;
    private readonly HashSet<long> _inner = new();
    private readonly Dictionary<(int X, int Z), List<int>> _tiles = new();
    /// <param name="isBuilt">Whether the build has the scene of the cell around a point. Elsewhere is nothing.</param>
    public CrossingFinder(Ground ground, PlayerBody body, Func<Vector3, bool> isBuilt)
    {
        _ground = ground;
        _body = body;
        _isBuilt = isBuilt;
        _corners = ground.Triangles.Select(vertex => new Vector3(
            ground.Vertices[3 * vertex] / 1000f, ground.Vertices[3 * vertex + 1] / 1000f, ground.Vertices[3 * vertex + 2] / 1000f)).ToArray();
        _parts = Enumerable.Range(0, ground.Triangles.Count / 3).ToArray();
        for (var link = 0; link < ground.Links.Count; link += 2)
        {
            var (one, other) = (ground.Links[link], ground.Links[link + 1]);
            _parts[PartOf(other)] = PartOf(one);
            foreach (var edge in SharedEdges(one, other)) _inner.Add(edge);
        }

        for (var triangle = 0; triangle < _parts.Length; triangle++) _parts[triangle] = PartOf(triangle);
        _sizes = new float[_parts.Length];
        for (var triangle = 0; triangle < _parts.Length; triangle++)
        {
            var (a, b, c) = (Corner(triangle, 0), Corner(triangle, 1), Corner(triangle, 2));
            _sizes[_parts[triangle]] += Math.Abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
        }
    }

    /// <summary>The spots in an order that is the same each time.</summary>
    public IReadOnlyList<CrossingSpot> Find()
    {
        var built = Enumerable.Range(0, _parts.Length)
            .Where(triangle => Enumerable.Range(0, 3).Any(corner => _isBuilt(Corner(triangle, corner)))).ToList();
        foreach (var triangle in built) AddToTiles(triangle);
        // Each thread takes whole parts, so no two add to the same pair.
        var shares = new List<List<CrossingSpot>>[Threads];
        Parallel.For(0, Threads, thread =>
        {
            var search = new Search(this);
            foreach (var triangle in built.Where(triangle => _parts[triangle] % Threads == thread)) search.From(triangle);
            shares[thread] = search.Groups.ToList();
        });
        return shares.SelectMany(groups => groups)
            .SelectMany((spots, group) => spots.Select(spot => spot with { Group = group })).ToList();
    }

    /// <summary>
    /// The ground at a spot that is not too high, and of the lower one only the first that a fall meets.
    /// </summary>
    private void Landings(Vector3 spot, float height, List<(int Triangle, float Y)> landings)
    {
        landings.Clear();
        if (!_tiles.TryGetValue((Whole(spot.x, Square), Whole(spot.z, Square)), out var triangles)) return;
        var (below, floor) = (-1, height - DeepestDrop);
        foreach (var triangle in triangles)
        {
            if (!Covers(triangle, spot, out var y) || y > height + _body.HighestLedge) continue;
            if (y > height) landings.Add((triangle, y));
            else if (y > floor) (below, floor) = (triangle, y);
        }

        if (below >= 0) landings.Add((below, floor));
    }

    private bool IsLarge(int part) => _sizes[part] >= Large;

    /// <summary>What one thread finds.</summary>
    private sealed class Search
    {
        private readonly CrossingFinder _of;
        private readonly Dictionary<(int From, int To), Kept> _small = new();
        private readonly Dictionary<(int From, int To, (int X, int Y, int Z) Square), Kept> _large = new();
        private readonly List<(int Triangle, float Y)> _landings = new();

        public Search(CrossingFinder of) => _of = of;

        public IEnumerable<List<CrossingSpot>> Groups =>
            _small.OrderBy(entry => entry.Key).Select(entry => entry.Value)
                .Concat(_large.OrderBy(entry => entry.Key).Select(entry => entry.Value))
                .Select(kept => kept.Spots.ToList());

        public void From(int triangle)
        {
            for (var side = 0; side < 3; side++) FromEdge(triangle, side);
        }

        private void FromEdge(int triangle, int side)
        {
            var (a, b) = (_of.Corner(triangle, side), _of.Corner(triangle, (side + 1) % 3));
            if (_of._inner.Contains(Edge(_of.Vertex(triangle, side), _of.Vertex(triangle, (side + 1) % 3)))) return;
            var along = new Vector3(b.x - a.x, 0, b.z - a.z);
            var length = along.magnitude;
            if (length < 0.01f) return;
            var outwards = new Vector3(along.z, 0, -along.x) / length;
            var opposite = _of.Corner(triangle, (side + 2) % 3) - a;
            if (opposite.x * outwards.x + opposite.z * outwards.z > 0) outwards = -outwards;
            var starts = Math.Max(1, (int)Math.Ceiling(length / Spacing));
            for (var start = 0; start < starts; start++)
            {
                var at = Vector3.Lerp(a, b, (start + 0.5f) / starts);
                // Triangles of two tiles touch without a shared corner.
                if (_of.On(_of._parts[triangle], at + outwards * 0.05f, at.y) != null) continue;
                foreach (var turn in Turns) FromStart(triangle, at, Turned(outwards, turn));
            }
        }

        private void FromStart(int triangle, Vector3 edge, Vector3 direction)
        {
            var part = _of._parts[triangle];
            var (fromTriangle, from) = _of.Inwards(triangle, edge, direction);
            IReadOnlyList<Vector3>? runUp = null;
            var seen = new Dictionary<int, int>();
            foreach (var distance in Distances)
            {
                var spot = edge + direction * distance;
                _of.Landings(spot, from.y, _landings);
                foreach (var (target, y) in _landings)
                {
                    var to = new Vector3(spot.x, y, spot.z);
                    var other = _of._parts[target];
                    if (other == part) continue;
                    // The closest target can lie behind a post, so the next ones count too.
                    if (seen.TryGetValue(other, out var before) && before >= 3) continue;
                    var rise = to.y - from.y;
                    var moves = CrossingPaths.Moves(distance, rise, _of._body);
                    if (moves == CrossingMoves.None) continue;
                    if (moves == CrossingMoves.Sprint && (runUp ??= _of.RunUp(part, from, direction)).Count == 0) continue;
                    seen[other] = before + 1;
                    var square = (Whole(from.x, Square), Whole(from.y, Square), Whole(from.z, Square));
                    var kept = _of.IsLarge(part) && _of.IsLarge(other)
                        ? KeptOf(_large, (part, other, square), SpotsPerSquare)
                        : KeptOf(_small, (part, other), SpotsOfSmallPart);
                    var effort = distance + 2 * Math.Max(rise, 0) + Math.Max(-rise - 3, 0) / 2;
                    if (!kept.Wants(square, effort)) continue;
                    kept.Add(square, effort, new CrossingSpot(
                        _of._ground.Map, fromTriangle, part, from, target, other, to, distance,
                        moves == CrossingMoves.Sprint ? runUp! : Array.Empty<Vector3>(),
                        Enough: _of.IsLarge(part) && _of.IsLarge(other) ? 1 : EnoughOfSmallPart));
                }
            }
        }

        private static Kept KeptOf<TKey>(Dictionary<TKey, Kept> found, TKey key, int most)
            where TKey : notnull
        {
            if (!found.TryGetValue(key, out var kept)) found.Add(key, kept = new Kept(most));
            return kept;
        }
    }

    /// <summary>The easiest spots, spread over the squares.</summary>
    private sealed class Kept
    {
        private readonly int _most;
        private readonly List<((int X, int Y, int Z) Square, float Effort, CrossingSpot Spot)> _spots = new();

        public Kept(int most) => _most = most;

        public IEnumerable<CrossingSpot> Spots => _spots.OrderBy(kept => kept.Effort).Select(kept => kept.Spot);

        /// <summary>Whether the spot would stay, to save the work of making it.</summary>
        public bool Wants((int X, int Y, int Z) square, float effort) =>
            _spots.Count < _most || Surplus(square, effort) >= 0;

        public void Add((int X, int Y, int Z) square, float effort, CrossingSpot spot)
        {
            if (_spots.Count == _most) _spots.RemoveAt(Surplus(square, effort));
            _spots.Add((square, effort, spot));
        }

        /// <summary>The hardest spot of the fullest square once this one is in, or -1 when it is this one.</summary>
        private int Surplus((int X, int Y, int Z) square, float effort)
        {
            var (surplus, fullest, hardest) = (-1, 1, effort);
            foreach (var kept in _spots)
            {
                if (kept.Square == square) fullest++;
            }

            for (var index = 0; index < _spots.Count; index++)
            {
                var count = _spots[index].Square == square ? 1 : 0;
                foreach (var kept in _spots)
                {
                    if (kept.Square == _spots[index].Square) count++;
                }

                if (count < fullest || (count == fullest && _spots[index].Effort <= hardest)) continue;
                (surplus, fullest, hardest) = (index, count, _spots[index].Effort);
            }

            return surplus;
        }
    }

    private (int Triangle, Vector3 At) Inwards(int triangle, Vector3 edge, Vector3 direction)
    {
        var behind = On(PartOf(triangle), edge - direction * Inset, edge.y);
        return behind ?? (triangle, edge);
    }

    private IReadOnlyList<Vector3> RunUp(int part, Vector3 from, Vector3 direction)
    {
        var points = new List<Vector3>();
        var last = from;
        for (var back = Spacing; back <= RunUpLength; back += Spacing)
        {
            if (On(part, from - direction * back, last.y) is not { } behind) return Array.Empty<Vector3>();
            points.Insert(0, last = behind.At);
        }

        return points;
    }

    /// <summary>The ground of a part at a spot, at about this height.</summary>
    private (int Triangle, Vector3 At)? On(int part, Vector3 spot, float height)
    {
        if (!_tiles.TryGetValue((Whole(spot.x, Square), Whole(spot.z, Square)), out var triangles)) return null;
        foreach (var triangle in triangles)
        {
            if (_parts[triangle] == part && Covers(triangle, spot, out var y) && Math.Abs(y - height) < 0.5f)
                return (triangle, new Vector3(spot.x, y, spot.z));
        }

        return null;
    }

    /// <summary>Whether a triangle lies over or under a point, and its height there.</summary>
    private bool Covers(int triangle, Vector3 point, out float y)
    {
        ref readonly var a = ref _corners[3 * triangle];
        ref readonly var b = ref _corners[3 * triangle + 1];
        ref readonly var c = ref _corners[3 * triangle + 2];
        y = 0;
        var whole = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
        if (whole == 0) return false;
        var u = ((point.x - a.x) * (c.z - a.z) - (c.x - a.x) * (point.z - a.z)) / whole;
        if (u < 0 || u > 1) return false;
        var v = ((b.x - a.x) * (point.z - a.z) - (point.x - a.x) * (b.z - a.z)) / whole;
        if (v < 0 || u + v > 1) return false;
        y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
        return true;
    }

    private void AddToTiles(int triangle)
    {
        var (a, b, c) = (Corner(triangle, 0), Corner(triangle, 1), Corner(triangle, 2));
        for (var x = Whole(Min(a.x, b.x, c.x), Square); x <= Whole(-Min(-a.x, -b.x, -c.x), Square); x++)
        {
            for (var z = Whole(Min(a.z, b.z, c.z), Square); z <= Whole(-Min(-a.z, -b.z, -c.z), Square); z++)
            {
                if (!_tiles.TryGetValue((x, z), out var triangles)) _tiles.Add((x, z), triangles = new List<int>());
                triangles.Add(triangle);
            }
        }
    }

    private static float Min(float a, float b, float c) => Math.Min(a, Math.Min(b, c));

    private int PartOf(int triangle)
    {
        while (_parts[triangle] != triangle) triangle = _parts[triangle] = _parts[_parts[triangle]];
        return triangle;
    }

    private IEnumerable<long> SharedEdges(int one, int other)
    {
        for (var side = 0; side < 3; side++)
        {
            var edge = Edge(Vertex(one, side), Vertex(one, (side + 1) % 3));
            for (var otherSide = 0; otherSide < 3; otherSide++)
            {
                if (edge == Edge(Vertex(other, otherSide), Vertex(other, (otherSide + 1) % 3))) yield return edge;
            }
        }
    }

    private static long Edge(int a, int b) => ((long)Math.Min(a, b) << 32) | (uint)Math.Max(a, b);

    private int Vertex(int triangle, int corner) => _ground.Triangles[3 * triangle + corner];

    private Vector3 Corner(int triangle, int corner) => _corners[3 * triangle + corner];

    private static Vector3 Turned(Vector3 direction, float degrees)
    {
        var angle = degrees * Math.PI / 180;
        var (sin, cos) = ((float)Math.Sin(angle), (float)Math.Cos(angle));
        return new Vector3(direction.x * cos - direction.z * sin, 0, direction.x * sin + direction.z * cos);
    }

    private static int Whole(float value, float size) => (int)Math.Floor(value / size);
}

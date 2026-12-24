using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>What one cell has at a spot. A spot without a finding has nothing solid of that cell.</summary>
/// <param name="Spot">Its number in <see cref="CrossingPlan.Spots"/>.</param>
/// <param name="Paths">One <see cref="CrossingState"/> letter for each path of the spot. Empty when the cell had enough clear spots of the group before this one.</param>
/// <param name="By">What stops the first path or puts it in doubt.</param>
/// <param name="From">The ground under the start.</param>
public sealed record CrossingFinding(int Spot, string Paths, string? By, CrossingGround From, CrossingGround To);

/// <summary>A cell sees only its own ground, and the highest of all cells is the one that carries.</summary>
/// <param name="Height">Null when the cell has none there.</param>
public sealed record CrossingGround(float? Height, bool TooSteep)
{
    public static readonly CrossingGround None = new(null, false);

    public static CrossingGround Highest(CrossingGround one, CrossingGround other) =>
        other.Height is { } height && !(one.Height >= height) ? other : one;
}

/// <summary>The letters of <see cref="CrossingFinding.Paths"/>.</summary>
public static class CrossingState
{
    public const char Free = 'f';
    public const char Stopped = 's';
    public const char InDoubt = 'd';
}

/// <summary>Moves the player's capsule along the paths of a plan, against the solid things of one cell.</summary>
/// <remarks>
/// Something of another cell can stand in the same way. A path is clear only when no cell stops it, so each
/// cell can be tested alone, and no two have to be loaded together. It runs after all other readers, because
/// it puts trees into the scene.
/// </remarks>
public sealed class CrossingTest
{
    /// <summary>The mesh lies this close to the real ground.</summary>
    private const float MeshError = 0.35f;

    private readonly CrossingPlan _plan;
    private readonly PlayerBody _body;
    private readonly RaycastHit[] _hits = new RaycastHit[64];
    private readonly Collider[] _near = new Collider[256];

    public CrossingTest(CrossingPlan plan)
    {
        _plan = plan;
        _body = plan.World.Player;
    }

    public IEnumerable<CrossingFinding> Test(CellScene cell)
    {
        TreeSolids.Add(cell, _plan.World, _plan.Built);
        Physics.SyncTransforms();
        var waters = Waters(cell).ToList();
        var switched = Switched(cell).ToList();
        var clear = new Dictionary<int, int>();
        foreach (var number in Near(cell, waters, switched))
        {
            var spot = _plan.Spots[number];
            var paths = CrossingPaths.Of(spot, _body);
            var around = Around(paths);
            var isSolid = HasSolid(cell, around);
            var wet = waters.Where(water => water.Around.Intersects(around)).ToList();
            var hidden = switched.Where(found => found.Around.Intersects(around)).ToList();
            if (!isSolid && wet.Count == 0 && hidden.Count == 0) continue;
            if (clear.TryGetValue(spot.Group, out var known) && known >= spot.Enough)
            {
                yield return new CrossingFinding(number, "", null, CrossingGround.None, CrossingGround.None);
                continue;
            }

            var states = new char[paths.Count];
            string? by = null;
            for (var index = 0; index < paths.Count; index++)
            {
                var stop = isSolid ? Stop(cell, paths[index].Feet) : null;
                var doubt = stop == null ? Doubt(paths[index].Feet, wet, hidden) : null;
                states[index] = stop != null ? CrossingState.Stopped : doubt != null ? CrossingState.InDoubt : CrossingState.Free;
                if (index == 0) by = stop ?? doubt;
            }

            var (from, to) = (Under(cell, spot.From), Under(cell, spot.To));
            if (states.Contains(CrossingState.Free) && from is { Height: not null, TooSteep: false } && to is { Height: not null, TooSteep: false })
                clear[spot.Group] = known + 1;
            yield return new CrossingFinding(number, new string(states), by, from, to);
        }
    }

    /// <summary>The spots in the squares that something of the cell touches, in order.</summary>
    private IEnumerable<int> Near(CellScene cell, IEnumerable<Water> waters, IEnumerable<Hidden> switched)
    {
        var bounds = cell.Engine<Collider>()
            .Where(collider => collider.enabled && !collider.isTrigger && collider.gameObject.activeInHierarchy && IsInTheWay(collider))
            .Select(collider => collider.bounds)
            .Concat(waters.Select(water => water.Around)).Concat(switched.Select(hidden => hidden.Around));
        var squares = new HashSet<(int X, int Z)>();
        foreach (var bound in bounds)
        {
            // The middle of a way lies at most this far from its ends.
            const float reach = CrossingFinder.Farthest;
            for (var x = CrossingPlan.Whole(bound.min.x - reach); x <= CrossingPlan.Whole(bound.max.x + reach); x++)
            {
                for (var z = CrossingPlan.Whole(bound.min.z - reach); z <= CrossingPlan.Whole(bound.max.z + reach); z++)
                    squares.Add((x, z));
            }
        }

        return squares.SelectMany(square => _plan.In(cell.MapRef.Id, square.X, square.Z)).OrderBy(number => number);
    }

    private Bounds Around(IReadOnlyList<CrossingPath> paths)
    {
        var bounds = new Bounds(paths[0].Feet[0], Vector3.zero);
        foreach (var path in paths)
        {
            foreach (var feet in path.Feet) bounds.Encapsulate(feet);
        }

        bounds.Encapsulate(bounds.max + new Vector3(_body.Radius, _body.Height, _body.Radius));
        bounds.Encapsulate(bounds.min - new Vector3(_body.Radius, MeshError, _body.Radius));
        return bounds;
    }

    private bool HasSolid(CellScene cell, Bounds around)
    {
        var count = Physics.OverlapBoxNonAlloc(
            around.center, around.extents, _near, Quaternion.identity, _body.Layers, QueryTriggerInteraction.Ignore);
        if (count == _near.Length) return true;
        for (var index = 0; index < count; index++)
        {
            if (_near[index].gameObject.scene == cell.Scene) return true;
        }

        return false;
    }

    /// <summary>What stops the body on a path, or null.</summary>
    /// <remarks>
    /// The engine sees a mesh only from outside. The navigation mesh also has ground inside of cliffs, and from
    /// there a body would pass through the rock. The way back meets that rock from outside.
    /// </remarks>
    private string? Stop(CellScene cell, IReadOnlyList<Vector3> feet) =>
        StopOneWay(cell, feet) ?? StopOneWay(cell, feet.Reverse().ToList());

    private string? StopOneWay(CellScene cell, IReadOnlyList<Vector3> feet)
    {
        for (var point = 1; point < feet.Count; point++)
        {
            var way = feet[point] - feet[point - 1];
            // The controller climbs what is lower than a step, so the lowest part of the body doesn't count.
            var low = feet[point - 1] + Vector3.up * (_body.StepOffset + _body.Radius);
            var high = feet[point - 1] + Vector3.up * (_body.Height - _body.Radius);
            var count = Physics.CapsuleCastNonAlloc(
                low, high, _body.Radius, way.normalized, _hits, way.magnitude, _body.Layers, QueryTriggerInteraction.Ignore);
            if (count == _hits.Length) return "more things than the test can hold";
            var first = -1;
            for (var hit = 0; hit < count; hit++)
            {
                if (_hits[hit].collider.gameObject.scene == cell.Scene && (first < 0 || _hits[hit].distance < _hits[first].distance))
                    first = hit;
            }

            if (first >= 0) return Describe(_hits[first].collider);
        }

        return null;
    }

    private string? Doubt(IReadOnlyList<Vector3> feet, IReadOnlyList<Water> waters, IReadOnlyList<Hidden> hidden)
    {
        if (waters.Any(water => feet.Any(at => _body.SwimHeights.Any(height => water.Covers(at + Vector3.up * height)))))
            return "water that makes the player swim";
        var found = hidden.FirstOrDefault(solid => feet.Any(solid.Touches));
        return found == null ? null : $"can appear: {Describe(found.Collider)}";
    }

    /// <summary>The ground that carries the player at an end of the way.</summary>
    private CrossingGround Under(CellScene cell, Vector3 feet)
    {
        const float width = 0.1f;
        var count = Physics.SphereCastNonAlloc(
            feet + Vector3.up * (MeshError + width), width, Vector3.down, _hits, 2 * MeshError, _body.Layers,
            QueryTriggerInteraction.Ignore);
        var highest = -1;
        for (var hit = 0; hit < count; hit++)
        {
            // Without a distance the sphere began inside, and there the point says nothing.
            if (_hits[hit].distance <= 0 || _hits[hit].collider.gameObject.scene != cell.Scene) continue;
            if (highest < 0 || _hits[hit].point.y > _hits[highest].point.y) highest = hit;
        }

        return highest < 0
            ? CrossingGround.None
            : new CrossingGround(_hits[highest].point.y, Vector3.Angle(_hits[highest].normal, Vector3.up) > _body.SlopeLimit);
    }

    private bool IsInTheWay(Collider collider) => (_body.Layers & (1 << collider.gameObject.layer)) != 0;

    /// <summary>The name of the object and the closest component of the game around it.</summary>
    private static string Describe(Collider collider)
    {
        var component = collider.GetComponentsInParent<MonoBehaviour>(includeInactive: true).FirstOrDefault(found => found != null);
        return component == null ? collider.name : $"{collider.name}, {component.GetType().Name}";
    }

    private static IEnumerable<Water> Waters(CellScene cell) =>
        cell.All<WaterVolume>().SelectMany(water => water.GetComponentsInChildren<Collider>().Where(surface => surface.enabled)
            .Select(surface => new Water(surface, water.WaterHeight)));

    /// <summary>What a switch can bring in. The physics of the engine knows nothing of it while it is off.</summary>
    private IEnumerable<Hidden> Switched(CellScene cell) =>
        cell.SwitchedObjects.SelectMany(root => root.GetComponentsInChildren<Collider>(includeInactive: true)).Distinct()
            .Where(collider => !collider.isTrigger && IsInTheWay(collider)
                && !(collider.enabled && collider.gameObject.activeInHierarchy))
            .Select(collider => new Hidden(collider, Shapes.Around(cell, collider), _body));

    /// <summary>The water under a surface.</summary>
    private sealed record Water(Collider Surface, float Depth)
    {
        public Bounds Around
        {
            get
            {
                var bounds = Surface.bounds;
                bounds.Encapsulate(bounds.min + Vector3.down * Depth);
                return bounds;
            }
        }

        /// <summary>`WaterVolume.IsPointInWater` casts a ray from above as well.</summary>
        public bool Covers(Vector3 point)
        {
            var top = Surface.bounds.max.y + 0.1f;
            return top > point.y && Surface.Raycast(new Ray(new Vector3(point.x, top, point.z), Vector3.down), out _, top - point.y);
        }
    }

    /// <summary>The upright box around a solid thing that is off.</summary>
    private sealed record Hidden(Collider Collider, Bounds Around, PlayerBody Body)
    {
        public bool Touches(Vector3 feet)
        {
            var body = new Bounds(feet + Vector3.up * (Body.Height / 2), new Vector3(2 * Body.Radius, Body.Height, 2 * Body.Radius));
            return Around.Intersects(body);
        }
    }
}

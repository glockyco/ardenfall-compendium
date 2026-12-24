using System;
using System.Linq;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the solid walls that end the ground a player may walk on.</summary>
/// <remarks>
/// The game draws nothing there but a shimmer near the player, and the shader for it is what sets these walls
/// apart. Colliders that nothing draws don't, because most houses, fences and rocks have some. In the Demo each
/// wall stands on a second box of the same size that nothing draws.
/// </remarks>
public sealed class BarrierReader : ISceneReader
{
    private const string Shader = "Ardenfall/Temp/Demo Bounds";

    /// <summary>In metres. Far above every building, so a solid box of this height is a barrier too.</summary>
    private const double TooHighForABuilding = 100;

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var solid = cell.Engine<Collider>().Where(collider => collider.enabled && !collider.isTrigger).ToLookup(Shimmers);
        cell.Each(run, Kind.Barrier, rows.Barriers, solid[true], (collider, owner, placed) =>
        {
            var box = Shapes.Of(cell, collider);
            if (box is not { Kind: AreaShapeKind.Box, Width: { } width, Height: { } height, Depth: { } depth })
                throw new InvalidOperationException("No reader for a barrier that is not a box.");
            return new Barrier
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = box.Position,
                PresentAtStart = placed.PresentAtStart,
                Width = width,
                Height = height,
                Depth = depth,
            };
        });

        foreach (var box in solid[false].OfType<BoxCollider>())
        {
            var shape = Shapes.Of(cell, box);
            if (rows.Barriers.Any(barrier => Same(barrier, shape))) continue;
            var high = Math.Abs(shape.Width!.Y) + Math.Abs(shape.Height!.Y) + Math.Abs(shape.Depth!.Y);
            if (high > TooHighForABuilding)
                run.Report(
                    ProblemKind.UnreadComponent, cell.CellRef, nameof(BoxCollider), $"A solid box {high:0} metres high is no barrier.");
        }
    }

    /// <summary>To a tenth of a metre.</summary>
    private static bool Same(Barrier barrier, AreaShape box)
    {
        return Close(barrier.Position.X, box.Position.X) && Close(barrier.Position.Y, box.Position.Y)
            && Close(barrier.Position.Z, box.Position.Z)
            && Edges(barrier.Width, box.Width!) && Edges(barrier.Height, box.Height!) && Edges(barrier.Depth, box.Depth!);

        static bool Edges(Edge3 one, Edge3 other) => Close(one.X, other.X) && Close(one.Y, other.Y) && Close(one.Z, other.Z);
        static bool Close(double one, double other) => Math.Abs(one - other) < 0.1;
    }

    private static bool Shimmers(Collider collider) =>
        collider.GetComponent<Renderer>() is { } renderer && renderer != null
        && renderer.sharedMaterials.Any(material => material != null && material.shader.name == Shader);
}

/// <summary>The shape of a collider in the world.</summary>
/// <remarks>`Collider.bounds` is empty while its object is switched off, so the sizes come from the collider itself.</remarks>
public static class Shapes
{
    public static AreaShape Of(CellScene cell, Collider collider)
    {
        var at = collider.transform;
        switch (collider)
        {
            case BoxCollider box:
                return Box(cell, at, box.center, box.size, AreaShapeKind.Box);
            case MeshCollider { sharedMesh: var mesh } when mesh != null:
                return Box(cell, at, mesh.bounds.center, mesh.bounds.size, AreaShapeKind.Mesh);
            case SphereCollider sphere:
                return Sphere(GameWorld.Position(cell.Map, at.TransformPoint(sphere.center)), sphere.radius * Largest(at.lossyScale));
            case CapsuleCollider capsule:
                var scale = at.lossyScale;
                var axis = Axis(capsule.direction);
                var sides = new Vector3(axis.x > 0 ? 0 : scale.x, axis.y > 0 ? 0 : scale.y, axis.z > 0 ? 0 : scale.z);
                var radius = capsule.radius * Largest(sides);
                // The engine draws a capsule that is flatter than wide as a sphere.
                var length = Mathf.Max(0, capsule.height * Mathf.Abs(Vector3.Dot(axis, scale)) - 2 * radius);
                return new AreaShape
                {
                    Kind = AreaShapeKind.Capsule,
                    Position = GameWorld.Position(cell.Map, at.TransformPoint(capsule.center)),
                    Radius = radius,
                    Width = null,
                    Height = Edge(at.rotation * axis * length),
                    Depth = null,
                    AnyHeight = false,
                };
            default:
                throw new InvalidOperationException($"No reader for the shape of a {collider.GetType().Name}.");
        }
    }

    /// <summary>The upright box around a collider, which the engine doesn't give while the collider is off.</summary>
    public static Bounds Around(CellScene cell, Collider collider)
    {
        var shape = Of(cell, collider);
        var size = new[] { shape.Width, shape.Height, shape.Depth }.OfType<Edge3>().Aggregate(
            Vector3.one * (float)(2 * shape.Radius ?? 0),
            (sum, edge) => sum + new Vector3(Mathf.Abs((float)edge.X), Mathf.Abs((float)edge.Y), Mathf.Abs((float)edge.Z)));
        return new Bounds(new Vector3((float)shape.Position.X, (float)shape.Position.Y, (float)shape.Position.Z), size);
    }

    public static AreaShape Box(CellScene cell, Transform at, Vector3 center, Vector3 size, AreaShapeKind kind) => new()
    {
        Kind = kind,
        Position = GameWorld.Position(cell.Map, at.TransformPoint(center)),
        Radius = null,
        Width = Edge(at.TransformVector(Vector3.right * size.x)),
        Height = Edge(at.TransformVector(Vector3.up * size.y)),
        Depth = Edge(at.TransformVector(Vector3.forward * size.z)),
        AnyHeight = false,
    };

    /// <summary>A box that no object holds, by its full size.</summary>
    public static AreaShape Box(Position center, Quaternion rotation, Vector3 size) => new()
    {
        Kind = AreaShapeKind.Box,
        Position = center,
        Radius = null,
        Width = Edge(rotation * (Vector3.right * size.x)),
        Height = Edge(rotation * (Vector3.up * size.y)),
        Depth = Edge(rotation * (Vector3.forward * size.z)),
        AnyHeight = false,
    };

    public static AreaShape Sphere(Position center, double radius, bool anyHeight = false) => new()
    {
        Kind = AreaShapeKind.Sphere,
        Position = center,
        Radius = radius,
        Width = null,
        Height = null,
        Depth = null,
        AnyHeight = anyHeight,
    };

    public static Edge3 Edge(Vector3 edge) => new() { X = edge.x, Y = edge.y, Z = edge.z };

    private static Vector3 Axis(int direction) => direction switch { 0 => Vector3.right, 1 => Vector3.up, _ => Vector3.forward };

    private static float Largest(Vector3 scale) =>
        Mathf.Max(Mathf.Abs(scale.x), Mathf.Abs(scale.y), Mathf.Abs(scale.z));
}

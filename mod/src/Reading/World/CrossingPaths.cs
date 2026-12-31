using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>One way of moving over a crossing, as the points that the feet pass.</summary>
public sealed record CrossingPath(CrossingMove Move, IReadOnlyList<Vector3> Feet);

/// <summary>The moves whose speed and height are enough for a distance and a rise.</summary>
[Flags]
public enum CrossingMoves
{
    None = 0,
    Step = 1,
    WalkOff = 2,
    Jump = 4,

    /// <summary>Straight up, and across at the top.</summary>
    HighJump = 8,

    Sprint = 16,
}

/// <summary>The ways that a new character's speed and jump allow at a spot.</summary>
/// <remarks>
/// The player steers in the air as fast as on the ground, so a jump can go up first and across later. The
/// limits lie a little below those measured in 0.0.10.91, whose jump and speed are those of 0.8.3.22: 1.9 up, 2.8 across from a stand and 5.2 out
/// of a sprint.
/// </remarks>
public static class CrossingPaths
{
    /// <summary>
    /// The mesh ends about this far before the solid edge on each side. The body stands until its middle and
    /// its radius are past that edge.
    /// </summary>
    private const float MeshMargin = 0.23f;

    /// <summary>The time between two points of a path.</summary>
    private const float Tick = 0.08f;

    /// <summary>`Sprint` stands only where a jump from a stand is too short.</summary>
    public static CrossingMoves Moves(float distance, float rise, PlayerBody body)
    {
        // Nobody hangs in the air before the middle of the body is over the edge, or after its rim is over the other.
        var gap = Math.Max(0, distance - 2 * MeshMargin);
        var air = Math.Max(0, gap - body.Radius);
        var moves = CrossingMoves.None;
        if (Math.Abs(rise) <= body.StepOffset)
        {
            if (air <= body.RunSpeed * Falling(body.StepOffset, body)) moves |= CrossingMoves.Step;
        }
        else if (rise < 0 && distance - MeshMargin <= body.RunSpeed * Falling(-rise, body)) moves |= CrossingMoves.WalkOff;

        if (rise > body.HighestLedge) return moves;
        // The controller climbs onto an edge that the feet miss by less than a step.
        var up = Falling(body.JumpHeight, body);
        var down = Falling(body.HighestLedge - rise, body);
        if (air <= body.RunSpeed * (up + down)) moves |= CrossingMoves.Jump;
        // A sprint takes off a little before the edge.
        else if (gap <= body.SprintSpeed * (up + down)) moves |= CrossingMoves.Sprint;
        if (air <= body.RunSpeed * down) moves |= CrossingMoves.HighJump;
        return moves;
    }

    /// <summary>What each kind of path is to a player, the easiest first.</summary>
    private static readonly (CrossingMoves Kind, CrossingMove Move)[] Order =
    {
        (CrossingMoves.Step, CrossingMove.Walk),
        (CrossingMoves.WalkOff, CrossingMove.Walk),
        (CrossingMoves.Jump, CrossingMove.Jump),
        (CrossingMoves.HighJump, CrossingMove.Jump),
        (CrossingMoves.Sprint, CrossingMove.SprintJump),
    };

    /// <summary>The easiest first.</summary>
    public static IReadOnlyList<CrossingPath> Of(CrossingSpot spot, PlayerBody body)
    {
        var moves = Moves(spot.Distance, spot.Rise, body);
        var paths = new List<CrossingPath>();
        foreach (var (kind, move) in Order)
        {
            if (IsOpen(spot, moves, kind)) paths.Add(new CrossingPath(move, Feet(spot, kind, body)));
        }

        return paths;
    }

    /// <summary>
    /// The move of one path of `Of` by its number. An export asks for each of the millions of spots, so this builds
    /// no path.
    /// </summary>
    public static CrossingMove MoveOf(CrossingSpot spot, PlayerBody body, int number)
    {
        var moves = Moves(spot.Distance, spot.Rise, body);
        foreach (var (kind, move) in Order)
        {
            if (IsOpen(spot, moves, kind) && number-- == 0) return move;
        }

        throw new ArgumentOutOfRangeException(nameof(number), "The spot has fewer paths.");
    }

    private static bool IsOpen(CrossingSpot spot, CrossingMoves moves, CrossingMoves kind) =>
        (moves & kind) != 0 && (kind != CrossingMoves.Sprint || spot.RunUp.Count > 0);

    private static IReadOnlyList<Vector3> Feet(CrossingSpot spot, CrossingMoves kind, PlayerBody body) => kind switch
    {
        CrossingMoves.Step => new[] { spot.From, spot.To },
        CrossingMoves.WalkOff => WalkOff(spot, body),
        CrossingMoves.Jump => Arc(spot, body),
        CrossingMoves.HighJump => new[] { spot.From }
            .Concat(Fall(spot.From + Vector3.up * body.JumpHeight, spot.To, Down(spot.Rise, body))).ToList(),
        CrossingMoves.Sprint => spot.RunUp.Concat(Arc(spot, body)).ToList(),
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };

    /// <summary>Over the edge without a jump, with the feet on the ground until the body is past it.</summary>
    private static IReadOnlyList<Vector3> WalkOff(CrossingSpot spot, PlayerBody body)
    {
        var way = Flat(spot.To - spot.From);
        var length = way.magnitude;
        var onGround = Math.Min(length, length - spot.Distance + MeshMargin + body.Radius);
        var edge = spot.From + way * (onGround / length);
        return new[] { spot.From }.Concat(Fall(edge, spot.To, Falling(-spot.Rise, body))).ToList();
    }

    private static IReadOnlyList<Vector3> Arc(CrossingSpot spot, PlayerBody body)
    {
        var up = Falling(body.JumpHeight, body);
        var way = Flat(spot.To - spot.From);
        var points = new List<Vector3>();
        var time = up + Down(spot.Rise, body);
        var ticks = Math.Max(2, (int)Math.Ceiling(time / Tick));
        for (var tick = 0; tick < ticks; tick++)
        {
            var at = time * tick / ticks;
            var height = body.JumpHeight - body.Gravity * (at - up) * (at - up) / 2;
            points.Add(spot.From + way * (at / time) + Vector3.up * height);
        }

        points.Add(spot.To);
        return points;
    }

    /// <summary>From rest at one point to another, across at an even speed.</summary>
    private static IEnumerable<Vector3> Fall(Vector3 from, Vector3 to, float time)
    {
        var way = Flat(to - from);
        yield return from;
        var ticks = Math.Max(1, (int)Math.Ceiling(time / Tick));
        for (var tick = 1; tick < ticks; tick++)
        {
            var share = (float)tick / ticks;
            yield return from + way * share + Vector3.up * ((to.y - from.y) * share * share);
        }

        yield return to;
    }

    /// <summary>The time from the top of a jump to the end.</summary>
    private static float Down(float rise, PlayerBody body) => Falling(Math.Max(0, body.JumpHeight - rise), body);

    private static float Falling(float height, PlayerBody body) => (float)Math.Sqrt(2 * height / body.Gravity);

    private static Vector3 Flat(Vector3 way) => new(way.x, 0, way.z);
}

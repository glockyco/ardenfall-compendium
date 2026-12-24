using System;
using System.Collections.Generic;
using UnityEngine;

namespace ArdenfallCompendium.Photos;

/// <summary>Where a camera looks and what of a subject it sees. Nothing here asks the engine.</summary>
public static class PhotoView
{
    /// <summary>The points of a box by which a picture is judged: its middle, and a little inside of each side.</summary>
    public static IReadOnlyList<Vector3> PointsOf(Vector3 middle, Vector3 extents)
    {
        const float inside = 0.7f;
        return new[]
        {
            middle,
            middle + new Vector3(0, extents.y * inside, 0),
            middle - new Vector3(0, extents.y * inside, 0),
            middle + new Vector3(extents.x * inside, 0, 0),
            middle - new Vector3(extents.x * inside, 0, 0),
            middle + new Vector3(0, 0, extents.z * inside),
            middle - new Vector3(0, 0, extents.z * inside),
        };
    }

    /// <summary>The camera of an angle, clockwise from where the subject faces.</summary>
    /// <param name="facing">In degrees, clockwise from north.</param>
    public static Vector3 Around(Vector3 middle, float facing, PhotoAngle at)
    {
        var turn = (facing + at.Angle) * Math.PI / 180;
        return middle + new Vector3((float)Math.Sin(turn) * at.Distance, at.Height, (float)Math.Cos(turn) * at.Distance);
    }

    /// <summary>The mean difference of two pictures of one size, from 0 to 1.</summary>
    public static float Change(byte[] before, byte[] after)
    {
        if (before.Length != after.Length || before.Length == 0) throw new ArgumentException("The pictures differ in size.");
        var sum = 0L;
        for (var index = 0; index < before.Length; index++) sum += Math.Abs(before[index] - after[index]);
        return sum / (255f * before.Length);
    }
}

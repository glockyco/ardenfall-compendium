using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;
using UnityEngine;

namespace ArdenfallCompendium.Photos;

/// <summary>Where a camera looks and what of a subject it sees. Nothing here asks the engine.</summary>
public static class PhotoView
{
    /// <summary>A background further away than this is as good as none.</summary>
    private const float Far = 20;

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
    public static Vector3 Around(Vector3 middle, float facing, float angle, float distance, float height)
    {
        var turn = Radians(facing + angle);
        return middle + new Vector3((float)Math.Sin(turn) * distance, height, (float)Math.Cos(turn) * distance);
    }

    /// <summary>The distance from which a box fills most of the picture, whichever side is the tighter one.</summary>
    /// <param name="fov">The vertical angle of view in degrees.</param>
    public static float Filling(Vector3 extents, float fov, float aspect, float share)
    {
        var half = Math.Tan(Radians(fov) / 2);
        var wide = Math.Max(extents.x, extents.z);
        // The near side of the box is what has to fit.
        return (float)(Math.Max(extents.y, wide / aspect) / half / share) + wide;
    }

    /// <summary>
    /// The closest camera of a square picture that shows all points with a small margin. The points are given in the
    /// camera's own directions, and so is the result.
    /// </summary>
    public static Vector3 Fit(IEnumerable<Vector3> points, float fov)
    {
        const float margin = 0.94f;
        var slope = (float)Math.Tan(Radians(fov) / 2) * margin;
        var (right, left, top, bottom) = (float.MinValue, float.MinValue, float.MinValue, float.MinValue);
        foreach (var point in points)
        {
            // Each point has to lie inside of the four planes that bound the picture.
            right = Math.Max(right, point.x - (slope * point.z));
            left = Math.Max(left, -point.x - (slope * point.z));
            top = Math.Max(top, point.y - (slope * point.z));
            bottom = Math.Max(bottom, -point.y - (slope * point.z));
        }

        return new Vector3((right - left) / 2, (top - bottom) / 2, -Math.Max(right + left, top + bottom) / (2 * slope));
    }

    /// <summary>The point to look at after the camera has turned to the right and tilted up.</summary>
    public static Vector3 Turned(Vector3 eye, Vector3 look, float turn, float tilt)
    {
        var way = look - eye;
        double level = Math.Sqrt((way.x * way.x) + (way.z * way.z));
        var length = Math.Sqrt((level * level) + (way.y * way.y));
        var yaw = Math.Atan2(way.x, way.z) + Radians(turn);
        var pitch = Math.Atan2(way.y, level) + Radians(tilt);
        return eye + new Vector3(
            (float)(length * Math.Cos(pitch) * Math.Sin(yaw)),
            (float)(length * Math.Sin(pitch)),
            (float)(length * Math.Cos(pitch) * Math.Cos(yaw)));
    }

    /// <summary>The share of the picture that a box between two corners takes. The picture goes from 0 to 1.</summary>
    public static float Share(float left, float bottom, float right, float top) =>
        Math.Max(0, Math.Min(1, Math.Max(left, right)) - Math.Max(0, Math.Min(left, right)))
        * Math.Max(0, Math.Min(1, Math.Max(bottom, top)) - Math.Max(0, Math.Min(bottom, top)));

    /// <summary>How empty the background is, from 0 for walls right behind the subject to 1 for a far view.</summary>
    /// <param name="hits">The distance to the first solid thing in each direction, or null for none.</param>
    public static float Open(IReadOnlyCollection<float?> hits, float subject) =>
        hits.Average(hit => hit is { } distance ? Math.Clamp((distance - subject) / Far, 0, 1) : 1);

    /// <summary>What a camera around a subject is worth. A hidden subject weighs more than any background.</summary>
    /// <param name="visible">The share of the subject that nothing hides.</param>
    /// <param name="front">The share of the picture that something in front of the subject takes.</param>
    /// <param name="light">From -1 for a light behind the subject to 1 for one behind the camera.</param>
    /// <param name="angle">In degrees from the subject's face.</param>
    public static float Worth(float visible, float front, float open, float light, float angle) =>
        (3 * visible) - (2 * front) + open + (0.4f * light) - (0.3f * Math.Abs(angle) / 90);

    /// <summary>The stops that make a character visible without washing out the rest of the picture.</summary>
    /// <param name="without">The small picture without the character.</param>
    /// <param name="with">The same one with the character, whose parts are those that differ.</param>
    public static float Brighten(byte[] without, byte[] with, int noise, float most)
    {
        // The skin and the trim count and not the black cloth, so the brighter parts of the character decide.
        const double upper = 0.8;
        const double enough = 110;
        const double bright = 115;
        if (without.Length != with.Length || with.Length == 0) throw new ArgumentException("The pictures differ in size.");
        var body = new List<double>();
        for (var at = 0; at < with.Length; at += 3)
        {
            var light = LightOf(with, at);
            if (Enumerable.Range(at, 3).Any(channel => Math.Abs(with[channel] - without[channel]) > noise)) body.Add(light);
        }

        if (body.Count == 0) return 0;
        body.Sort();
        var needed = Math.Min(Stops(body[(int)(upper * (body.Count - 1))], enough), Stops(MeanOf(with), bright));
        return (float)Math.Clamp(needed, 0, most);
    }

    /// <summary>The stops that bring a dark place to where its shapes can be seen, such as a cave.</summary>
    public static float Brighten(byte[] picture, float most)
    {
        const double enough = 55;
        return (float)Math.Clamp(Stops(MeanOf(picture), enough), 0, most);
    }

    private static double Stops(double from, double to) => 2.2 * Math.Log(to / Math.Max(1, from), 2);

    private static double LightOf(byte[] picture, int at) =>
        (0.2126 * picture[at]) + (0.7152 * picture[at + 1]) + (0.0722 * picture[at + 2]);

    private static double MeanOf(byte[] picture) =>
        Enumerable.Range(0, picture.Length / 3).Average(part => LightOf(picture, 3 * part));

    /// <summary>The parts of a small picture that changed by more than noise, or null when none did.</summary>
    /// <param name="channels">The bytes for each part.</param>
    public static Moving? Changed(byte[] before, byte[] after, int width, int channels, int noise)
    {
        if (before.Length != after.Length || before.Length == 0) throw new ArgumentException("The pictures differ in size.");
        var parts = before.Length / channels;
        var height = parts / width;
        var count = 0;
        double x = 0, y = 0;
        for (var part = 0; part < parts; part++)
        {
            var most = 0;
            for (var channel = 0; channel < channels; channel++)
                most = Math.Max(most, Math.Abs(before[(part * channels) + channel] - after[(part * channels) + channel]));
            if (most <= noise) continue;
            count++;
            x += (part % width) + 0.5;
            // The first row of a texture is the lowest one.
            y += height - (part / width) - 0.5;
        }

        return count == 0 ? null : new Moving(count, parts, (float)(x / count / width), (float)(y / count / height));
    }

    private static double Radians(double degrees) => degrees * Math.PI / 180;
}

/// <param name="Parts">How many parts of the picture changed.</param>
/// <param name="Of">How many there are.</param>
/// <param name="X">Their middle, from 0 at the left to 1.</param>
/// <param name="Y">From 0 at the top to 1.</param>
public sealed record Moving(
    [property: JsonProperty("parts")] int Parts,
    [property: JsonProperty("of")] int Of,
    [property: JsonProperty("x")] float X,
    [property: JsonProperty("y")] float Y);

using System;
using UnityEngine;

namespace ArdenfallCompendium.Photos;

/// <summary>Finds from the size of a model how it is seen best.</summary>
public static class ModelStance
{
    /// <summary>The view of a whole person or creature.</summary>
    public static string OfBody(Vector3 size) => size.y < 0.4f * Math.Max(size.x, size.z) ? "low" : "whole";

    /// <summary>Some bows lie with their length to the front, and others already stand.</summary>
    public static bool HasToBeStoodUp(Vector3 size, bool heldInHand) =>
        heldInHand && size.z > size.x && size.z > 2 * size.y;

    /// <summary>
    /// The name of a view in <see cref="ModelViews"/>, and whether the model shows its flat side to the side
    /// instead of the front.
    /// </summary>
    public static (string View, bool Sideways) Of(Vector3 size, bool heldInHand)
    {
        var (thin, wide) = (Math.Min(size.x, size.z), Math.Max(size.x, size.z));
        if (size.y < 0.25f * wide) return ("flat", false);
        var sideways = size.x < size.z;
        if (heldInHand && size.y >= wide) return ("hand", sideways);
        return thin < 0.35f * wide && size.y > wide ? ("upright", sideways) : ("lying", false);
    }
}

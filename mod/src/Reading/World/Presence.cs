using System;
using System.Collections.Generic;

namespace ArdenfallCompendium.Reading;

/// <summary>Whether a thing of a scene can ever be there for a player.</summary>
public static class Presence
{
    /// <summary>
    /// True when the object and every one above it is on, or can be switched on. One object that stays off keeps
    /// everything below it away, whatever a switch does to the rest.
    /// </summary>
    /// <param name="above">The object that holds this one. Null at the top.</param>
    /// <param name="switchedOn">The objects that some switch turns on. A collider that a switch enables is none of them.</param>
    public static bool CanBeThere<T>(T thing, Func<T, T?> above, Func<T, bool> isOn, ICollection<T> switchedOn)
        where T : class
    {
        for (var at = thing; at != null; at = above(at))
        {
            if (!isOn(at) && !switchedOn.Contains(at)) return false;
        }

        return true;
    }

    /// <summary>
    /// Whether a part holds every body of the thing above it. Nobody can touch such a thing while the part is off, so
    /// a switch that takes the part away takes the thing away too.
    /// </summary>
    /// <param name="bodies">What a player can touch of the thing, such as its colliders.</param>
    /// <param name="above">The object that holds this one. Null at the top.</param>
    public static bool HoldsAll<T>(T part, IEnumerable<T> bodies, Func<T, T?> above)
        where T : class
    {
        var any = false;
        foreach (var body in bodies)
        {
            any = true;
            var at = body;
            while (at != null && !at.Equals(part)) at = above(at);
            if (at == null) return false;
        }

        return any;
    }
}

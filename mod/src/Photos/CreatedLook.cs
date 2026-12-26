using System;
using System.Globalization;

namespace ArdenfallCompendium.Photos;

/// <summary>Someone whom a player could make in the character creation, such as `racepreset_gnome.female.2`.</summary>
/// <remarks>The number stands for one throw of the creation's dice, so that the same id always gives the same face.</remarks>
public sealed record CreatedLook(string Preset, bool Female, int Number)
{
    /// <summary>Null when the id doesn't name one.</summary>
    public static CreatedLook? Parse(string id)
    {
        var parts = id.Split('.');
        if (parts.Length != 3 || parts[0].Length == 0 || parts[1] is not ("female" or "male")) return null;
        return int.TryParse(parts[2], NumberStyles.None, CultureInfo.InvariantCulture, out var number)
            ? new CreatedLook(parts[0], parts[1] == "female", number)
            : null;
    }
}

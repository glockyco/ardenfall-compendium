using System;
using Ardenfall;
using HarmonyLib;

namespace ArdenfallCompendium.Photos;

/// <summary>Turns the game's haze down. It keeps its colour and its shape and gets thinner.</summary>
/// <remarks>
/// `AmbienceManager` mixes the haze of the weather, the region and the areas in each frame, and
/// `PostProcessVolumeQuality` hands the result to the effect that draws it. The patch stands between the two.
/// </remarks>
public static class Haze
{
    private static (float Density, float Most)? _game;

    /// <summary>The share that stays.</summary>
    public static float Share { get; set; } = 1;

    public static void Take() => new Harmony("ardenfall-compendium.photos-haze").Patch(
        AccessTools.Method(typeof(AmbienceManager), "UpdateFog") ?? throw new MissingMethodException("AmbienceManager.UpdateFog"),
        prefix: new HarmonyMethod(typeof(Haze), nameof(Restore)),
        postfix: new HarmonyMethod(typeof(Haze), nameof(Thin)));

    /// <summary>The game keeps the last values in a frame without haze, so they must not get thinner again.</summary>
    private static void Restore(AmbienceManager __instance)
    {
        if (_game is not var (density, most)) return;
        __instance.CurrentFogDensity = density;
        __instance.CurrentMaxFogDensity = most;
    }

    private static void Thin(AmbienceManager __instance)
    {
        _game = (__instance.CurrentFogDensity, __instance.CurrentMaxFogDensity);
        __instance.CurrentFogDensity *= Share;
        __instance.CurrentMaxFogDensity *= Share;
    }
}

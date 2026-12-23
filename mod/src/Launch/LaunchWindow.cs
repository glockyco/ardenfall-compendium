using System;
using System.Globalization;
using Ardenfall;
using HarmonyLib;
using UnityEngine;

namespace ArdenfallCompendium.Launch;

/// <summary>Keeps the window that Unity's launch arguments ask for.</summary>
/// <remarks>
/// At startup the game applies the player's saved resolution and fullscreen setting, which overrides
/// `-screen-fullscreen 0 -screen-width W -screen-height H`. An export would then cover the screen of whoever
/// works on this machine. The arguments are applied again after each change, and the saved settings stay as
/// they are.
/// </remarks>
public static class LaunchWindow
{
    private static int _width;
    private static int _height;

    public static void Keep()
    {
        var arguments = Environment.GetCommandLineArgs();
        if (Argument(arguments, "-screen-fullscreen") != 0) return;
        if (Argument(arguments, "-screen-width") is not { } width) return;
        if (Argument(arguments, "-screen-height") is not { } height) return;

        _width = width;
        _height = height;
        // The game would otherwise stop while its window is hidden or behind another one.
        Application.runInBackground = true;
        var update = AccessTools.Method(
                typeof(ArdenfallSettings),
                nameof(ArdenfallSettings.UpdateSettings),
                new[] { typeof(GameSettings), typeof(GraphicSettings), typeof(int) })
            ?? throw new MissingMethodException(nameof(ArdenfallSettings), nameof(ArdenfallSettings.UpdateSettings));
        new Harmony("ardenfall-compendium.launch-window").Patch(
            update, postfix: new HarmonyMethod(typeof(LaunchWindow), nameof(Apply)));
    }

    private static void Apply() => Screen.SetResolution(_width, _height, FullScreenMode.Windowed);

    private static int? Argument(string[] arguments, string name)
    {
        var index = Array.IndexOf(arguments, name);
        return index >= 0
            && index + 1 < arguments.Length
            && int.TryParse(arguments[index + 1], NumberStyles.None, CultureInfo.InvariantCulture, out var value)
                ? value
                : null;
    }
}

using System;
using System.IO;
using System.Linq;
using System.Reflection;
using Ardenfall;
using Ardenfall.Sky;
using Ardenfall.Utilities;
using HarmonyLib;
using UnityEngine;

namespace ArdenfallCompendium.Photos;

/// <summary>Keeps a game that takes pictures away from the player's saves, settings and achievements.</summary>
/// <remarks>
/// Unlike an export, taking pictures starts a new game, and a running game saves, unlocks and reports. The guard
/// has to stand before the game's first scene, so a launch argument with an empty folder for saves switches it
/// on: `-ardenfall-photos Z:\folder`. Without it, <see cref="PhotoSession"/> refuses to start.
/// </remarks>
public static class PhotoGuard
{
    public const string Argument = "-ardenfall-photos";

    private const string Id = "ardenfall-compendium.photos-guard";

    private static string _saves = "";

    public static bool Stands { get; private set; }

    public static void Raise()
    {
        var arguments = Environment.GetCommandLineArgs();
        var index = Array.IndexOf(arguments, Argument);
        if (index < 0) return;
        if (index + 1 >= arguments.Length || !Path.IsPathRooted(arguments[index + 1]))
            throw new ArgumentException($"{Argument} needs the absolute path of a folder for saves.");
        _saves = arguments[index + 1].TrimEnd('\\', '/') + "\\";
        Directory.CreateDirectory(_saves);

        var harmony = new Harmony(Id);
        void Replace(Type type, string method, Type[]? parameters, string with) => harmony.Patch(
            AccessTools.Method(type, method, parameters) ?? throw new MissingMethodException(type.Name, method),
            prefix: new HarmonyMethod(typeof(PhotoGuard), with) { priority = Priority.First });

        Replace(typeof(GlobalSaveManager), "GetSavePath", Type.EmptyTypes, nameof(SaveFolder));
        Replace(typeof(GlobalSaveManager), "GetSavePath", new[] { typeof(string) }, nameof(SaveFile));
        Replace(typeof(ArdenfallSettings), nameof(ArdenfallSettings.SaveGameSettings), null, nameof(Skip));
        Replace(typeof(ArdenfallSettings), nameof(ArdenfallSettings.SaveGraphicSettings), null, nameof(Skip));
        Replace(typeof(SteamCloudStore), "Save", null, nameof(Skip));
        foreach (var name in new[] { "AddStat", "SetStat", "TriggerAchievement", "WipeAchievements" })
            Replace(typeof(Achievements), name, null, nameof(Skip));
        foreach (var name in new[] { nameof(PlayerPrefs.SetInt), nameof(PlayerPrefs.SetFloat), nameof(PlayerPrefs.SetString) })
            Replace(typeof(PlayerPrefs), name, null, nameof(Skip));

        harmony.Patch(
            AccessTools.Method(typeof(WeatherManager), nameof(WeatherManager.RandomWeather))
                ?? throw new MissingMethodException(nameof(WeatherManager), nameof(WeatherManager.RandomWeather)),
            prefix: new HarmonyMethod(typeof(PhotoGuard), nameof(WeatherMayChange)));

        // Creatures of different kinds stand close to each other and would fight before their picture is taken.
        foreach (var name in new[] { nameof(CharacterStatsController.Damage), nameof(CharacterStatsController.DamagePoint) })
            Replace(typeof(CharacterStatsController), name, null, nameof(Skip));
        Replace(typeof(LocalNPCSpawner), "Update", null, nameof(GroundIsThere));

        // The start scene starts the analytics library, which then reports a session on its own.
        var library = Type.GetType("GameAnalyticsSDK.GameAnalytics, Assembly-CSharp-firstpass", throwOnError: true)!;
        Replace(library, "Initialize", null, nameof(Skip));
        var events = typeof(AnalyticsUtil).GetMethods(BindingFlags.Static | BindingFlags.Public | BindingFlags.DeclaredOnly)
            .Where(method => method.ReturnType == typeof(void) && !method.IsGenericMethod).ToList();
        if (events.Count == 0) throw new MissingMethodException(nameof(AnalyticsUtil));
        foreach (var method in events) harmony.Patch(method, prefix: new HarmonyMethod(typeof(PhotoGuard), nameof(Skip)));
        Stands = true;
    }

    private static bool Skip() => false;

    /// <summary>The game rolls a new weather when the camera enters some areas, even for a weather that was set.</summary>
    private static bool WeatherMayChange(WeatherManager __instance) => __instance.weatherBasedOnRegion;

    /// <summary>
    /// This spawner puts its creature into the world as soon as the camera is near. A player comes from further away,
    /// but the camera of a picture jumps there, and the creature falls through ground that is still loading.
    /// </summary>
    private static bool GroundIsThere() => WorldStreamer.instance != null && !WorldStreamer.instance.streamQueue.HasTasks();

    private static bool SaveFolder(ref string __result)
    {
        __result = _saves;
        return false;
    }

    private static bool SaveFile(string filename, ref string __result)
    {
        __result = _saves + filename + ".sav";
        return false;
    }
}

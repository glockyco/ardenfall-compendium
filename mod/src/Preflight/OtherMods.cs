using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using BepInEx;
using BepInEx.Bootstrap;

namespace ArdenfallCompendium.Preflight;

/// <summary>
/// Whether another mod runs in the game. It can change items, texts and rules, and the export would publish its
/// changes as the game's own.
/// </summary>
public static class OtherMods
{
    /// <summary>What an export needs itself. `controller/src/deploy.ts` puts them into the game.</summary>
    private static readonly HashSet<string> Ours = new(StringComparer.Ordinal)
    {
        Plugin.Guid, "hotrepl.bepinex", "hotrepl.unitycommands.bepinex",
    };

    /// <summary>Why the export can't start, or null when no other mod is active.</summary>
    public static string? Refusal() => Refusal(
        Chainloader.PluginInfos.Keys,
        Directory.EnumerateFiles(Paths.PatcherPluginPath, "*.dll", SearchOption.AllDirectories).Select(Path.GetFileName),
        // The mods that the game's own mod menu has switched on. The game loads them when the main menu opens.
        MonoBehaviourSingleton<ModManager>.Instance.Mods.Select(mod => mod.metadata.modId));

    /// <param name="plugins">The ids of the plugins that BepInEx has loaded.</param>
    /// <param name="patchers">The files that change the game's code before it starts.</param>
    /// <param name="own">The ids of the mods that the game's own mod menu has switched on.</param>
    public static string? Refusal(IEnumerable<string> plugins, IEnumerable<string> patchers, IEnumerable<string> own)
    {
        var found = Named("Remove from BepInEx/plugins", plugins.Where(id => !Ours.Contains(id)))
            .Concat(Named("Remove from BepInEx/patchers", patchers))
            .Concat(Named("Switch off in the game's mod menu", own)).ToList();
        return found.Count == 0
            ? null
            : $"Other mods are active, and the export would hold their changes. {string.Join(" ", found)} Then restart the game.";
    }

    private static IEnumerable<string> Named(string what, IEnumerable<string> mods)
    {
        var names = mods.OrderBy(name => name, StringComparer.Ordinal).ToList();
        if (names.Count > 0) yield return $"{what}: {string.Join(", ", names)}.";
    }
}

using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Preflight;

/// <summary>
/// The two states the mod works in. The export reads the authored game from the main menu, and pictures start
/// there. The operator commands need a loaded world. Both are checked again right before use.
/// </summary>
public static class Preflight
{
    public const string MenuScene = "MainMenu";

    public static Readiness Menu(Build build) => Check(
        ("build", () => RunningBuild.Refusal(build)),
        ("otherMods", OtherMods.Refusal),
        ("lookupTable", LookupTable),
        ("masterData", () =>
            ArdenfallMasterData.Instance == null ? "ArdenfallMasterData is not loaded"
            : ArdenfallMasterData.Instance.worldData == null ? "ArdenfallMasterData has no world"
            : ArdenfallMasterData.Instance.worldData.masterRecordTable == null ? "The world has no record table"
            : null),
        ("mainMenu", () =>
            SceneManager.GetSceneByName(MenuScene).isLoaded ? null : $"The scene '{MenuScene}' is not loaded"),
        // The game keeps the records of a loaded save after it returns to the menu. The instance it leaves
        // behind is destroyed, which Unity's own null check would report as null.
        ("untouchedWorld", () =>
            ReferenceEquals(ArdenfallGame.instance, null)
                ? null
                : "This session has loaded a world, so its records may hold a save. Restart the game."));

    public static Readiness World() => Check(
        ("lookupTable", LookupTable),
        ("game", () => ArdenfallGame.instance == null ? "ArdenfallGame.instance is null" : null),
        ("worldData", () =>
            ArdenfallGame.instance.worldData == null ? "ArdenfallGame.instance.worldData is null" : null),
        ("records", () =>
            ArdenfallGame.instance.worldData.masterRecordTable.GetRecords().Any() ? null : "There are no records"));

    private static string? LookupTable() =>
        BuiltLookupTable.Instance == null ? "BuiltLookupTable.Instance is null"
        : BuiltLookupTable.GetAssetsOfType<Ardenfall.Item.ItemData>().Count == 0 ? "The lookup table has no items"
        : null;

    /// <summary>Each check returns why it fails, or null. One that throws fails with its message.</summary>
    private static Readiness Check(params (string Name, Func<string?> Failure)[] checks)
    {
        var results = new List<ReadinessCheck>();
        foreach (var (name, failure) in checks)
        {
            string? reason;
            try
            {
                reason = failure();
            }
            catch (Exception exception)
            {
                reason = exception.Message;
            }

            results.Add(new ReadinessCheck { Name = name, Ok = reason == null, Reason = reason });
        }

        return new Readiness { Checks = results };
    }
}

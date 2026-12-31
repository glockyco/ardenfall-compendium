using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Reads the numbers of the managers that run a game, which only the world scene brings along: how long a day is, how
/// often the game saves by itself, and what a difficulty changes.
/// </summary>
public sealed class WorldNumbersReader : IReader<BalanceValue>
{
    /// <summary>`TimeManager.MinutesToOneWorldDay` makes the length of a day from them.</summary>
    private static readonly string[] Clock =
    {
        "minutesToOneWorldDay", nameof(TimeManager.nightTimeStart), nameof(TimeManager.nightTimeEnd),
        nameof(TimeManager.nightTimeSpeed), nameof(TimeManager.timeMultiplier),
    };

    private static readonly string[] Saving = { "autoSaveTime" };

    public IEnumerable<BalanceValue> Read(ReadingRun run)
    {
        // The main menu has a clock of its own for its sky, so only the one below the game counts.
        var game = Resources.FindObjectsOfTypeAll<ArdenfallGame>().Single(found => found.gameObject.scene.IsValid());
        return ClockOf(Below<TimeManager>(game))
            .Concat(SavingOf(Below<AutoSaver>(game)))
            .Concat(DifficultiesOf(game.playerPrefab.GetComponent<PlayerDifficultyController>()));
    }

    /// <summary>What each difficulty makes of the damage that a player does and takes and of the experience they get.</summary>
    public static IReadOnlyList<BalanceValue> DifficultiesOf(PlayerDifficultyController controller) => BalanceNumbers.Of(
        controller,
        from difficulty in Enum.GetNames(typeof(GameDifficulty))
        from what in new[] { "DamageOut", "DamageIn", "XP" }
        select $"{difficulty.ToLowerInvariant()}{what}Multiplier");

    public static IReadOnlyList<BalanceValue> ClockOf(TimeManager clock) => BalanceNumbers.Of(clock, Clock);

    public static IReadOnlyList<BalanceValue> SavingOf(AutoSaver saver) => BalanceNumbers.Of(saver, Saving);

    private static T Below<T>(ArdenfallGame game)
        where T : Component =>
        game.GetComponentInChildren<T>(includeInactive: true) is { } found && found != null
            ? found
            : throw new InvalidOperationException($"The game has no {typeof(T).Name}.");
}

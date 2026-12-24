using System;
using System.Collections.Generic;
using System.Globalization;
using Ardenfall;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export.Answers;

/// <summary>
/// Asks the game's own code, so that a release can compare the facts with what a player sees.
/// </summary>
/// <remarks>
/// Every question here is answered in the main menu, without a player or a save. An item is asked through
/// an instance that belongs to no inventory, and nothing is equipped, opened or picked up.
/// </remarks>
internal static class Asking
{
    /// <summary>An answer, or null and a problem when the game's code throws.</summary>
    public static GameAnswer? Ask(
        ReadingRun run,
        Ref about,
        GameQuestion question,
        IReadOnlyList<string> inputs,
        string member,
        Func<IReadOnlyList<string>> answer) =>
        run.Row(about, member, () => new GameAnswer
        {
            About = about,
            Question = question,
            Inputs = inputs,
            Answer = answer(),
        });

    /// <summary>
    /// Lets the game draw the same numbers for the same question, so that two exports of one build agree.
    /// The game gets its own sequence back.
    /// </summary>
    public static T Drawing<T>(string question, Func<T> draw)
    {
        var before = UnityEngine.Random.state;
        UnityEngine.Random.InitState(Seed(question));
        try
        {
            return draw();
        }
        finally
        {
            UnityEngine.Random.state = before;
        }
    }

    /// <summary>FNV-1a. `string.GetHashCode` can differ between two starts of the game.</summary>
    private static int Seed(string text)
    {
        var hash = 2166136261;
        foreach (var letter in text) hash = unchecked((hash ^ letter) * 16777619);
        return unchecked((int)hash);
    }

    public static string Input(string name, IFormattable value) =>
        name + "=" + value.ToString(null, CultureInfo.InvariantCulture);

    /// <summary>The first level, the last one and the middle, for answers that change with the level.</summary>
    public static IReadOnlyList<int> Levels()
    {
        var cap = RPGBalance.Instance.levelCap;
        return new[] { 1, cap / 2, cap };
    }

    /// <summary>What a player reads, line by line and with the game's markup.</summary>
    public static IEnumerable<string> Lines(string? text) =>
        string.IsNullOrWhiteSpace(text) ? Array.Empty<string>() : text!.Trim('\n').Split('\n');
}

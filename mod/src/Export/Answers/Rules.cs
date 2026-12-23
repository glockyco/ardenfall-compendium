using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Runtime.Serialization;
using Ardenfall;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Item;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using UnityEngine;

namespace ArdenfallCompendium.Export.Answers;

/// <summary>The name each recipe has in the crafting window.</summary>
public sealed class RecipeNameAnswers : IReader<GameAnswer>
{
    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, recipe) in GameAssets.All<PotionRecipe>())
        {
            if (Asking.Ask(
                    run, id, GameQuestion.Name, Array.Empty<string>(), "PotionRecipe.RecipeName",
                    () => Asking.Lines(recipe.RecipeName).ToList()) is { } answer) yield return answer;
        }
    }
}

/// <summary>What a dialogue check asks of each stat, by the level of the speaker.</summary>
public sealed class CheckThresholdAnswers : IReader<GameAnswer>
{
    private static readonly StatCheck.StatCheckDifficulty[] Difficulties =
    {
        StatCheck.StatCheckDifficulty.Low,
        StatCheck.StatCheckDifficulty.Medium,
        StatCheck.StatCheckDifficulty.High,
    };

    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, stat) in GameAssets.All<StatType>())
        {
            foreach (var level in Asking.Levels())
            {
                foreach (var difficulty in Difficulties)
                {
                    var inputs = new[]
                    {
                        Asking.Input("level", level), "difficulty=" + ExportJson.Name(difficulty.ToString()),
                    };
                    if (Asking.Ask(
                            run, id, GameQuestion.CheckThreshold, inputs, "StatCheck.CalculateStatCheck",
                            () => new[]
                            {
                                StatCheck.CalculateStatCheck(level, difficulty, stat.isAttribute).ToString(),
                            }) is { } answer) yield return answer;
                }
            }
        }
    }
}

/// <summary>The text of each book and note, split where its author starts a new page.</summary>
/// <remarks>
/// `BookNoteStyle.Init` would lay the text out in the window, and with it mark the book as read and raise
/// the stat it teaches. `BuildText` only joins and cleans the text. Long pages may break further in the
/// window.
/// </remarks>
public sealed class BookAnswers : IReader<GameAnswer>
{
    private static readonly MethodInfo Build =
        typeof(NoteStyle).GetMethod("BuildText", BindingFlags.Instance | BindingFlags.NonPublic)
        ?? throw new MissingMethodException(nameof(NoteStyle), "BuildText");

    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, note) in GameAssets.All<NoteItemData>())
        {
            var text = note.noteTextContents.Get();
            var contents = note.noteContents.Get();
            // A note can be a picture without any text.
            if (text == null && contents?.sections == null) continue;
            if (Asking.Ask(
                    run, id, GameQuestion.BookPages, Array.Empty<string>(), "NoteStyle.BuildText",
                    () => Pages(text, contents)) is { } answer) yield return answer;
        }
    }

    /// <summary>`BuildText` uses nothing of its object, so an object without a window will do.</summary>
    public static IReadOnlyList<string> Pages(TextAsset? text, NoteItem.NoteContents? contents)
    {
        var style = FormatterServices.GetUninitializedObject(typeof(NoteStyle));
        var built = (string)Build.Invoke(style, new object?[] { text, contents });
        return built.Split(new[] { "<page>" }, StringSplitOptions.None);
    }
}

using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Ardenfall;
using Ardenfall.Dialog;
using Ardenfall.Questing;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using KnowledgeEntry = ArdenfallCompendium.Contract.KnowledgeEntry;

namespace ArdenfallCompendium.Reading;

public sealed class KnowledgeReader : IReader<KnowledgeEntry>
{
    public IEnumerable<KnowledgeEntry> Read(ReadingRun run) =>
        CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<KnowledgeAsset>(), (knowledge, id) =>
        {
            // `KnowledgeManager.OnCharacterKill`.
            var defeats = knowledge.enableCharacterTarget && knowledge.characterKillCount > 0
                ? knowledge.characterTarget
                : null;
            run.LeftOut(!string.IsNullOrEmpty(knowledge.description), id, "KnowledgeAsset.description");
            run.LeftOut(knowledge.tutorial != null, id, "KnowledgeAsset.tutorial");
            return new KnowledgeEntry
            {
                Id = id.Id,
                Name = Values.Text(knowledge.knowledgeName),
                Category = knowledge.category.ToString(),
                Entries = knowledge.entries.Select(entry => entry.content).ToList(),
                UnlockedByDefeating = run.Refs(defeats?.whitelistCharacterDatas, id, "KnowledgeAsset.characterTarget"),
                ExceptDefeating = run.Refs(defeats?.blacklistCharacterDatas, id, "KnowledgeAsset.characterTarget"),
                DefeatsNeeded = defeats == null ? null : knowledge.characterKillCount,
            };
        });
}

public sealed class TutorialsReader : IReader<Tutorial>
{
    public IEnumerable<Tutorial> Read(ReadingRun run)
    {
        // The lookup table leaves tutorials out, but loading it loads every graph that shows one.
        _ = BuiltLookupTable.Instance;
        var tutorials = GameAssets.All<TutorialAsset>().Select(found => found.Asset);
        return CharacterRows.Of(run, tutorials, (tutorial, id) => new Tutorial
        {
            Id = id.Id,
            Title = Values.Text(tutorial.title),
            Text = Values.Text(tutorial.content),
            ImageSha256 = run.ImageSha256(tutorial.image),
        });
    }
}

/// <summary>The names that `ArdenfallMasterData.ApplyColorCodes` links in a text.</summary>
public sealed class LoreTermsReader : IReader<LoreTerm>
{
    public IEnumerable<LoreTerm> Read(ReadingRun run)
    {
        var master = ArdenfallMasterData.Instance;
        var linked = new HashSet<TermSetCategory>(
            master.termSetColors.Select(color => color.category).Where(category => category != null));
        foreach (var term in Terms(run, master.globalTermSets, linked, null)) yield return term;
        foreach (var quest in BuiltLookupTable.GetAssetsOfType<QuestData>())
        {
            if (quest.termSets is not { Count: > 0 }) continue;
            if (AssetIdentity.Of(quest) is not { } id)
            {
                run.Report(ProblemKind.UnresolvedReference, null, "QuestData.termSets", quest.name);
                continue;
            }

            foreach (var term in Terms(run, quest.termSets, linked, id)) yield return term;
        }
    }

    /// <summary>The spellings of a term. `a/b=c` would print `c` in place of `b`, which no term does.</summary>
    public static IReadOnlyList<string> Spellings(string value) =>
        value.Split('/').Select(spelling => spelling.Split('=')[0]).ToList();

    public static string? Definition(string? definition, string? format) =>
        string.IsNullOrEmpty(definition) || string.IsNullOrEmpty(format)
            ? Values.Text(definition)
            : string.Format(format, definition);

    private static IEnumerable<LoreTerm> Terms(
        ReadingRun run, IEnumerable<TermSetContainer> sets, HashSet<TermSetCategory> linked, Ref? quest)
    {
        foreach (var set in sets)
        {
            // The game skips a set whose category has no colour.
            if (set.category == null || !linked.Contains(set.category))
            {
                run.Report(ProblemKind.ReadFailed, quest, "TermSetContainer.category",
                    $"The set '{(set.termAsset == null ? "" : set.termAsset.name)}' has no category with a colour");
                continue;
            }

            foreach (var term in set.TermSet.terms ?? new List<Term>())
            {
                run.LeftOut(term.value.Contains('='), quest, "Term.value");
                yield return new LoreTerm
                {
                    Spellings = Spellings(term.value),
                    Definition = Definition(term.definition, set.TooltipFormat),
                    Category = set.category.name,
                    Quest = quest,
                };
            }
        }
    }
}

/// <summary>
/// The marks that `ArdenfallMasterData.ApplyColorCodes` replaces. All of them are entries of
/// `termSetColors`, and the code has no other.
/// </summary>
public sealed class TextMarksReader : IReader<TextMark>
{
    private static readonly Regex ColorTag = new("<color=(#[0-9a-f]+)>", RegexOptions.IgnoreCase);

    public IEnumerable<TextMark> Read(ReadingRun run)
    {
        foreach (var mark in ArdenfallMasterData.Instance.termSetColors)
        {
            if (mark.category == null)
            {
                run.Report(ProblemKind.ReadFailed, null, "TermSetColor.category", $"The mark '{mark.start}' has none");
                continue;
            }

            // An empty pair only colours the terms of its category.
            if (string.IsNullOrEmpty(mark.start) || string.IsNullOrEmpty(mark.end)) continue;
            yield return new TextMark
            {
                Opening = mark.start,
                Closing = mark.end,
                Category = mark.category.name,
                Style = Style(run, mark, journal: false),
                JournalStyle = mark.enableJournalOverride ? Style(run, mark, journal: true) : null,
            };
        }
    }

    /// <summary>Splits the markup around the words into its colour and the text it prints.</summary>
    public static TextStyle Style(string start, string end)
    {
        var color = ColorTag.Match(start);
        return new TextStyle
        {
            Color = color.Success ? color.Groups[1].Value : null,
            Before = ColorTag.Replace(start, ""),
            After = Regex.Replace(end, "</color>", "", RegexOptions.IgnoreCase),
        };
    }

    private static TextStyle Style(ReadingRun run, TermSetColor mark, bool journal)
    {
        var style = Style(mark.GetReplaceWithStart(journal), mark.GetReplaceWithEnd(journal));
        if ((style.Before + style.After).Contains('<'))
        {
            run.Report(ProblemKind.ReadFailed, null, "TermSetColor.replaceWithStart",
                $"Unread markup around '{mark.start}': {style.Before} {style.After}");
        }

        return style;
    }
}

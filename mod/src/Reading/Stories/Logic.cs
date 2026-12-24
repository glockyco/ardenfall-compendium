using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Combines checks. Null stands for a check that always holds.</summary>
internal static class Logic
{
    public static Check? Not(Check? check, string gameClass) => check switch
    {
        null => Blank.Check(CheckKind.Never, gameClass),
        { Kind: CheckKind.Never, Negated: false } => null,
        _ => check with { Negated = !check.Negated },
    };

    /// <summary>The form of a check that always holds where a check has to stand.</summary>
    private static bool IsAlways(Check check) => check is { Kind: CheckKind.Never, Negated: true };

    public static Check? All(IEnumerable<Check?> checks, string gameClass)
    {
        var parts = checks.OfType<Check>().Where(check => !IsAlways(check)).ToList();
        return parts.Count switch
        {
            0 => null,
            1 => parts[0],
            _ => parts.FirstOrDefault(part => part.Kind == CheckKind.Never)
                ?? Blank.Check(CheckKind.All, gameClass) with { Checks = parts },
        };
    }

    public static Check? Any(IEnumerable<Check?> checks, string gameClass)
    {
        var parts = new List<Check>();
        var always = false;
        foreach (var check in checks)
        {
            if (check == null || IsAlways(check)) always = true;
            else if (check.Kind != CheckKind.Never) parts.Add(check);
        }

        if (always) return null;
        return parts.Count switch
        {
            0 => Blank.Check(CheckKind.Never, gameClass),
            1 => parts[0],
            _ => Blank.Check(CheckKind.Any, gameClass) with { Checks = parts },
        };
    }

    /// <summary>The member that a check of this kind has to name but does not, or null when it is whole.</summary>
    public static string? Missing(Check check)
    {
        switch (check.Kind)
        {
            case CheckKind.Stat:
            case CheckKind.FactionStanding:
                // Their value is what the stat or the standing is compared with.
                if (check.Subjects.Count == 0 && check.Names.Count == 0) return "Subjects";
                break;
            case CheckKind.Race:
            case CheckKind.Trait:
            case CheckKind.Faction:
            case CheckKind.Item:
            case CheckKind.Effect:
            case CheckKind.BookRead:
            case CheckKind.RecipeLearned:
            case CheckKind.PlaceDiscovered:
            case CheckKind.AtPlace:
            case CheckKind.InCell:
            case CheckKind.InRegion:
            case CheckKind.Weather:
            case CheckKind.Shop:
            case CheckKind.Discount:
            case CheckKind.CharacterTag:
            case CheckKind.Character:
                if (check.Subjects.Count == 0 && check.Names.Count == 0 && check.Name == null && check.Value == null
                    && check.ComparedWith == null)
                    return "Subjects";
                break;
            case CheckKind.QuestState:
            case CheckKind.QuestPhase:
            case CheckKind.QuestObjective:
            case CheckKind.QuestVariable:
            case CheckKind.QuestEvent:
            case CheckKind.RewardsEnabled:
            case CheckKind.AtQuestLocation:
            case CheckKind.CharacterGroup:
                if (check.QuestPart == null) return "QuestPart";
                break;
            case CheckKind.Enemy:
            case CheckKind.Relationship:
            case CheckKind.Dead:
            case CheckKind.AlreadySpoken:
            case CheckKind.PackageFlag:
                if (check.Who == null) return "Who";
                break;
            case CheckKind.GraphVariable:
            case CheckKind.GlobalVariable:
                if (check.Name == null) return "Name";
                break;
        }

        // `containsAny` and `containsAll` compare with the subjects themselves. A read value can equal one.
        return check.Comparison is null or "containsAny" or "containsAll"
            || (check.Subjects.Count > 0
                && check.Kind is CheckKind.Other or CheckKind.GraphVariable or CheckKind.QuestVariable or CheckKind.GlobalVariable)
            || check.Amount != null || check.Value != null || check.ComparedWith != null
                ? null
                : "Value";
    }
}

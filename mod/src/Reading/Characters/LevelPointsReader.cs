using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the window for a new level. Only the world scene brings it along.</summary>
public sealed class LevelPointsReader : IReader<LevelPoints>
{
    public IEnumerable<LevelPoints> Read(ReadingRun run)
    {
        var rows = Resources.FindObjectsOfTypeAll<LevelUpUILayer>()
            .SelectMany(Editors)
            .Select(editor => new LevelPoints
            {
                IsAttribute = editor.IsAttribute,
                Points = CharacterRows.Private<int>(editor.Window, "startingPoints"),
            })
            // The scene can hold the window beside the object it is made from.
            .Distinct().ToList();
        if (rows.Count == 0) throw new InvalidOperationException("No window for a new level is loaded.");
        if (rows.GroupBy(row => row.IsAttribute).Any(same => same.Count() > 1))
            throw new InvalidOperationException("Two windows for a new level give different points.");
        return rows;
    }

    /// <summary>The parts of the window for a new level, and whether each is for attributes.</summary>
    private static IEnumerable<(bool IsAttribute, ModifyStatsUI Window)> Editors(LevelUpUILayer layer)
    {
        yield return (false, Members.Field<ModifyStatsUI>(layer, "skillsUpgrader"));
        yield return (true, Members.Field<ModifyStatsUI>(layer, "attributeUpgrader"));
    }
}

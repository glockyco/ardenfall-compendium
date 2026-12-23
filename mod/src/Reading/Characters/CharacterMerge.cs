using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;

namespace ArdenfallCompendium.Reading;

/// <summary>How the running game joins what a character has with what its modules add.</summary>
public static class CharacterMerge
{
    /// <summary>`CharacterData.GenerateItemList`. A module's list has no count and is rolled once.</summary>
    public static IReadOnlyList<CountedItemListAsset> LootLists(
        IEnumerable<CountedItemListAsset?> own, IEnumerable<IEnumerable<ItemListAsset?>> added) =>
        own.Concat(added.SelectMany(lists => lists)
                .Select(list => (CountedItemListAsset?)new CountedItemListAsset { list = list, count = 1 }))
            .Where(counted => counted != null && counted.list != null && counted.count > 0)
            .Select(counted => counted!)
            .ToList();

    /// <summary>`CharacterData.GenerateItemList`.</summary>
    public static IReadOnlyList<CountedItemData> Items(
        IEnumerable<CountedItemData?> own, IEnumerable<IEnumerable<CountedItemData?>> added) =>
        own.Concat(added.SelectMany(items => items))
            .Where(counted => counted != null && counted.item != null && counted.count > 0)
            .Select(counted => counted!)
            .ToList();

    /// <summary>
    /// `CharacterRelationshipController.CreateState` and `AddToFaction`. A faction that another one
    /// added does not add its own, because the game stops at a faction the character already has.
    /// </summary>
    public static IReadOnlyList<Faction> Factions(
        IEnumerable<Faction?> own, IEnumerable<IEnumerable<Faction?>> added)
    {
        var factions = new List<Faction>();
        foreach (var faction in own.Concat(added.SelectMany(list => list)))
        {
            if (faction == null || factions.Contains(faction)) continue;
            factions.Add(faction);
            foreach (var also in faction.autoAddFactions)
            {
                if (also.faction != null && !factions.Contains(also.faction)) factions.Add(also.faction);
            }
        }

        return factions;
    }
}

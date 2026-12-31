using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ItemCategory = ArdenfallCompendium.Contract.ItemCategory;
using ItemTag = ArdenfallCompendium.Contract.ItemTag;
using GameCategory = Ardenfall.ItemCategory;
using GameTag = Ardenfall.Item.ItemTag;

namespace ArdenfallCompendium.Reading;

public sealed class ItemCategoriesReader : IReader<ItemCategory>
{
    public IEnumerable<ItemCategory> Read(ReadingRun run) =>
        AssetRows.Read<GameCategory, ItemCategory>(run, (category, self) => new ItemCategory
        {
            Id = self.Id,
            Name = Values.Text(category.categoryName),
            Icon = run.Icon(category.icon, category.categoryColor),
        });
}

public sealed class ItemTagsReader : IReader<ItemTag>
{
    public IEnumerable<ItemTag> Read(ReadingRun run) =>
        AssetRows.Read<GameTag, ItemTag>(run, (tag, self) => new ItemTag
        {
            Id = self.Id,
            Name = Values.Text(tag.tagName),
            TagType = tag.tagType.ToString(),
            Reputation = Reputation(run, tag as FactionItemTag, self),
        });

    /// <summary>`FactionUtility.GetFactionEquipmentModifier`.</summary>
    private static IReadOnlyList<TagReputation> Reputation(ReadingRun run, FactionItemTag? tag, Ref self)
    {
        if (tag == null) return Array.Empty<TagReputation>();
        run.LeftOut(tag.multipleModifiersStackable, self, "FactionItemTag.multipleModifiersStackable");
        return tag.modifiers.Select(modifier => new TagReputation
        {
            Factions = run.Refs(modifier.factions, self, "FactionItemTag.modifiers"),
            Amount = modifier.modifier,
        }).ToList();
    }
}

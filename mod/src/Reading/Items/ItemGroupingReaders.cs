using System.Collections.Generic;
using ArdenfallCompendium.Contract;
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
        });
}

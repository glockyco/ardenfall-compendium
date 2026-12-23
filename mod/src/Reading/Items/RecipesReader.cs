using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public sealed class RecipesReader : IReader<Recipe>
{
    /// <exception cref="InvalidOperationException">The world with the starting recipes is not loaded.</exception>
    public IEnumerable<Recipe> Read(ReadingRun run)
    {
        var known = KnownAtStart();
        return AssetRows.Read<PotionRecipe, Recipe>(run, (recipe, self) => new Recipe
        {
            Id = self.Id,
            AssetName = recipe.name,
            Name = Values.Text(recipe.RecipeName),
            Description = recipe.Mode == PotionRecipeMode.SingleItem ? null : Values.Text(recipe.LeveledRecipeTooltip),
            Tab = recipe.Tab.ToString(),
            MinimumSkill = recipe.EnableSkillRequirement ? recipe.SkillRequirement : null,
            Products = Products(run, recipe, self),
            Ingredients = recipe.Recipe.Select(ingredient => Ingredient(run, ingredient, self)).ToList(),
            KnownAtStart = known.Contains(recipe),
        });
    }

    // `WorldSingleton.Instance` would create an empty manager, and every recipe would look unknown.
    private static HashSet<PotionRecipe> KnownAtStart()
    {
        foreach (var manager in Resources.FindObjectsOfTypeAll<PotionRecipeManager>())
        {
            var recipes = Members.Field<List<PotionRecipe>?>(manager, "initialRecipesLearned");
            if (recipes is { Count: > 0 }) return new HashSet<PotionRecipe>(recipes);
        }

        throw new InvalidOperationException(
            "No PotionRecipeManager with starting recipes is loaded. Load the world before reading recipes.");
    }

    private static IReadOnlyList<RecipeProduct> Products(ReadingRun run, PotionRecipe recipe, Ref owner)
    {
        var products = recipe.Mode == PotionRecipeMode.SingleItem
            ? new[] { (Item: Members.Field<ItemData?>(recipe, "singleItem"), MinimumSkill: (int?)null) }
            : recipe.LeveledItems.Select(tier => (Item: (ItemData?)tier.item, MinimumSkill: (int?)tier.skillRequirement));

        var rows = new List<RecipeProduct>();
        foreach (var (item, minimumSkill) in products)
        {
            if (run.Ref(item, owner, "PotionRecipe.singleItem or leveledItems") is { } reference)
                rows.Add(new RecipeProduct { Item = reference, MinimumSkill = minimumSkill });
        }

        return rows;
    }

    private static RecipeIngredient Ingredient(ReadingRun run, RecipeItem ingredient, Ref owner)
    {
        // The game ignores the tag of an ingredient that names an item.
        var item = run.Ref(ingredient.item, owner, "RecipeItem.item");
        return new RecipeIngredient
        {
            Item = item,
            Tag = ingredient.item == null ? run.Ref(ingredient.tag, owner, "RecipeItem.tag") : null,
            Count = ingredient.count,
        };
    }
}

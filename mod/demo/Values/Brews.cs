using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using UnityEngine;

namespace ArdenfallCompendium.Demo;

/// <summary>Asks each recipe for its potion at every alchemy skill.</summary>
public sealed class BrewsReader : IReader<Brew>
{
    public IEnumerable<Brew> Read(ReadingRun run)
    {
        var teachers = GameAssets.All<PotionRecipeItemData>()
            .Where(item => item.Asset.recipe.Get() != null)
            .ToLookup(item => item.Asset.recipe.Get(), item => item.Id);
        return AssetRows.Read<PotionRecipe, Brew>(run, (recipe, self) => new Brew
        {
            Id = self.Id,
            AssetName = recipe.name,
            Name = recipe.IsValid ? Values.Text(recipe.RecipeName) : null,
            KnownAtStart = !recipe.lockedByDefault,
            TaughtBy = teachers[recipe].ToList(),
            MinimumSkill = recipe.enableSkillRequirement ? recipe.skillRequirement : null,
            Ingredients = recipe.recipe.Select(ingredient => new BrewIngredient
            {
                Tag = run.Ref(ingredient.tag, self, "PotionRecipe.recipe")
                    ?? throw new UnresolvedException("An ingredient names no tag."),
                Count = ingredient.count,
            }).ToList(),
            Drinkable = recipe.HasDrinkingPotions ? Results(run, recipe, true, self) : Array.Empty<BrewResult>(),
            Throwable = recipe.HasThrowingPotions ? Results(run, recipe, false, self) : Array.Empty<BrewResult>(),
        });
    }

    private static IReadOnlyList<BrewResult> Results(ReadingRun run, PotionRecipe recipe, bool drinkable, Ref self)
    {
        var results = new List<BrewResult>();
        var isMissing = false;
        var first = recipe.enableSkillRequirement ? recipe.skillRequirement : 0;
        for (var skill = first; skill <= RPGBalance.Instance.skillLevelCap; skill++)
        {
            var item = run.Ref(recipe.GetItem(drinkable, Level(recipe, skill)), self, "PotionRecipe.GetItem");
            if (item == null)
            {
                // The Demo's own window fails there.
                if (!isMissing)
                    run.Report(
                        ProblemKind.UnresolvedReference, self, "PotionRecipe.GetItem", $"The recipe names no potion from the skill {skill} on.");
                isMissing = true;
                continue;
            }

            if (results.Count > 0 && results[^1].Item == item && results[^1].ToSkill == skill - 1) results[^1] = results[^1] with { ToSkill = skill };
            else results.Add(new BrewResult { Item = item, FromSkill = skill, ToSkill = skill });
        }

        return results;
    }

    /// <summary>`CharacterStatsController.GetMaxPotionRecipeLevel` without the character.</summary>
    private static int Level(PotionRecipe recipe, int alchemy) => Mathf.CeilToInt(
        ((float)alchemy + RPGBalance.Instance.alchemyMaxLevelAdd - recipe.levelModifier) / RPGBalance.Instance.alchemyMaxLevelMult);
}

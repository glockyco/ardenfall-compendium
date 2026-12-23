using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Ardenfall;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public sealed class BalanceReader : IReader<Balance>
{
    // Both hold prices, which the training costs answer level by level.
    private static readonly string[] TrainingCurves =
    {
        "RPGBalanceLegacy.trainingSkillCostPerLevel",
        "RPGBalanceLegacy.trainingAttributeCostPerLevel",
    };

    public IEnumerable<Balance> Read(ReadingRun run)
    {
        yield return new Balance
        {
            // The game reads its formulas' numbers from both assets, in spite of the second one's name.
            Values = Numbers(run, RPGBalance.Instance).Concat(Numbers(run, RPGBalanceLegacy.Instance)).ToList(),
            TrainingCosts = TrainingCosts(),
            CharacterCreation = Creation(run),
        };
    }

    private static IEnumerable<BalanceValue> Numbers(ReadingRun run, ScriptableObject asset) =>
        BalanceNumbers.Of(asset, (name, type) =>
        {
            if (!TrainingCurves.Contains(name))
                run.Report(ProblemKind.ReadFailed, null, name, $"No reader for a number of the type {type}");
        });

    /// <summary>`TrainLayerUI.GetTrainingCost`.</summary>
    private static IReadOnlyList<TrainingCost> TrainingCosts()
    {
        var curves = RPGBalanceLegacy.Instance;
        return Costs(true, curves.trainingAttributeCostPerLevel, RPGBalance.Instance.attributeLevelCap)
            .Concat(Costs(false, curves.trainingSkillCostPerLevel, RPGBalance.Instance.skillLevelCap))
            .ToList();
    }

    private static IEnumerable<TrainingCost> Costs(bool isAttribute, AnimationCurve curve, int cap) =>
        Enumerable.Range(1, cap).Select(level => new TrainingCost
        {
            IsAttribute = isAttribute,
            Level = level,
            Cost = Mathf.CeilToInt(curve.Evaluate(level)),
        });

    private static CharacterCreation Creation(ReadingRun run)
    {
        // The settings belong to no row of their own.
        var owner = new Ref { Kind = Kind.PlayableRace, Id = nameof(CharacterCreator) };
        var layer = CreationScreen.Layer();
        return new CharacterCreation
        {
            AttributeBase = CharacterRows.Private<int>(layer.attributesTab, "startingAttributes"),
            AttributePoints = Points(CharacterRows.Private<ModifyStatsUI>(layer.attributesTab, "attributesModifier")),
            MajorSkills = Points(CharacterRows.Private<SelectStatsUI>(layer.skillsTab, "majorSkillsEditor")),
            Traits = Points(CharacterRows.Private<SelectStatsUI>(layer.traitsTab, "traitsEditor")),
            TraitChoices = run.Refs(
                CharacterRows.Private<List<TraitType>>(layer.traitsTab, "allTraits"),
                owner, "TraitsCharacterCreationUI.allTraits"),
            StartingItems = Values.Counted(run, CreationScreen.Creator().StartingGear, owner, "CharacterCreator.startingGear"),
            DemoRewardsEnabled = BuildProfiles.GetBuildProfile().enableDemoRewards,
            DemoRewards = DemoRewards(run, layer, owner),
        };
    }

    private static int Points(object editor) => CharacterRows.Private<int>(editor, "startingPoints");

    private static IReadOnlyList<DemoReward> DemoRewards(ReadingRun run, CharacterCreateUILayer layer, Ref owner)
    {
        var rewards = new List<DemoReward>();
        // The class of the entries is private.
        foreach (var entry in CharacterRows.Private<IEnumerable>(layer, "demoRewards"))
        {
            var reward = CharacterRows.Private<Ardenfall.Item.CountedItemData>(entry, "reward");
            if (run.Ref(reward.item, owner, "CharacterCreateUILayer.demoRewards") is { } item)
            {
                rewards.Add(new DemoReward
                {
                    Mark = CharacterRows.Private<string>(entry, "cloudKey"),
                    Item = new CountedRef { Ref = item, Count = reward.count },
                });
            }
        }

        return rewards;
    }
}

/// <summary>Every public number of a balance asset, found by reflection so that a new one is not missed.</summary>
public static class BalanceNumbers
{
    /// <param name="unread">Takes the name and type of a field that this code cannot turn into numbers.</param>
    public static IReadOnlyList<BalanceValue> Of(object asset, Action<string, Type> unread)
    {
        var values = new List<BalanceValue>();
        Fields(asset.GetType().Name, asset, values, unread);
        return values;
    }

    private static void Fields(string name, object owner, List<BalanceValue> values, Action<string, Type> unread)
    {
        foreach (var field in owner.GetType().GetFields(BindingFlags.Instance | BindingFlags.Public))
            Add($"{name}.{field.Name}", field.FieldType, field.GetValue(owner), values, unread);
    }

    private static void Add(string name, Type type, object? value, List<BalanceValue> values, Action<string, Type> unread)
    {
        switch (value)
        {
            case int or long or float or double or Enum:
                values.Add(Value(name, Convert.ToDouble(value)));
                break;
            case Vector2 range:
                values.Add(Value(name, range.x, range.y));
                break;
            case WorldTimeSpan span:
                values.Add(Value(name, span.Seconds));
                break;
            case WorldTime time:
                values.Add(Value(name, time.Seconds));
                break;
            case IList list:
                for (var index = 0; index < list.Count; index++)
                {
                    var key = list[index] is RPGBalance.LockpickLevelSuccess success ? success.level.ToString() : $"{index}";
                    Add($"{name}.{key}", type, list[index], values, unread);
                }

                break;
            // The game's own groups of numbers, such as what a crime costs.
            case not null when value.GetType() is { IsClass: true, Namespace: { } space } && space.StartsWith("Ardenfall"):
                Fields(name, value, values, unread);
                break;
            default:
                unread(name, value?.GetType() ?? type);
                break;
        }
    }

    private static BalanceValue Value(string name, params double[] values) => new() { Name = name, Values = values };
}

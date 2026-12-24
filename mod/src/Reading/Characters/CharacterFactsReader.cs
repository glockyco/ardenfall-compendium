using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// The facts that a definition and an individual share. `Own` fills in what only the game at hand has.
/// `Parameter.Get` and `SmartListParameter.Get` resolve inherited values through the parents.
/// </summary>
public static partial class CharacterFactsReader
{
    public static CharacterFacts Read(ReadingRun run, CharacterData data, Ref owner)
    {
        var race = data.Race;
        var (name, randomName) = Name(data, race);
        // Without a list of races by gender and age, both only hold their default.
        var looks = data.enableComplexRace.Get() && data.ComplexRace != null;
        var attributes = data.StartingAttributes;
        var modules = data.modules.Get().Where(module => module != null).ToList();
        run.LeftOut(data.perks.Get().Count > 0, owner, "CharacterData.perks");
        return Own(run, data, owner, new CharacterFacts
        {
            Name = name,
            RandomName = randomName,
            Race = run.Ref(race, owner, "CharacterData.Race"),
            Gender = looks ? data.gender.Get().ToString() : null,
            Age = looks ? data.age.Get().ToString() : null,
            Humanoid = data.isHumanoid.Get(),
            Boss = data.bossHealthbar.Get(),
            Level = Values.Level(data.startingLevel.Get()),
            MaxHealth = null,
            Attributes = ArdenfallMasterData.Instance.allAttributes.Select(stat => Attribute(attributes, stat)).ToList(),
            // `CharacterStatsController.OnKillCharacter` rounds and gives nothing below zero.
            ExperienceOnKill = Mathf.RoundToInt(Mathf.Max(0f, data.experienceOnKill.Get())),
            SimpleDamage = null,
            DamageMultiplier = attributes.damageMultiplier,
            // The multipliers of mana, stamina and speed only steer how the character fights. Its
            // `startingMoney` stays with it. No code of the game hands it to the player, dead or robbed.
            DamageMultiplierAgainstOthers = null,
            PhysicalThreshold = null,
            MagicThreshold = null,
            Resistances = data.damageTypeResistances.Get().Where(entry => entry != null)
                .Select(entry => Resistance(run, entry, owner)).ToList(),
            Attacks = AttackReader.Read(run, data, race, owner),
            WakingBlow = RoutineReader.WakingBlow(run, data, owner),
            Fists = run.Ref(data.fistItem.Get(), owner, "CharacterData.fistItem"),
            Effects = Values.Applied(run, data.statusEffects.Get(), owner, "CharacterData.statusEffects"),
            Traits = run.Refs(data.traits.Get(), owner, "CharacterData.traits"),
            Factions = run.Refs(
                CharacterMerge.Factions(data.startingFactions.Get(), modules.Select(module => module.factions.Get())),
                owner, "CharacterData.startingFactions"),
            Tags = null,
            CrimeRole = null,
            CanBePickpocketed = data.canBePickpocketed.Get(),
            LootLists = Values.Counted(run,
                CharacterMerge.LootLists(data.itemLists.Get(), modules.Select(module => module.itemLists.Get())),
                owner, "CharacterData.itemLists"),
            Items = Values.Counted(run,
                CharacterMerge.Items(data.additionalItems.Get(), modules.Select(module => module.additionalItems.Get())),
                owner, "CharacterData.additionalItems"),
            Shop = null,
            TeachesStats = run.Refs(data.trainingStats.Get(), owner, "CharacterData.trainingStats"),
            TravelRoutes = TravelRoutes(run, data.fastTravelSets.Get(), owner),
            // `CharacterBase.CreateState` starts the graphs of the character and of its modules. Those
            // that are not dialogues only run scripts.
            Dialogues = run.Refs(
                data.characterGraphs.Get().Concat(modules.SelectMany(module => module.characterGraphs.Get()))
                    .Select(container => container?.graph).OfType<DialogFlowGraph>().Distinct(),
                owner, "CharacterData.characterGraphs"),
        });
    }

    /// <summary>
    /// Reads the stored name, because the getter `CharName` replaces an empty one with a random name.
    /// </summary>
    private static (string? Name, bool Random) Name(CharacterData data, CharacterRace? race)
    {
        var stored = CharacterRows.Private<CharacterRandomNameParameter>(data, "charName")?.Get()?.name;
        var random = stored == "" && race != null && race.nameSets.Get() is { Count: > 0 };
        return (Values.Text(stored), random);
    }

    private static StatValue Attribute(CharAttributeDataList attributes, StatType stat)
    {
        var value = ValueOf(attributes, stat.id);
        if (value < 0) throw new InvalidOperationException($"Characters have no attribute '{stat.id}'.");
        return new StatValue { Stat = CharacterRows.Stat(stat.id), Value = value };
    }

    /// <summary>`FastTravelUILayer.UpdateListing` lists the places of all sets.</summary>
    private static IReadOnlyList<TravelRoute> TravelRoutes(
        ReadingRun run, IEnumerable<FastTravelSetAsset?>? sets, Ref owner)
    {
        var routes = new List<TravelRoute>();
        foreach (var set in sets ?? Enumerable.Empty<FastTravelSetAsset?>())
        {
            if (set == null) continue;
            foreach (var location in set.locations)
            {
                if (run.Ref(location.location, owner, "FastTravelSetAsset.locations") is { } place)
                    routes.Add(new TravelRoute { Place = place, Cost = location.cost });
            }
        }

        return routes;
    }
}

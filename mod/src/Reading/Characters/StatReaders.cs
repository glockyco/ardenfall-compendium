using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using Faction = ArdenfallCompendium.Contract.Faction;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// The lists that the game resolves a stat id with. The lookup table has no stats, and other loaded
/// ones, such as an unused skill for unarmed combat, have no value on any character.
/// </summary>
public sealed class StatsReader : IReader<Stat>
{
    public IEnumerable<Stat> Read(ReadingRun run)
    {
        var master = ArdenfallMasterData.Instance;
        return CharacterRows.Of(run, master.allAttributes.Concat(master.allSkills), (stat, id) => new Stat
        {
            Id = id.Id,
            GameId = stat.id,
            IsAttribute = stat.isAttribute,
            Name = Values.Text(stat.statName),
            ShortName = Values.Text(stat.shortStatName),
            Description = Values.Text(stat.statDescription),
            LongDescription = Values.Text(stat.longStatDescription),
            Icon = run.Icon(stat.icon, stat.iconColor),
            Affects = stat.affects ?? new List<string>(),
            AffectsSkills = stat.skillAffects ?? new List<string>(),
        });
    }
}

public sealed class PerksReader : IReader<Perk>
{
    public IEnumerable<Perk> Read(ReadingRun run) =>
        CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<PerkAsset>(), (perk, id) => new Perk
        {
            Id = id.Id,
            Name = Values.Text(perk.perkName),
            Description = Values.Text(perk.perkDescription),
            Icon = run.Icon(perk.perkIcon, null),
            Requirements = perk.requirements.Select(Requirement).ToList(),
            // `PerkAsset.ApplyToCharacter` builds the same effects.
            Effects = Values.Applied(run,
                perk.perkEffects.Select(effect =>
                    new LeveledStatusEffect(effect.statusEffect, effect.statusEffectLevel, -1f)),
                id, "PerkAsset.perkEffects"),
        });

    /// <summary>A requirement also stores the value of the type it is not, which the game ignores.</summary>
    private static Requirement Requirement(PerkRequirement requirement) =>
        requirement.perkRequirementType == PerkRequirementType.Stat
            ? new Requirement
            {
                Stat = CharacterRows.Stat(requirement.stat.id),
                Minimum = requirement.statRequirement,
            }
            : new Requirement { Stat = null, Minimum = requirement.levelRequirement };
}

public sealed class TraitsReader : IReader<Trait>
{
    public IEnumerable<Trait> Read(ReadingRun run) =>
        CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<TraitType>(), (trait, id) => new Trait
        {
            Id = id.Id,
            Name = Values.Text(trait.traitName),
            Description = Values.Text(trait.description),
            LongDescription = Values.Text(trait.longDescription),
            Icon = run.Icon(trait.icon, trait.color),
            Requirement = trait.enableStatRequirement
                ? new Requirement
                {
                    Stat = CharacterRows.Stat(trait.requiredStat.id),
                    Minimum = trait.requiredStatValue,
                }
                : null,
        });
}

public sealed class FactionsReader : IReader<Faction>
{
    public IEnumerable<Faction> Read(ReadingRun run)
    {
        var shown = ArdenfallMasterData.Instance.displayFactions;
        return CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<Ardenfall.Faction>(), (faction, id) => new Faction
        {
            Id = id.Id,
            Name = Values.Text(faction.title),
            Description = Values.Text(faction.description),
            Icon = run.Icon(faction.icon, null),
            MembersAreAllies = faction.alliable,
            HasReputation = faction.enableReputation,
            // `FactionListUI` and `FactionListItemUI.ShouldDisplay`.
            ShownToPlayer = shown.Contains(faction) && faction.enableReputation && faction.alwaysShowInUI,
            AlsoJoins = run.Refs(faction.autoAddFactions.Select(added => added.faction), id, "Faction.autoAddFactions"),
            Stances = Stances(run, faction, id),
        });
    }

    private static IReadOnlyList<FactionStance> Stances(ReadingRun run, Ardenfall.Faction faction, Ref id)
    {
        var stances = new List<FactionStance>();
        foreach (var stance in faction.interFactionRelationships)
        {
            if (run.Ref(stance.faction, id, "Faction.interFactionRelationships") is { } other)
                stances.Add(new FactionStance { Faction = other, Standing = stance.relationship, Enemy = stance.isEnemy });
        }

        return stances;
    }
}

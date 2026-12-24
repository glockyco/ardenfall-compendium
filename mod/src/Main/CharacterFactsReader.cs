using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public static partial class CharacterFactsReader
{
    private static CharacterFacts Own(ReadingRun run, CharacterData data, Ref owner, CharacterFacts facts)
    {
        var attributes = data.StartingAttributes;
        return facts with
        {
            MaxHealth = attributes.maxHealth,
            SimpleDamage = attributes.simpleDamage,
            DamageMultiplierAgainstOthers = attributes.npcDamageMultiplier,
            PhysicalThreshold = attributes.physicalDamageThreshold,
            MagicThreshold = attributes.magicDamageThreshold,
            Tags = data.characterTags.Get().Where(tag => tag != null).Select(tag => tag.name).ToList(),
            CrimeRole = data.crimeType.Get().ToString(),
            Shop = run.Ref(data.defaultShop.Get(), owner, "CharacterData.defaultShop"),
        };
    }

    /// <summary>The game answers -1 for an id it does not know.</summary>
    private static int ValueOf(CharAttributeDataList attributes, string id) => attributes.GetAttribute(id);

    /// <summary>`CharacterStatsController.GetDamageTypeResistance`.</summary>
    private static Resistance Resistance(ReadingRun run, DamageTypeResistance entry, Ref owner) => new()
    {
        DamageType = AttackReader.DamageTypeName(entry.damageType),
        DamageForm = entry.enableDamageForm ? entry.damageForm.ToString() : null,
        Origin = entry.magicOriginFilter == DamageTypeResistance.DamageMagicOrigin.None
            ? null
            : entry.magicOriginFilter.ToString(),
        OnlyAgainst = Values.Filter(run, entry.attackItemFilter, owner, "DamageTypeResistance.attackItemFilter"),
        Amount = Mathf.Clamp(entry.damageResistance, -1f, 1f),
    };
}

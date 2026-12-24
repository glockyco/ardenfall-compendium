using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public static partial class CharacterFactsReader
{
    private static CharacterFacts Own(ReadingRun run, CharacterData data, Ref owner, CharacterFacts facts) => facts;

    /// <summary>`CharAttributes.Init` names each by hand. -1 stands for an id it does not know.</summary>
    private static int ValueOf(CharAttributeDataList attributes, string id) =>
        id == CoreStats.endurance ? attributes.endurance
        : id == CoreStats.strength ? attributes.strength
        : id == CoreStats.charisma ? attributes.charisma
        : id == CoreStats.agility ? attributes.agility
        : id == CoreStats.intelligence ? attributes.intelligence
        : -1;

    /// <summary>`CharacterStatsController.CalculateDamage` does nothing for more than the whole damage.</summary>
    private static Resistance Resistance(ReadingRun run, DamageTypeResistance entry, Ref owner) => new()
    {
        DamageType = AttackReader.DamageTypeName(entry.damageType),
        DamageForm = null,
        Origin = null,
        OnlyAgainst = null,
        Amount = Mathf.Min(entry.damageResistance, 1f),
    };
}

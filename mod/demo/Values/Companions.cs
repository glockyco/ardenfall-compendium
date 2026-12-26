using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Demo;

/// <summary>Reads the factors that spells and effects put on summoned creatures.</summary>
public sealed class CompanionsReader : IReader<Companion>
{
    public IEnumerable<Companion> Read(ReadingRun run) =>
        GameAssets.All<SpellData>()
            .SelectMany(spell => spell.Asset.Spells.OfType<SummonCharacterSpellEffect>().Select(part => Row(spell.Id, part)))
            .Concat(GameAssets.All<StatusEffectData>()
                .SelectMany(effect => effect.Asset.effects.OfType<TemporaryCompanionEffect>().Select(part => Row(effect.Id, part))));

    private static Companion Row(Ref source, object part) => new()
    {
        Source = source,
        Health = Levels.Of(Members.Field<LeveledFloat>(part, "healthMult")),
        DamageToOthers = Levels.Of(Members.Field<LeveledFloat>(part, "damageTowardsNPCMult")),
    };
}

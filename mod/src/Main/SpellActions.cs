using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal sealed partial class SpellActions
{
    static partial void AddOwn() => OnlyNamed.Add(typeof(MarkRecallSpellEffect));

    /// <summary>The effects of spells that the released Demo lacks or works out in another way.</summary>
    private SpellAction Own(SpellEffect effect, SpellAction action, SpellData spell)
    {
        switch (effect)
        {
            case StarfallLeapSpellEffect:
                return action with
                {
                    Damage = Value(effect, "impactDamage"),
                    DamageType = DamageType(effect, "impactDamageType"),
                    // `Impact` creates its DamageContext without a form, and physical is the default.
                    DamageForm = global::Ardenfall.DamageForm.physical.ToString(),
                    Radius = Value(effect, "impactRadius"),
                };

            case SpawnPrefabSpellEffect when Members.Field<bool>(effect, "damageTrigger"):
                return action with
                {
                    Damage = Value(effect, "triggerDamage"),
                    Effects = Effects(Members.Field<List<SlotLeveledStatusEffect>>(effect, "triggerStatusEffects")),
                };

            case SpawnPrefabSpellEffect:
                return Prefab(effect, action);

            case FlingSpellEffect:
                return action with { Target = ActionTarget.Self, Knockback = Value(effect, "knockbackAmount") };

            case SummonCharacterSpellEffect summon:
                return action with
                {
                    Lifetime = Value(effect, "lifetime"),
                    LifetimeMultiplier = Levels.Of(summon.lifetimeMultiplier),
                    Range = Levels.Constant(Members.Field<float>(effect, "maxTargetDistance")),
                    Effects = Effects(summon.characterEffects).Concat(CoreEffect(effect)).ToList(),
                    Summons = Present(summon.charactersToSpawn.Select(entry =>
                        Creature(entry.character, entry.spellLevel, Levels.Constant(entry.level), effect))),
                    SummonCount = Levels.Of(Members.Field<SlotLeveledInt>(effect, "spawnCount")),
                    CompanionLimit = CompanionLimit(effect),
                };

            default:
                return WithNameOnly(effect, action);
        }
    }

    /// <summary>The effects of enchantments that the released Demo does not have.</summary>
    private SpellAction Own(EnchantmentEffect effect, SpellAction action)
    {
        switch (effect)
        {
            case ConditionalStatusEffectEnchantmentEffect:
                return action with
                {
                    Target = ActionTarget.Self,
                    Effects = Effects(Members.Field<SlotLeveledStatusEffect?>(effect, "statusEffect")),
                };

            case TriggerOnKillEnchantmentEffect killed:
                return action with { Target = ActionTarget.Self, Effects = Effects(killed.applyStatusEffects) };

            case CanAlchemyEnchantmentEffect station:
                return action with
                {
                    Crafts = new[] { (station.unlockAlchemy, Craft.Alchemy), (station.unlockCooking, Craft.Cooking) }
                        .Where(craft => craft.Item1).Select(craft => craft.Item2).ToList(),
                };

            default:
                return WithNameOnly(effect, action);
        }
    }

    private SpellAction Projectile(ProjectileSpellEffect projectile, SpellAction action, SpellData spell)
    {
        var heavy = Members.Field<float>(projectile, "hardAttackDamageMultiplier");
        return action with
        {
            // `ProjectileSpellEffect.OnSpellHit` skips a factor that isn't positive.
            HeavyDamageMultiplier = heavy > 0 ? heavy : null,
            Projectiles = Members.Field<bool>(projectile, "enableMultiProjectile")
                ? Levels.Of(Members.Field<SlotLeveledInt>(projectile, "multiProjectileCount"))
                : Levels.Constant(1),
            EachProjectile = false,
            Effects = Effects(projectile.EffectsOnHit),
        };
    }

    private LeveledEffect? OnCaster(SpellEffect effect) => Levels.Effect(
        _run, Members.Field<SlotLeveledStatusEffect?>(effect, "statusEffect"), _owner, "SlotLeveledStatusEffect.statusEffect");

    private static LeveledValue MaxTargetLevel(TargetStatusEffectSpellEffect target) => Levels.Of(target.maxTargetLevel);

    /// <summary>`BeginSpellCastGroup` sets no limit for a cap of 0, and only companions count.</summary>
    private static int? CompanionLimit(object effect)
    {
        var cap = Members.Field<int>(effect, "companionCap");
        return Members.Field<bool>(effect, "makeCompanion") && cap > 0 ? cap : null;
    }
}

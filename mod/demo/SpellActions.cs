using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal sealed partial class SpellActions
{
    private SpellAction Own(SpellEffect effect, SpellAction action, SpellData spell)
    {
        switch (effect)
        {
            case SpawnPrefabSpellEffect:
                return Prefab(effect, action);

            case SummonCharacterSpellEffect:
                // The spell names another part of itself that says what appears.
                var part = Members.Field<string>(effect, "subspellName");
                var summon = spell.subSpells.FirstOrDefault(sub => sub.name == part)?.GetFirstEffect<SummonCharacterSubSpellEffect>();
                if (summon == null)
                {
                    // A spell that others inherit from leaves this out.
                    _run.Report(
                        ProblemKind.UnresolvedReference, _owner, "SummonCharacterSpellEffect.subspellName",
                        $"The spell has no part '{part}' that summons.");
                    return action;
                }

                return action with
                {
                    Lifetime = Value(effect, "lifetime"),
                    LifetimeMultiplier = Levels.Of(summon.lifetimeMultiplier),
                    Range = Levels.Constant(Members.Field<float>(effect, "maxTargetDistance")),
                    Effects = Effects(summon.characterEffects).Concat(CoreEffect(effect)).ToList(),
                    Summons = Present(summon.charactersToSpawn.Select(
                        character => Creature(character, null, Levels.Of(summon.characterLevel), effect))),
                    SummonCount = Levels.Constant(1),
                    CompanionLimit = CompanionLimit(effect),
                };

            default:
                return action;
        }
    }

    private SpellAction Own(EnchantmentEffect effect, SpellAction action) => action;

    /// <summary>`SpawnPrefabSpellEffect` puts an object into the world, and the object holds what it does.</summary>
    private SpellAction Prefab(SpellEffect effect, SpellAction action)
    {
        var triggers = Members.Field<List<UnityEngine.GameObject?>>(effect, "prefabsToSpawn")
            .Where(prefab => prefab != null)
            .SelectMany(prefab => prefab!.GetComponentsInChildren<DamageTrigger>(includeInactive: true)).ToList();
        _run.LeftOut(triggers.Count > 1, _owner, "SpawnPrefabSpellEffect.prefabsToSpawn with several triggers");
        if (triggers.Count != 1) return action;
        var trigger = triggers[0];
        return action with
        {
            Damage = trigger.applyLeveledDamage ? Levels.Of(trigger.leveledDamage) : Levels.Constant(trigger.damage),
            Effects = Present(trigger.statusEffects.Select(Fixed)
                .Concat(trigger.applyLeveledDamage ? Effects(trigger.leveledStatusEffects) : Array.Empty<LeveledEffect>())),
        };
    }

    private LeveledEffect? Fixed(LeveledStatusEffect effect) =>
        _run.Ref(effect.StatusEffect, _owner, "DamageTrigger.statusEffects") is { } reference
            ? new LeveledEffect
            {
                Effect = reference,
                Level = Levels.Constant(effect.Level),
                Lifetime = Levels.Constant(effect.Lifetime),
                Stacking = Values.Stacking(effect.StackMode),
            }
            : null;

    /// <summary>In the Demo each projectile of a cast has the full damage and the full effects.</summary>
    private SpellAction Projectile(ProjectileSpellEffect projectile, SpellAction action, SpellData spell)
    {
        var hit = Members.Field<SubSpellReference?>(projectile, "onProjectileHit");
        _run.LeftOut(
            hit != null && (hit.spellAsset != null || spell.subSpells.Any(part => part.name == hit.subSpellID)),
            _owner, "ProjectileSpellEffect.onProjectileHit");
        return action with
        {
            HeavyDamageMultiplier = Members.Field<float>(projectile, "hardAttackDamageMultiplier"),
            Projectiles = Members.Field<bool>(projectile, "enableMultiProjectile")
                ? Levels.Of(Members.Field<LeveledInt>(projectile, "multiProjectileCount"))
                : Levels.Constant(1),
            EachProjectile = true,
            Effects = Effects(Members.Field<List<LeveledLeveledStatusEffect>>(projectile, "effectsOnHit")),
        };
    }

    private LeveledEffect? OnCaster(SpellEffect effect)
    {
        var slot = Members.Field<bool>(effect, "useSecondaryLevel") ? Levels.Secondary : 0;
        return Members.Field<LeveledLeveledStatusEffect?>(effect, "statusEffect") is { } applied
            ? Levels.Effect(_run, applied, slot, slot, _owner, "SelfStatusEffectSpellEffect.statusEffect")
            : null;
    }

    /// <summary>Null for a spell that was saved before the game had this field.</summary>
    private static LeveledValue? MaxTargetLevel(TargetStatusEffectSpellEffect target) =>
        target.maxTargetLevel == null ? null : Levels.Of(target.maxTargetLevel, Levels.Secondary);

    /// <summary>
    /// `CharacterRelationshipController.IsCompanionTypeCapped` allows one of a kind. The spell that raises all
    /// dead around never asks it.
    /// </summary>
    private static int? CompanionLimit(object effect) =>
        effect is not RaiseDeadAOESpellEffect && Members.Field<bool>(effect, "makeCompanion") ? 1 : null;
}

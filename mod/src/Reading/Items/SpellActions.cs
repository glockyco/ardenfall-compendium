using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the effects that a spell or an enchantment is made of.</summary>
internal sealed class SpellActions
{
    private readonly ReadingRun _run;
    private readonly Ref _owner;

    public SpellActions(ReadingRun run, Ref owner)
    {
        _run = run;
        _owner = owner;
    }

    /// <summary>
    /// The classes of which the contract holds nothing but the name, because the tooltip says what they do, or because
    /// they only play a sound or draw something.
    /// </summary>
    private static readonly HashSet<Type> OnlyNamed = new()
    {
        typeof(SoundsSpellEffect),
        typeof(RangedAttackSpellEffect),
        typeof(TargetAIValueSpellEffect),
        typeof(KatanaAttackEnchantmentEffect),
        typeof(GreatswordAttackEnchantmentEffect),
        typeof(WeaponDamageModifyEnchantmentEffect),
        typeof(WeaponModificationEnchantmentEffect),
        typeof(MeleeParticleEchantmentEffect),
        typeof(MarkRecallSpellEffect),
    };

    /// <summary>
    /// Stops the export when a spell or an enchantment has an effect of an unknown class. A page would otherwise
    /// show the spell as if that effect weren't there. Ask it after all rows, so that the message names every class.
    /// </summary>
    public static void RequireKnown(ReadingRun run)
    {
        if (run.UnknownEffects.Count > 0)
            throw new Export.ExportRefusal(
                "unknownEffects",
                "Spells or enchantments have effects that the mod doesn't know: "
                + $"{string.Join(", ", run.UnknownEffects)}. Read them in SpellActions, or list them there as only named.");
    }

    private SpellAction WithNameOnly(object effect, SpellAction action)
    {
        if (!OnlyNamed.Contains(effect.GetType())) _run.UnknownEffects.Add(effect.GetType().Name);
        return action;
    }

    /// <summary>
    /// Whether a class derives from another complete effect. It can do something else, but the cases below would read it
    /// like its parent.
    /// </summary>
    public static bool IsVariant(Type effect)
    {
        for (var parent = effect.BaseType; parent != null && parent != typeof(object); parent = parent.BaseType)
        {
            if (!parent.IsAbstract) return true;
        }

        return false;
    }

    private void WatchVariant(Type effect)
    {
        if (IsVariant(effect)) _run.UnknownEffects.Add(effect.Name);
    }

    public SpellAction Read(SpellEffect effect, SpellData spell)
    {
        WatchVariant(effect.GetType());
        var action = Empty(effect);
        switch (effect)
        {
            case SelfStatusEffectSpellEffect:
                return action with
                {
                    Target = ActionTarget.Self,
                    Effects = Present(new[] { OnCaster(effect) }),
                };

            case TargetStatusEffectSpellEffect target:
                return action with
                {
                    Target = ActionTarget.Target,
                    Range = Levels.Of(target.targetDistance),
                    MaxTargetLevel = Levels.Of(target.maxTargetLevel),
                    Effects = Effects(target.statusEffects),
                };

            case ProjectileSpellEffect projectile:
                return Projectile(
                    projectile,
                    action with
                    {
                        Damage = Value(effect, "damage"),
                        DamageType = DamageType(effect, "damageType"),
                        DamageForm = global::Ardenfall.DamageForm.magic.ToString(),
                        Radius = Value(effect, "areaOfEffect"),
                    });

            case AOESpellEffect:
                return action with
                {
                    Damage = Value(effect, "applyDamage"),
                    DamageType = DamageType(effect, "applyDamageType"),
                    DamageForm = Members.Field<DamageForm>(effect, "applyDamageForm").ToString(),
                    Radius = Value(effect, "effectRadius"),
                    Knockback = Value(effect, "knockbackStrength"),
                    Effects = Effects(Members.Field<SlotLeveledStatusEffect?>(effect, "aoeEffect")),
                };

            case TrapSpellEffect:
                _run.LeftOut(
                    Members.Field<List<LeveledLeveledSpellData>>(effect, "triggerSpells").Count > 0,
                    _owner, "TrapSpellEffect.triggerSpells");
                return action with
                {
                    // `TrapSpellEffect.ForceCast` passes the level in slot 0 to both values, whatever their slots.
                    Effects = Present(Members.Field<List<SlotLeveledStatusEffect>>(effect, "triggerStatusEffects")
                        .Select(status => Levels.Effect(_run, status, 0, 0, _owner, Member(effect)))),
                };

            case SpawnCharacterSpellEffect:
                var level = Levels.Of(Members.Field<SlotLeveledInt>(effect, "characterLevel"));
                return action with
                {
                    Lifetime = Value(effect, "lifetime"),
                    Effects = Effects(Members.Field<List<SlotLeveledStatusEffect>>(effect, "characterEffects")),
                    Summons = Present(Members.Field<List<CharacterData?>>(effect, "charactersToSpawn")
                        .Select(character => Creature(character, null, level, effect))),
                    SummonCount = Levels.Constant(1),
                };

            case SummonDecoySpellEffect:
                return action with
                {
                    Lifetime = Value(effect, "lifetime"),
                    Range = Levels.Constant(Members.Field<float>(effect, "maxTargetDistance")),
                    Effects = Effects(Members.Field<List<SlotLeveledStatusEffect>>(effect, "characterEffects")),
                    Summons = new[]
                    {
                        new Summon
                        {
                            FromLevel = null,
                            Character = null,
                            Level = Levels.Of(Members.Field<SlotLeveledInt>(effect, "characterLevel")),
                            Health = Value(effect, "decoyHealth"),
                        },
                    },
                    SummonCount = Levels.Constant(1),
                };

            case RaiseDeadSpellEffect raise:
                return action with
                {
                    Range = Levels.Of(raise.targetDistance),
                    Lifetime = Value(effect, "lifetime"),
                    Effects = CoreEffect(effect),
                    CompanionLimit = CompanionLimit(effect),
                };

            case RaiseDeadAOESpellEffect:
                return action with
                {
                    Radius = Value(effect, "radius"),
                    Lifetime = Value(effect, "lifetime"),
                    Effects = CoreEffect(effect),
                    CompanionLimit = CompanionLimit(effect),
                };

            case IncreaseCompanionTimeSpellEffect increase:
                return action with
                {
                    Range = Levels.Of(increase.targetDistance),
                    AddedLifetime = Levels.Of(increase.lifetimeAddition),
                    AddedLifetimePerTargetLevel = Levels.Of(increase.lifetimeAdditionPerDeadLevel),
                };

            case SubTooltipSpellEffect text:
                return action with { Tooltip = Tooltips.Read(text.tooltip, spell.Spells) };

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

    public SpellAction Read(EnchantmentEffect effect, EnchantmentData enchantment)
    {
        WatchVariant(effect.GetType());
        var action = Empty(effect);
        switch (effect)
        {
            case StatusEffectEnchantmentEffect:
                return OnEvent(effect, action);

            case TriggerOnDamageEnchantmentEffect damaged:
                _run.LeftOut(
                    damaged.selectRandomStatusEffect, _owner, "TriggerOnDamageEnchantmentEffect.selectRandomStatusEffect");
                return action with
                {
                    Target = damaged.applyToAttacker ? ActionTarget.Target : ActionTarget.Self,
                    Chance = Levels.Of(damaged.successChance),
                    Damage = damaged.scaleDamageByIncomingDamage ? null : Levels.Of(damaged.damage),
                    DamageShare = damaged.scaleDamageByIncomingDamage ? Levels.Of(damaged.damage) : null,
                    MaxDamage = damaged.scaleDamageByIncomingDamage ? Levels.Of(damaged.maxDamage) : null,
                    DamageForm = damaged.damageForm.ToString(),
                    Effects = Effects(damaged.applyStatusEffects),
                };

            case KnockbackEnchantmentEffect knockback:
                return action with
                {
                    Target = ActionTarget.Target,
                    Chance = Levels.Of(knockback.successChance),
                    Knockback = Value(effect, "knockbackStrength"),
                };

            case TimedEnchantmentEffect:
                _run.LeftOut(true, _owner, "TimedEnchantmentEffect.enchantmentToApply");
                return action with { Target = ActionTarget.Self };

            case SubTooltipEnchantmentEffect text:
                return action with { Tooltip = Tooltips.Read(_run, text.tooltip, enchantment.effects, _owner) };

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

    private SpellAction Projectile(ProjectileSpellEffect projectile, SpellAction action)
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

    /// <summary>`BeginSpellCastGroup` sets no limit for a cap of 0, and only companions count.</summary>
    private static int? CompanionLimit(object effect)
    {
        var cap = Members.Field<int>(effect, "companionCap");
        return Members.Field<bool>(effect, "makeCompanion") && cap > 0 ? cap : null;
    }

    /// <summary>
    /// `StatusEffectEnchantmentEffect` rolls its chance and reads its target only for damage. Every other
    /// event gives the effect to the wearer for as long as it holds.
    /// </summary>
    private SpellAction OnEvent(EnchantmentEffect effect, SpellAction action)
    {
        var trigger = Members.Field<Enum>(effect, "triggerEvent").ToString();
        var onDamage = trigger == "OnDamage";
        return action with
        {
            Trigger = trigger,
            Target = onDamage && Members.Field<Enum>(effect, "target").ToString() == "Target"
                ? ActionTarget.Target
                : ActionTarget.Self,
            Chance = onDamage ? Value(effect, "successChance") : null,
            ProjectileChance = onDamage ? Value(effect, "successChanceProjectile") : null,
            Effects = Effects(Members.Field<SlotLeveledStatusEffect?>(effect, "statusEffect")),
        };
    }

    /// <summary>`SpawnPrefabSpellEffect` puts an object into the world, and the object holds what it does.</summary>
    private SpellAction Prefab(SpellEffect effect, SpellAction action)
    {
        var triggers = Triggers(Members.Field<List<GameObject?>>(effect, "prefabsToSpawn"));
        _run.LeftOut(triggers.Count > 1, _owner, "SpawnPrefabSpellEffect.prefabsToSpawn with several triggers");
        if (triggers.Count != 1) return action;
        var touch = TouchOf(triggers[0]);
        return action with
        {
            Damage = touch.Damage,
            DamageType = touch.DamageType,
            DamageForm = touch.DamageForm,
            Effects = touch.Effects,
        };
    }

    /// <summary>What hurts whoever touches the things that an effect puts around its bearer.</summary>
    public IEnumerable<Touch> Touches(SpawnPrefabOnSelfEffect effect)
    {
        var prefabs = Members.Field<List<GameObject?>>(effect, "prefabsToSpawn");
        _run.LeftOut(
            prefabs.Count > 1 && Members.Field<Enum>(effect, "selectionMode").ToString() != "AllAtOnce",
            _owner, "SpawnPrefabOnSelfEffect.selectionMode");
        var own = OwnDamage(effect);
        foreach (var trigger in Triggers(prefabs))
        {
            var touch = TouchOf(trigger);
            // `SpawnPrefab` looks for the trigger only at the top of the object.
            if (own is { } given && prefabs.Contains(trigger.gameObject))
            {
                yield return touch with
                {
                    Damage = Levels.Of(given.Damage, 0),
                    Chance = Levels.Constant(trigger.statusEffectChance),
                    Effects = Present(given.Effects.Select(status => Levels.Effect(_run, status, 0, 0, _owner, Member(effect)))),
                };
                continue;
            }

            _run.LeftOut(
                trigger.applyLeveledDamage && !Members.Field<bool>(effect, "applyLevel"), _owner, "SpawnPrefabOnSelfEffect.applyLevel");
            yield return touch;
        }
    }

    /// <summary>What the effect gives its things in place of their own damage. Null when it leaves them as they are.</summary>
    private static (LeveledFloat Damage, IReadOnlyList<LeveledLeveledStatusEffect> Effects)? OwnDamage(SpawnPrefabOnSelfEffect effect) =>
        Members.Field<bool>(effect, "damageTrigger")
            ? (Members.Field<LeveledFloat>(effect, "triggerDamage"), Members.Field<List<LeveledLeveledStatusEffect>>(effect, "triggerStatusEffects"))
            : null;

    private static List<DamageTrigger> Triggers(IEnumerable<GameObject?> prefabs) => prefabs
        .Where(prefab => prefab != null)
        .SelectMany(prefab => prefab!.GetComponentsInChildren<DamageTrigger>(includeInactive: true)).ToList();

    private Touch TouchOf(DamageTrigger trigger)
    {
        var slot = Members.Field<int>(trigger, "levelSlot");
        var byLevel = trigger.applyLeveledDamage;
        return new Touch
        {
            Damage = byLevel ? Levels.Of(trigger.leveledDamage, slot) : Levels.Constant(trigger.damage),
            DamageForm = trigger.damageForm.ToString(),
            DamageType = trigger.damageType == null ? null : Values.Text(trigger.damageType.damageName),
            Pause = trigger.allowRedamage ? null : trigger.redamageTimer,
            Chance = byLevel ? Levels.Of(trigger.leveledStatusEffectChance, slot) : Levels.Constant(trigger.statusEffectChance),
            Effects = Present(trigger.statusEffects.Select(Fixed).Concat(byLevel
                ? trigger.leveledStatusEffects.Select(status => Levels.Effect(_run, status, slot, slot, _owner, "DamageTrigger.leveledStatusEffects"))
                : Array.Empty<LeveledEffect?>())),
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

    private static SpellAction Empty(object effect) => new()
    {
        GameClass = effect.GetType().Name,
        Trigger = null,
        Target = null,
        Chance = null,
        ProjectileChance = null,
        Damage = null,
        DamageShare = null,
        MaxDamage = null,
        HeavyDamageMultiplier = null,
        DamageType = null,
        DamageForm = null,
        Projectiles = null,
        EachProjectile = null,
        Radius = null,
        Range = null,
        MaxTargetLevel = null,
        Lifetime = null,
        LifetimeMultiplier = null,
        AddedLifetime = null,
        AddedLifetimePerTargetLevel = null,
        Crafts = Array.Empty<Craft>(),
        Knockback = null,
        Effects = Array.Empty<LeveledEffect>(),
        Summons = Array.Empty<Summon>(),
        SummonCount = null,
        CompanionLimit = null,
        Tooltip = null,
    };

    private static LeveledValue Value(object effect, string field) =>
        Levels.Of(Members.Field<SlotLeveledFloat>(effect, field));

    private static string? DamageType(object effect, string field)
    {
        var type = Members.Field<global::Ardenfall.DamageType?>(effect, field);
        return type == null ? null : Values.Text(type.damageName);
    }

    private IReadOnlyList<LeveledEffect> Effects(SlotLeveledStatusEffect? effect) => Effects(new[] { effect });

    private IReadOnlyList<LeveledEffect> Effects(IEnumerable<SlotLeveledStatusEffect?> effects) =>
        Present(effects.Select(effect => Levels.Effect(_run, effect, _owner, "SlotLeveledStatusEffect.statusEffect")));

    private static IReadOnlyList<TRow> Present<TRow>(IEnumerable<TRow?> rows)
        where TRow : class =>
        rows.Where(row => row != null).Select(row => row!).ToList();

    /// <summary>An empty entry is a problem, because null stands for a copy of the caster.</summary>
    private Summon? Creature(CharacterData? character, int? fromLevel, LeveledValue level, object effect)
    {
        if (character == null)
        {
            _run.Report(ProblemKind.ReadFailed, _owner, $"{Member(effect)}.charactersToSpawn", "An entry is empty.");
            return null;
        }

        return _run.Ref(character, _owner, Member(effect)) is { } reference
            ? new Summon { FromLevel = fromLevel, Character = reference, Level = level, Health = null }
            : null;
    }

    /// <summary>The effect that every creature of the spell gets, at the spell's level and without an end.</summary>
    private IReadOnlyList<LeveledEffect> CoreEffect(object effect)
    {
        var core = Members.Field<StatusEffectData?>(effect, "coreStatusEffect");
        if (_run.Ref(core, _owner, $"{effect.GetType().Name}.coreStatusEffect") is not { } reference)
            return Array.Empty<LeveledEffect>();
        return new[]
        {
            new LeveledEffect
            {
                Effect = reference,
                Level = Levels.Of(new LeveledFloat(0, 1)),
                Lifetime = Levels.Constant(-1),
                Stacking = Values.Stacking(new StatusEffectData.StackMode()),
            },
        };
    }

    private static string Member(object effect) => effect.GetType().Name;
}

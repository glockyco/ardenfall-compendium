using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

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

    public SpellAction Read(SpellEffect effect, SpellData spell)
    {
        var action = Empty(effect);
        switch (effect)
        {
            case SelfStatusEffectSpellEffect:
                return action with
                {
                    Target = ActionTarget.Self,
                    Effects = Effects(Members.Field<SlotLeveledStatusEffect?>(effect, "statusEffect")),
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
                var heavy = Members.Field<float>(effect, "hardAttackDamageMultiplier");
                return action with
                {
                    Damage = Value(effect, "damage"),
                    // `ProjectileSpellEffect.OnSpellHit` skips a factor that isn't positive.
                    HeavyDamageMultiplier = heavy > 0 ? heavy : null,
                    DamageType = DamageType(effect, "damageType"),
                    DamageForm = global::Ardenfall.DamageForm.magic.ToString(),
                    Projectiles = Members.Field<bool>(effect, "enableMultiProjectile")
                        ? Levels.Of(Members.Field<SlotLeveledInt>(effect, "multiProjectileCount"))
                        : Levels.Constant(1),
                    Radius = Value(effect, "areaOfEffect"),
                    Effects = Effects(projectile.EffectsOnHit),
                };

            case AOESpellEffect:
                return action with
                {
                    Damage = Value(effect, "applyDamage"),
                    DamageType = DamageType(effect, "applyDamageType"),
                    DamageForm = Members.Field<DamageForm>(effect, "applyDamageForm").ToString(),
                    Radius = Value(effect, "effectRadius"),
                    Effects = Effects(Members.Field<SlotLeveledStatusEffect?>(effect, "aoeEffect")),
                };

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

            case TrapSpellEffect:
                return action with
                {
                    // `TrapSpellEffect.ForceCast` passes the level in slot 0 to both values, whatever their slots.
                    Effects = Present(Members.Field<List<SlotLeveledStatusEffect>>(effect, "triggerStatusEffects")
                        .Select(status => Levels.Effect(_run, status, 0, 0, _owner, Member(effect)))),
                    Triggers = Triggers(Members.Field<List<LeveledLeveledSpellData>>(effect, "triggerSpells"), effect),
                };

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
                return action with { Range = Levels.Of(increase.targetDistance) };

            case SubTooltipSpellEffect text:
                return action with { Tooltip = Tooltips.Read(text.tooltip, spell.Spells) };

            default:
                return action;
        }
    }

    public SpellAction Read(EnchantmentEffect effect, EnchantmentData enchantment)
    {
        var action = Empty(effect);
        switch (effect)
        {
            case StatusEffectEnchantmentEffect:
                return OnEvent(effect, action);

            case ConditionalStatusEffectEnchantmentEffect:
                return action with
                {
                    Target = ActionTarget.Self,
                    Effects = Effects(Members.Field<SlotLeveledStatusEffect?>(effect, "statusEffect")),
                };

            case TriggerOnDamageEnchantmentEffect damaged:
                return action with
                {
                    Target = damaged.applyToAttacker ? ActionTarget.Target : ActionTarget.Self,
                    Chance = Levels.Of(damaged.successChance),
                    Damage = damaged.scaleDamageByIncomingDamage ? null : Levels.Of(damaged.damage),
                    DamageShare = damaged.scaleDamageByIncomingDamage ? Levels.Of(damaged.damage) : null,
                    MaxDamage = damaged.scaleDamageByIncomingDamage ? Levels.Of(damaged.maxDamage) : null,
                    DamageForm = damaged.damageForm.ToString(),
                    Effects = Effects(damaged.applyStatusEffects),
                    DrawsOneEffect = damaged.selectRandomStatusEffect,
                };

            case TriggerOnKillEnchantmentEffect killed:
                return action with { Target = ActionTarget.Self, Effects = Effects(killed.applyStatusEffects) };

            case KnockbackEnchantmentEffect knockback:
                return action with { Target = ActionTarget.Target, Chance = Levels.Of(knockback.successChance) };

            case TimedEnchantmentEffect:
                return action with { Target = ActionTarget.Self, Triggers = Timed(effect) };

            case SubTooltipEnchantmentEffect text:
                return action with { Tooltip = Tooltips.Read(_run, text.tooltip, enchantment.effects, _owner) };

            default:
                return action;
        }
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
        Radius = null,
        Range = null,
        MaxTargetLevel = null,
        Lifetime = null,
        LifetimeMultiplier = null,
        Effects = Array.Empty<LeveledEffect>(),
        DrawsOneEffect = false,
        Summons = Array.Empty<Summon>(),
        SummonCount = null,
        CompanionLimit = null,
        Triggers = Array.Empty<TriggeredRef>(),
        Tooltip = null,
    };

    private static LeveledValue Value(object effect, string field) =>
        Levels.Of(Members.Field<SlotLeveledFloat>(effect, field));

    private static string? DamageType(object effect, string field)
    {
        var type = Members.Field<global::Ardenfall.DamageType?>(effect, field);
        return type == null ? null : Values.Text(type.damageName);
    }

    /// <summary>`BeginSpellCastGroup` sets no limit for a cap of 0, and only companions count.</summary>
    private static int? CompanionLimit(object effect)
    {
        var cap = Members.Field<int>(effect, "companionCap");
        return Members.Field<bool>(effect, "makeCompanion") && cap > 0 ? cap : null;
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
            ? new Summon { FromLevel = fromLevel, Character = reference, Level = level }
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

    private IReadOnlyList<TriggeredRef> Triggers(IEnumerable<LeveledLeveledSpellData> spells, object effect)
    {
        var triggers = new List<TriggeredRef>();
        foreach (var spell in spells)
        {
            if (_run.Ref(spell.spellData, _owner, Member(effect)) is not { } reference) continue;
            triggers.Add(new TriggeredRef
            {
                Ref = reference,
                Levels = new[]
                {
                    Levels.Of(spell.level), Levels.Of(spell.level2), Levels.Of(spell.level3), Levels.Of(spell.level4),
                },
            });
        }

        return triggers;
    }

    // `TimedEnchantmentEffect.Init` sets the first level and leaves the other three at 0.
    private IReadOnlyList<TriggeredRef> Timed(EnchantmentEffect effect)
    {
        var enchantment = Members.Field<EnchantmentData?>(effect, "enchantmentToApply");
        if (_run.Ref(enchantment, _owner, Member(effect)) is not { } reference) return Array.Empty<TriggeredRef>();
        return new[]
        {
            new TriggeredRef
            {
                Ref = reference,
                Levels = new[]
                {
                    Value(effect, "enchantmentLevel"), Levels.Constant(0), Levels.Constant(0), Levels.Constant(0),
                },
            },
        };
    }

    private static string Member(object effect) => effect.GetType().Name;
}

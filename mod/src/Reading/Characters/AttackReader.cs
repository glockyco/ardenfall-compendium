using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>The attacks of a character, with the numbers that each attack class uses.</summary>
public static class AttackReader
{
    public static IReadOnlyList<Attack> Read(ReadingRun run, CharacterData data, CharacterRace? race, Ref owner)
    {
        var attacks = new List<Attack>();
        foreach (var container in data.attacks.Get())
        {
            if (container != null && container.attack != null)
                attacks.Add(Read(run, container, race, owner));
        }

        return attacks;
    }

    public static string? DamageTypeName(DamageType? type) => type == null ? null : Values.Text(type.damageName);

    private static Attack Read(ReadingRun run, CharacterAttackContainer container, CharacterRace? race, Ref owner)
    {
        var attack = container.attack;
        var empty = new Attack
        {
            AssetName = attack.name,
            GameClass = attack.GetType().Name,
            // `SortedAttackAIPackage` ignores the chance of every other class.
            Chance = attack.SupportsChance() ? container.chance : null,
            DamageMultiplier = null,
            FixedDamage = null,
            DamageType = null,
            DamageForm = null,
            PierceChance = null,
            PiercePercent = null,
            StunChance = null,
            Range = null,
            CanBlock = null,
            CanParry = null,
            Hits = null,
            Effects = Array.Empty<AttackEffect>(),
            OwnEffects = Array.Empty<AttackEffect>(),
            Spell = null,
        };
        switch (attack)
        {
            case SimpleDamageAttack simple:
                return empty with
                {
                    DamageMultiplier = simple.damageMultiplier,
                    DamageType = DamageTypeName(simple.damageType),
                    DamageForm = simple.damageForm.ToString(),
                    PierceChance = simple.pierceArmorChance,
                    PiercePercent = simple.pierceArmorPercent,
                    StunChance = simple.stunChance,
                    Range = race == null ? null : simple.targetDistance * race.aiScale.Get(),
                    CanBlock = simple.allowBlock,
                    CanParry = simple.allowParry,
                    Hits = 1 + simple.additionalAttacks.Count,
                    Effects = Effects(run, simple.applyEffectsOnTarget, owner),
                };
            case SimpleProjectileAttack projectile:
                return empty with
                {
                    DamageMultiplier = projectile.damageMultiplier,
                    DamageType = DamageTypeName(projectile.damageType),
                    DamageForm = projectile.damageForm.ToString(),
                    Range = projectile.maxDistance,
                    CanBlock = projectile.allowBlock != DamageContext.BlockInfo.NoBlock,
                    CanParry = false,
                    Hits = Math.Max(1, projectile.projectileCount) * Math.Max(1, projectile.duplicateCount),
                    Effects = Effects(run, projectile.applyEffectsOnTarget, owner),
                };
            case RushAttack rush:
                return Plain(run, empty, CharacterRows.Private<CharacterAIUtility.AIDamage>(rush, "aiDamage"), owner) with
                {
                    Range = CharacterRows.Private<float>(rush, "maxDistance"),
                };
            case ImprovedRushAttack rush:
                return Plain(run, empty, CharacterRows.Private<CharacterAIUtility.AIDamage>(rush, "aiDamage"), owner) with
                {
                    Range = CharacterRows.Private<float>(rush, "maxAttackDistance"),
                };
            case LeapToPointAttack leap:
                return (leap.enableDamage ? Plain(run, empty, leap.damage, owner) : empty) with
                {
                    Range = leap.targetMaxDistance,
                };
            case TeleportAttack teleport:
                return (teleport.damageOnTeleport ? Plain(run, empty, teleport.damage, owner) : empty) with
                {
                    Range = teleport.targetMaxDistance,
                };
            case AOEAttack area:
                var damages = area.applyDamage > 0f;
                return empty with
                {
                    FixedDamage = damages ? area.applyDamage : null,
                    DamageForm = damages ? area.applyDamageForm.ToString() : null,
                    Range = area.effectRadius,
                    CanBlock = damages ? false : null,
                    CanParry = damages ? false : null,
                    Effects = Effects(run, new[] { area.applyEffect }, owner),
                    Spell = run.Ref(area.castSpell?.spellData, owner, "AOEAttack.castSpell"),
                };
            case EmoteAttack emote:
                return empty with { OwnEffects = Effects(run, emote.statusEffects, owner) };
            // These use an item, move, call for help or only show something.
            case MeleeAttack or RangedWeaponAttack or QuickUseAttack or QuickUseRangedAttack or DrinkPotionAttack
                or AlarmBellAttack or DodgeAttack or SpawnAttack or ActionListAttack:
                return empty;
            default:
                run.Report(ProblemKind.ReadFailed, owner, "CharacterData.attacks",
                    $"No reader for the attack class {attack.GetType().FullName}");
                return empty;
        }
    }

    /// <summary>`CharacterAIUtility.DamageTarget` without a context: physical, and no weapon stops it.</summary>
    private static Attack Plain(ReadingRun run, Attack attack, CharacterAIUtility.AIDamage damage, Ref owner) =>
        attack with
        {
            DamageMultiplier = damage.damageMultiplier,
            DamageForm = nameof(DamageForm.physical),
            CanBlock = false,
            CanParry = false,
            Effects = Effects(run, damage.applyEffects, owner),
        };

    private static IReadOnlyList<AttackEffect> Effects(
        ReadingRun run, IEnumerable<LeveledLeveledStatusEffect?>? effects, Ref owner) =>
        (effects ?? Enumerable.Empty<LeveledLeveledStatusEffect?>())
        .Where(effect => effect != null)
        .Select(effect => Effect(
            run, effect!.StatusEffect, ByLevel(effect.Level), ByLevel(effect.Lifetime), effect.StackMode, owner))
        .OfType<AttackEffect>()
        .ToList();

    private static IReadOnlyList<AttackEffect> Effects(
        ReadingRun run, IEnumerable<LeveledStatusEffect?>? effects, Ref owner) =>
        (effects ?? Enumerable.Empty<LeveledStatusEffect?>())
        .Where(effect => effect != null)
        .Select(effect => Effect(
            run, effect!.StatusEffect, Constant(effect.Level), Constant(effect.Lifetime), effect.StackMode, owner))
        .OfType<AttackEffect>()
        .ToList();

    private static AttackEffect? Effect(
        ReadingRun run, StatusEffectData? effect, ByLevel level, ByLevel lifetime,
        StatusEffectData.StackMode stacking, Ref owner) =>
        run.Ref(effect, owner, "CharacterAttack effects") is { } reference
            ? new AttackEffect
            {
                Effect = reference,
                Level = level,
                Lifetime = lifetime,
                Stacking = Values.Stacking(stacking),
            }
            : null;

    private static ByLevel ByLevel(LeveledFloat value) => new() { Base = value.baseValue, PerLevel = value.perLevel };

    private static ByLevel Constant(float value) => new() { Base = value, PerLevel = 0 };
}

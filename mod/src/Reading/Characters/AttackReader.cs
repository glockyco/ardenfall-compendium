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

    /// <summary>`Shoot` and `Update` treat a count of 0 like 1.</summary>
    public static Shots ShotsOf(SimpleProjectileAttack attack) => new()
    {
        Volley = Math.Max(1, attack.projectileCount),
        Apart = attack.spread,
        Volleys = Math.Max(1, attack.duplicateCount),
        Delay = attack.duplicateDelay,
        EachHurts = attack.damageMultipleTimes,
    };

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
            DamageType = null,
            DamageForm = null,
            PierceChance = null,
            PiercePercent = null,
            StunChance = null,
            Range = null,
            Block = null,
            CanParry = null,
            Hits = null,
            Shots = null,
            Effects = Array.Empty<AttackEffect>(),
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
                    PiercePercent = ThisGame.PiercePercent(simple),
                    StunChance = simple.stunChance,
                    Range = race == null ? null : simple.targetDistance * race.aiScale.Get(),
                    Block = simple.allowBlock ? Blocking.Everybody : Blocking.Nobody,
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
                    Block = BlockOf(projectile.allowBlock),
                    CanParry = false,
                    Shots = ShotsOf(projectile),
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
                run.LeftOut(area.applyDamage > 0f, owner, "AOEAttack.applyDamage");
                run.LeftOut(area.castSpell?.spellData != null, owner, "AOEAttack.castSpell");
                return empty with
                {
                    Range = area.effectRadius,
                    Effects = Effects(run, new[] { area.applyEffect }, owner),
                };
            case EmoteAttack emote:
                run.LeftOut(emote.statusEffects.Length > 0, owner, "EmoteAttack.statusEffects");
                return empty;
            // These use an item, move, call for help or only show something.
            case var _ when ThisGame.IsCallForHelp(attack):
            case MeleeAttack or RangedWeaponAttack or QuickUseAttack or QuickUseRangedAttack or DrinkPotionAttack
                or DodgeAttack or SpawnAttack or ActionListAttack:
                return empty;
            default:
                run.Report(ProblemKind.ReadFailed, owner, "CharacterData.attacks",
                    $"No reader for the attack class {attack.GetType().FullName}");
                return empty;
        }
    }

    /// <summary>`MeleeItem.GetParryLevel`, and `MeleeEffect` for the perk.</summary>
    private static Blocking BlockOf(DamageContext.BlockInfo info) => info switch
    {
        DamageContext.BlockInfo.NoBlock => Blocking.Nobody,
        DamageContext.BlockInfo.CanBlockProjectile => Blocking.WithPerk,
        DamageContext.BlockInfo.CanBlockAlways => Blocking.Everybody,
        _ => throw new ArgumentOutOfRangeException(nameof(info), info, "The game has a new way to block."),
    };

    /// <summary>`CharacterAIUtility.DamageTarget` without a context: physical, and no weapon stops it.</summary>
    private static Attack Plain(ReadingRun run, Attack attack, CharacterAIUtility.AIDamage damage, Ref owner) =>
        attack with
        {
            DamageMultiplier = damage.damageMultiplier,
            DamageForm = nameof(DamageForm.physical),
            Block = Blocking.Nobody,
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

    public static IReadOnlyList<AttackEffect> Effects(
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

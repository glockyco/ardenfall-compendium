using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Animation;
using Ardenfall.Item;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Reads every item, including those that only others inherit from. `Get` resolves an inherited value.
/// </summary>
public sealed class ItemsReader : IReader<Contract.Item>
{
    public IEnumerable<Contract.Item> Read(ReadingRun run)
    {
        var stats = GameAssets.All<StatType>().ToLookup(stat => stat.Asset.id, stat => stat.Asset);
        return AssetRows.Read<ItemData, Contract.Item>(
            run, (data, self) => new ItemReading(run, stats, data, self).Read());
    }
}

internal sealed partial class ItemReading
{
    private readonly ReadingRun _run;
    private readonly ILookup<string, StatType> _stats;
    private readonly ItemData _data;
    private readonly Ref _self;

    /// <summary>An item as it lies in an inventory. Creating it sets only its own fields.</summary>
    private readonly BaseItem _instance;

    public ItemReading(ReadingRun run, ILookup<string, StatType> stats, ItemData data, Ref self)
    {
        _run = run;
        _stats = stats;
        _data = data;
        _self = self;
        _instance = ItemData.CreateItemInstance(data);
    }

    public Contract.Item Read()
    {
        // Taking such an item would be no theft, whoever owns the place.
        _run.LeftOut(_data.cannotBeOwned.Get(), _self, "ItemData.cannotBeOwned");
        return new Contract.Item
        {
            Id = _self.Id,
            AssetName = _data.name,
            GameClass = _data.GetType().Name,
            Parent = _run.Ref(_data.parent, _self, "ItemData.parent"),
            Name = Values.Text(_data.itemName.Get()),
            Description = Values.Text(_data.description.Get()),
            Icon = _run.Icon(_instance.GetIcon(), IconTint()),
            Category = _run.Ref(_data.category.Get(), _self, "ItemData.category"),
            Tags = _run.Refs(_data.tags.Get(), _self, "ItemData.tags"),
            Value = _data.moneyValue.Get(),
            Weight = _data.weight.Get(),
            Stackable = _data.stackable.Get(),
            Hidden = _data.hideInGUI.Get(),
            QuestItem = _data.questItem.Get(),
            Illegal = _data.isIllegal.Get(),
            NotLootableChance = _data.notLootableChance.Get(),
            Equipment = IsEquipment() ? Equipment((EquipItemData)_data, (EquipItem)_instance) : null,
            Weapon = IsEquipment() ? Weapon() : null,
            Armor = _data is ArmorItemData armor ? Armor(armor) : null,
            Spell = Spell(),
            Potion = _data is ThrowingPotionData potion ? Potion(potion) : null,
            ConsumeEffects = _data is ConsumableItemData consumable
                ? Values.Applied(_run, consumable.statusEffects.Get(), _self, "ConsumableItemData.statusEffects")
                : Array.Empty<AppliedEffect>(),
            Book = _data is NoteItemData note ? Book(note) : null,
            RepairKit = _data is RepairKitItemData kit ? RepairKit(kit) : null,
            TeachesRecipe = _data is PotionRecipeItemData recipe
                ? _run.Ref(recipe.recipe.Get(), _self, "PotionRecipeItemData.recipe")
                : null,
        };
    }

    // `GetIconColor` throws for the slates and staves without a spell that others inherit from.
    private Color? IconTint() => _data switch
    {
        SlateSpellItemData slate when !HasSpell(slate.spellData) => null,
        _ when IsStaveWithoutSpell() => null,
        _ => _instance.GetIconColor(),
    };

    private static bool HasSpell(LeveledSpellDataParameter spell) =>
        spell.Get() is { } leveled && leveled.spellData != null;

    private Equipment Equipment(EquipItemData data, EquipItem item)
    {
        var skill = data.statType.Get();
        if (skill == null) skill = SkillOfStave();
        return new Equipment
        {
            Slots = item.GetSlots().Select(slot => slot.ToString()).ToList(),
            UsesAllSlots = item.UseMultipleSlots(),
            TwoHanded = data is PrimaryHandItemData hand && hand.twoHanded.Get(),
            Skill = _run.Ref(skill, _self, "EquipItemData.statType"),
            MinimumSkill = skill == null ? null : data.minimumSkill.Get(),
            Durability = Durability(),
            Enchantments = Enchantments(data.enchantments.Get(), "EquipItemData.enchantments"),
            BuiltInEnchantments = Enchantments(data.builtInEnchantments.Get(), "EquipItemData.builtInEnchantments"),
            EnchantedCost = EnchantedCost(data),
        };
    }

    private int? Durability() =>
        _instance is IItemDurability durable && DurabilityUtility.HasDurability(durable.MaxDurability)
            ? durable.MaxDurability
            : null;

    private IReadOnlyList<ItemEnchantment> Enchantments(IEnumerable<LeveledEnchantmentData> enchantments, string member)
    {
        var rows = new List<ItemEnchantment>();
        foreach (var enchantment in enchantments)
        {
            if (_run.Ref(enchantment.enchantment, _self, member) is not { } reference) continue;
            rows.Add(new ItemEnchantment
            {
                Enchantment = new LeveledRef { Ref = reference, Levels = Levels.Of(enchantment) },
                Hidden = enchantment.hidden,
                ChangesName = ChangesName(enchantment),
            });
        }

        return rows;
    }

    private static readonly HiddenField<MeleeHandStateHandler, float> ParryWindow = new("parryWindowTime");

    private Weapon? Weapon()
    {
        _run.LeftOut(_data is MeleeItemData { stealthStunChance: var stun } && stun.Get() > 0f, _self, "MeleeItemData.stealthStunChance");
        return ReadWeapon();
    }

    private Weapon? ReadWeapon() => _data switch
    {
        MeleeItemData melee => new Weapon
        {
            Kind = WeaponKind.Melee,
            Damage = melee.damage.Get(),
            Attribute = _run.Ref(melee.attributeType.Get(), _self, "MeleeItemData.attributeType"),
            HeavyAttackMultiplier = melee.hardAttackDamMult.Get(),
            CriticalChance = melee.criticalHitChance.Get(),
            CriticalMultiplier = melee.critDamageMult.Get(),
            StunChance = melee.stunChance.Get(),
            StealthMultiplier = melee.stealthHitMultiplier.Get(),
            BleedChance = melee.bleedChance.Get(),
            BleedMultiplier = melee.bleedMultiplier.Get(),
            BleedEffect = Bleed(melee.bleedStatusEffect.Get()),
            PierceChance = melee.pierceChance.Get(),
            PiercePercent = PiercePercent(melee),
            StaggerMultiplier = StaggerMultiplier(melee),
            Knockback = melee.knockbackStrength.Get(),
            HeavyKnockback = melee.knockbackStrengthHard.Get(),
            SpeedMultiplier = melee.animationSpeedMultiplier.Get(),
            CanBlock = melee.canBlock.Get(),
            CanParry = melee.canParry.Get(),
            BlockStaminaMultiplier = melee.blockStaminaMultiplier.Get(),
            QuickAttackStaminaMultiplier = melee.quickAttackStaminaMultiplier.Get(),
            HeavyAttackStaminaMultiplier = melee.hardAttackStaminaMultiplier.Get(),
            AimingSpeedMultiplier = melee.aimMoveSpeedMult.Get(),
            ParrySeconds = melee.handStateHander.Get() is MeleeHandStateHandler hands && hands != null ? ParryWindow.Of(hands) : null,
            FalloffDistance = null,
            Falloff = null,
            RecoverChance = null,
            StaysInTargetChance = null,
        },
        BowItemData bow => new Weapon
        {
            Kind = WeaponKind.Bow,
            Damage = bow.damage.Get(),
            Attribute = FixedAttribute(),
            HeavyAttackMultiplier = null,
            CriticalChance = bow.criticalHitChance.Get(),
            CriticalMultiplier = bow.critDamageMult.Get(),
            StunChance = bow.stunChance.Get(),
            StealthMultiplier = bow.stealthHitMultiplier.Get(),
            BleedChance = bow.bleedChance.Get(),
            BleedMultiplier = bow.bleedMultiplier.Get(),
            BleedEffect = Bleed(bow.bleedStatusEffect.Get()),
            PierceChance = null,
            PiercePercent = null,
            StaggerMultiplier = StaggerMultiplier(bow),
            Knockback = null,
            HeavyKnockback = null,
            SpeedMultiplier = bow.animationSpeedMultiplier.Get(),
            CanBlock = null,
            CanParry = null,
            BlockStaminaMultiplier = null,
            QuickAttackStaminaMultiplier = null,
            HeavyAttackStaminaMultiplier = null,
            AimingSpeedMultiplier = bow.aimMoveSpeedMult.Get(),
            ParrySeconds = null,
            FalloffDistance = bow.damageFalloffDistance.Get(),
            Falloff = bow.damageFalloff.Get(),
            RecoverChance = null,
            StaysInTargetChance = null,
        },
        ArrowItemData arrow => new Weapon
        {
            Kind = WeaponKind.Arrow,
            Damage = arrow.damage.Get(),
            Attribute = FixedAttribute(),
            HeavyAttackMultiplier = null,
            CriticalChance = null,
            CriticalMultiplier = null,
            StunChance = null,
            StealthMultiplier = null,
            BleedChance = null,
            BleedMultiplier = null,
            BleedEffect = null,
            PierceChance = null,
            PiercePercent = null,
            StaggerMultiplier = null,
            Knockback = arrow.projectileSettings.Get()?.knockbackForce,
            HeavyKnockback = null,
            SpeedMultiplier = null,
            CanBlock = null,
            CanParry = null,
            BlockStaminaMultiplier = null,
            QuickAttackStaminaMultiplier = null,
            HeavyAttackStaminaMultiplier = null,
            AimingSpeedMultiplier = null,
            ParrySeconds = null,
            FalloffDistance = null,
            Falloff = null,
            RecoverChance = Recover(arrow.spawnVisualOnHitStatic, arrow.respawnItemPickupChance),
            StaysInTargetChance = arrow.addItemToInventoryChance.Get() / 100f,
        },
        ThrowingItemData thrown => new Weapon
        {
            Kind = WeaponKind.Thrown,
            Damage = thrown.damage.Get(),
            Attribute = FixedAttribute(),
            HeavyAttackMultiplier = null,
            CriticalChance = thrown.critChance.Get(),
            CriticalMultiplier = thrown.critDamageMult.Get(),
            StunChance = thrown.stunChance.Get(),
            StealthMultiplier = thrown.stealthHitMultiplier.Get(),
            BleedChance = thrown.bleedChance.Get(),
            BleedMultiplier = thrown.bleedMultiplier.Get(),
            BleedEffect = Bleed(thrown.bleedStatusEffect.Get()),
            PierceChance = PierceChance(thrown),
            PiercePercent = PiercePercent(thrown),
            StaggerMultiplier = null,
            Knockback = thrown.missileSettings.Get()?.knockbackForce,
            HeavyKnockback = null,
            SpeedMultiplier = thrown.animationSpeedMultiplier.Get(),
            CanBlock = null,
            CanParry = null,
            BlockStaminaMultiplier = null,
            QuickAttackStaminaMultiplier = null,
            HeavyAttackStaminaMultiplier = null,
            AimingSpeedMultiplier = null,
            ParrySeconds = null,
            FalloffDistance = thrown.damageFalloffDistance.Get(),
            Falloff = thrown.damageFalloff.Get(),
            RecoverChance = Recover(thrown.spawnVisualOnHitStatic, thrown.respawnItemPickupChance),
            StaysInTargetChance = thrown.addItemToInventoryChance.Get() / 100f,
        },
        _ => null,
    };

    private AppliedEffect? Bleed(LeveledStatusEffect? effect) =>
        Values.Applied(_run, effect, _self, "bleedStatusEffect");

    /// <summary>The attribute that the code of bows, arrows and thrown weapons names by its id.</summary>
    private Ref? FixedAttribute()
    {
        return _run.Ref(_stats[DamageAttributeId((EquipItem)_instance)].First(), _self, "EquipItem.ItemAttributeId");
    }

    // The assets hold percentages here, and `AttackTrigger` drops an item only where its model stays.
    private static double Recover(Parameter<bool> modelStays, Parameter<float> percent) =>
        modelStays.Get() ? percent.Get() / 100f : 0;

    private Potion Potion(ThrowingPotionData potion) => new()
    {
        Drinkable = potion.isDrinkingPotion.Get(),
        Effects = Values.Applied(_run, potion.areaOfEffect.Get(), _self, "ThrowingPotionData.areaOfEffect"),
        Radius = potion.areaOfEffectRange.Get(),
        Element = Element(potion),
    };

    private Book Book(NoteItemData note)
    {
        var file = note.noteTextContents.Get();
        var window = note.notePrefab.Get();
        var stat = note.gainStat.Get();
        return new Book
        {
            Text = Values.Text(BookText.Build(file == null ? null : file.text, note.noteContents.Get())),
            // `BookNoteStyle` never draws the image.
            ImageSha256 = window != null && window.GetComponent<PageNoteStyle>() != null
                ? _run.ImageSha256(Picture(note))
                : null,
            GainedStat = _run.Ref(stat, _self, "NoteItemData.gainStat"),
            GainedStatAmount = stat == null ? null : note.gainStatCount.Get(),
        };
    }

    private static RepairKit RepairKit(RepairKitItemData kit) => new()
    {
        AddedDurability = kit.repairAddAmount.Get(),
        AddedShare = kit.repairPercentageAmount.Get(),
        BaseMultiplier = kit.repairSkillAddAmount.Get(),
        SkillMultiplier = kit.repairSkillMultAmount.Get(),
        Uses = Uses(kit),
    };
}

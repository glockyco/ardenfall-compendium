using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

internal sealed partial class ItemReading
{
    /// <summary>The Demo derives potions, slates and scrolls from its weapons, but `CanEquip` refuses them.</summary>
    private bool IsEquipment()
    {
        if (_data is not EquipItemData equipment) return false;
        if (_data is not ThrowingPotionData && _data is not SlateSpellItemData) return true;
        if (IsStave()) return true;
        _run.LeftOut(
            equipment.enchantments.Get().Length > 0 || equipment.builtInEnchantments.Get().Count > 0,
            _self, "EquipItemData.enchantments of an item that nobody can equip");
        _run.LeftOut(_data is ThrowingPotionData potion && potion.damage.Get() != 0, _self, "ThrowingPotionData.damage");
        return false;
    }

    private bool IsStave() => _data is SlateSpellItemData spell && spell.spellItemType.Get() == SpellItemType.Stave;

    private bool IsStaveWithoutSpell() => false;

    /// <summary>`SlateSpellItem.GetMinimumStat` falls back to the skill of the spell.</summary>
    private StatType? SkillOfStave() =>
        _data is SlateSpellItemData stave && HasSpell(stave.spellData) ? stave.spellData.Get().spellData.statType : null;

    /// <summary>`BowItem.CalculateDamage` takes the strength, although `ItemAttributeId` names another attribute.</summary>
    private static string DamageAttributeId(EquipItem item) =>
        item is BowItem or ArrowItem ? CoreStats.strength : item.ItemAttributeId;

    private static int? EnchantedCost(EquipItemData data) => null;

    private static bool? ChangesName(LeveledEnchantmentData enchantment) => null;

    private static double? PiercePercent(MeleeItemData melee) => null;

    private static double? StaggerMultiplier(MeleeItemData melee) => null;

    private static double? StaggerMultiplier(BowItemData bow) => null;

    private static double? PierceChance(ThrowingItemData thrown) => thrown.pierceArmor.Get() ? 1 : 0;

    private static double? PiercePercent(ThrowingItemData thrown) => null;

    private static string? Element(ThrowingPotionData potion) => null;

    private static Sprite? Picture(NoteItemData note) => null;

    private static int? Uses(RepairKitItemData kit) => null;

    private static Armor Armor(ArmorItemData armor) => new()
    {
        PhysicalRating = armor.armorRating.Get(),
        MagicRating = null,
        AddedMana = null,
        Attribute = null,
    };

    /// <summary>In the Demo one class holds slates, scrolls and staves. Null for a template without a spell.</summary>
    private SpellItem? Spell()
    {
        if (_data is not SlateSpellItemData item || !HasSpell(item.spellData)) return null;
        var primary = item.spellData.Get();
        var level = primary.GetSecondaryLevel();
        var type = item.spellItemType.Get();
        _run.LeftOut(!IsStave() && Durability() != null, _self, "SlateSpellItemData.durabilityMax");
        _run.LeftOut(type == SpellItemType.Scroll && item.minimumSkill.Get() > 0, _self, "SlateSpellItemData.minimumSkill of a scroll");
        return new SpellItem
        {
            Kind = IsStave() ? SpellItemKind.Stave : SpellItemKind.Slate,
            Primary = Levels.Ref(_run, primary, _self, "SlateSpellItemData.spellData"),
            Secondary = Levels.Ref(_run, item.secondarySpellData.Get(), _self, "SlateSpellItemData.secondarySpellData"),
            // What `SpellInstance.TakeMana` takes.
            ManaCost = StatCalculations.CalculateManaCost(level, primary.spellData.manaCost, item.manaCostMultiplier.Get()),
            // A stave is in the hand. The others work only from a quick slot, which has a cooldown of its own.
            Cooldown = (IsStave() ? primary.spellData.castCooldown : primary.spellData.quickUseCooldown).GetValue(level),
            SlateType = IsStave() ? null : type.ToString(),
            MinimumSkill = type == SpellItemType.Slate ? item.minimumSkill.Get() : null,
        };
    }
}

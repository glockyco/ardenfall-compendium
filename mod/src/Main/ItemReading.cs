using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

internal sealed partial class ItemReading
{
    private bool IsEquipment() => _data is EquipItemData;

    private static string DamageAttributeId(EquipItem item) => item.ItemAttributeId;

    private bool IsStaveWithoutSpell() => _data is StaveSpellItemData stave && !HasSpell(stave.spellData);

    /// <summary>`StaveSpellItem.GetMinimumStat` falls back to the skill of the spell.</summary>
    private StatType? SkillOfStave() =>
        _data is StaveSpellItemData stave && HasSpell(stave.spellData) ? stave.spellData.Get().spellData.statType : null;

    private static int? EnchantedCost(EquipItemData data) => data.enchantedCost.Get();

    private static bool? ChangesName(LeveledEnchantmentData enchantment) => enchantment.modifyName;

    private static double? PiercePercent(MeleeItemData melee) => melee.piercePercent.Get();

    private static double? StaggerMultiplier(MeleeItemData melee) => melee.staggerMult.Get();

    private static double? StaggerMultiplier(BowItemData bow) => bow.staggerMult.Get();

    private static double? PierceChance(ThrowingItemData thrown) => thrown.pierceChance.Get();

    private static double? PiercePercent(ThrowingItemData thrown) => thrown.piercePercent.Get();

    private static string? Element(ThrowingPotionData potion) =>
        potion.areaOfEffectElement.Get() is { } element && element != null ? element.name : null;

    private static Sprite? Picture(NoteItemData note) => note.image.Get();

    private static int? Uses(RepairKitItemData kit) => kit.uses.Get();

    private Armor Armor(ArmorItemData armor) => new()
    {
        PhysicalRating = armor.armorRating.Get(),
        MagicRating = armor.magicArmorRating.Get(),
        AddedMana = armor.addMaxMana.Get(),
        Attribute = _run.Ref(armor.attribute.Get(), _self, "ArmorItemData.attribute"),
    };

    private SpellItem? Spell()
    {
        switch (_data)
        {
            case SlateSpellItemData slate:
                _run.LeftOut(Durability() != null, _self, "SlateSpellItemData.durabilityMax");
                return new SpellItem
                {
                    Kind = SpellItemKind.Slate,
                    Primary = Levels.Ref(_run, slate.spellData.Get(), _self, "SlateSpellItemData.spellData"),
                    Secondary = null,
                    ManaCost = slate.manaCost.Get(),
                    Cooldown = slate.cooldown.Get(),
                    SlateType = slate.spellItemType.Get().ToString(),
                    // `SlateSpellItem.GetMinimumStat` asks only for slates.
                    MinimumSkill = slate.spellItemType.Get() == SpellItemType.Slate ? slate.minimumSkill.Get() : null,
                };
            case StaveSpellItemData stave:
                return new SpellItem
                {
                    Kind = SpellItemKind.Stave,
                    Primary = Levels.Ref(_run, stave.spellData.Get(), _self, "StaveSpellItemData.spellData"),
                    Secondary = Levels.Ref(
                        _run, stave.secondarySpellData.Get(), _self, "StaveSpellItemData.secondarySpellData"),
                    ManaCost = stave.manaCost.Get(),
                    Cooldown = stave.cooldown.Get(),
                    SlateType = null,
                    MinimumSkill = null,
                };
            default:
                return null;
        }
    }
}

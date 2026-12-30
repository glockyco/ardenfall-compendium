using System.Collections.Generic;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal static partial class ThisGame
{
    public static readonly IReadOnlyList<Gap> Gaps = new[]
    {
        Differs<Snapshot>(nameof(Snapshot.Shops)),
        Differs<Snapshot>(nameof(Snapshot.Recipes)),
        Lacks<Snapshot>(nameof(Snapshot.RegionAreas)),
        Lacks<Snapshot>(nameof(Snapshot.CrimeRegions)),
        Lacks<Snapshot>(nameof(Snapshot.Encounters)),
        Lacks<Snapshot>(nameof(Snapshot.Knowledge)),
        Lacks<Snapshot>(nameof(Snapshot.Rumours)),

        Lacks<Equipment>(nameof(Equipment.EnchantedCost)),
        Lacks<ItemEnchantment>(nameof(ItemEnchantment.ChangesName)),
        Lacks<Weapon>(nameof(Weapon.PiercePercent)),
        Lacks<Weapon>(nameof(Weapon.StaggerMultiplier)),
        Lacks<Armor>(nameof(Armor.MagicRating)),
        Lacks<Armor>(nameof(Armor.AddedMana)),
        Lacks<Armor>(nameof(Armor.Attribute)),
        Lacks<Potion>(nameof(Potion.Element)),
        Lacks<Book>(nameof(Book.ImageSha256)),
        Lacks<RepairKit>(nameof(RepairKit.Uses)),
        Lacks<ItemTag>(nameof(ItemTag.TagType)),
        Differs<Stacking>(nameof(Stacking.Factor)),

        Lacks<LevelSlot>(nameof(LevelSlot.Name)),
        Differs<Tooltip>(nameof(Tooltip.Values)),
        Lacks<Enchantment>(nameof(Enchantment.ItemNamePattern)),

        Differs<CharacterFacts>(nameof(CharacterFacts.MaxHealth)),
        Differs<CharacterFacts>(nameof(CharacterFacts.SimpleDamage)),
        Lacks<CharacterFacts>(nameof(CharacterFacts.DamageMultiplierAgainstOthers)),
        Differs<CharacterFacts>(nameof(CharacterFacts.PhysicalThreshold)),
        Lacks<CharacterFacts>(nameof(CharacterFacts.MagicThreshold)),
        Lacks<CharacterFacts>(nameof(CharacterFacts.Tags)),
        Lacks<CharacterFacts>(nameof(CharacterFacts.CrimeRole)),
        Differs<CharacterFacts>(nameof(CharacterFacts.Shop)),
        Lacks<Attack>(nameof(Attack.PiercePercent)),
        Lacks<Resistance>(nameof(Resistance.DamageForm)),
        Lacks<Resistance>(nameof(Resistance.Origin)),
        Lacks<Resistance>(nameof(Resistance.OnlyAgainst)),
        Lacks<Race>(nameof(Race.StaggerSeconds)),
        Lacks<Stat>(nameof(Stat.ShortName)),
        Lacks<CharacterCreation>(nameof(CharacterCreation.StartingItems)),
        Lacks<CharacterCreation>(nameof(CharacterCreation.DemoRewardsEnabled)),
        Lacks<CharacterCreation>(nameof(CharacterCreation.DemoRewards)),

        Lacks<Cell>(nameof(Cell.CrimeRegion)),
        Lacks<Place>(nameof(Place.PlaceType)),
        Lacks<Lock>(nameof(Lock.Dialogue)),
        Lacks<Vines>(nameof(Vines.WeakTo)),
        Lacks<Summon>(nameof(Summon.FromLevel)),
        Lacks<Container>(nameof(Container.Shop)),
        Lacks<SpawnAdditions>(nameof(SpawnAdditions.Dialogues)),
    };

    private static Gap Lacks<TRecord>(string member) => Gap<TRecord>(member, GapReason.NotInGame);

    private static Gap Differs<TRecord>(string member) => Gap<TRecord>(member, GapReason.WorksDifferently);

    private static Gap Gap<TRecord>(string member, GapReason reason) => new()
    {
        Record = typeof(TRecord).Name,
        Member = Export.ExportJson.Name(member),
        Reason = reason,
    };
}

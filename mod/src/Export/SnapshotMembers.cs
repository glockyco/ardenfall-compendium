using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export.Answers;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Every member of <see cref="Snapshot"/> and what feeds it. A new kind needs its record, its reader and
/// one line here.
/// </summary>
public static class SnapshotMembers
{
    public static readonly IReadOnlyList<SnapshotMember> All = new[]
    {
        SnapshotMember.FromRun<Build>(nameof(Snapshot.Build)),
        SnapshotMember.FromRun<Problem>(nameof(Snapshot.Problems)),

        SnapshotMember.From(nameof(Snapshot.Items), new ItemsReader()),
        SnapshotMember.From(nameof(Snapshot.ItemCategories), new ItemCategoriesReader()),
        SnapshotMember.From(nameof(Snapshot.ItemTags), new ItemTagsReader()),
        SnapshotMember.From(nameof(Snapshot.LootLists), new LootListsReader()),
        SnapshotMember.From(nameof(Snapshot.Shops), new ShopsReader()),
        SnapshotMember.From(nameof(Snapshot.TradeDiscounts), new TradeDiscountsReader()),
        // The recipes a player knows at the start lie in the PotionRecipeManager of the world scene and nowhere else.
        SnapshotMember.FromWorldScene(nameof(Snapshot.Recipes), new RecipesReader()),

        SnapshotMember.From(nameof(Snapshot.Spells), new SpellsReader()),
        SnapshotMember.From(nameof(Snapshot.Effects), new EffectsReader()),
        SnapshotMember.From(nameof(Snapshot.Enchantments), new EnchantmentsReader()),

        SnapshotMember.From(nameof(Snapshot.Characters), new CharactersReader()),
        SnapshotMember.From(nameof(Snapshot.People), new PeopleReader()),
        SnapshotMember.From(nameof(Snapshot.Races), new RacesReader()),
        SnapshotMember.From(nameof(Snapshot.PlayableRaces), new PlayableRacesReader()),
        SnapshotMember.From(nameof(Snapshot.Stats), new StatsReader()),
        SnapshotMember.From(nameof(Snapshot.Perks), new PerksReader()),
        SnapshotMember.From(nameof(Snapshot.Traits), new TraitsReader()),
        SnapshotMember.From(nameof(Snapshot.Factions), new FactionsReader()),
        SnapshotMember.From(nameof(Snapshot.Balance), new BalanceReader()),

        SnapshotMember.From(nameof(Snapshot.Maps), new MapReader()),
        SnapshotMember.From(nameof(Snapshot.Cells), new CellReader(new UnitySceneTable())),
        SnapshotMember.FromScenes<RegionArea>(nameof(Snapshot.RegionAreas)),
        SnapshotMember.From(nameof(Snapshot.Places), new PlaceReader()),
        SnapshotMember.From(nameof(Snapshot.CrimeRegions), new CrimeRegionReader()),
        SnapshotMember.FromScenes<Door>(nameof(Snapshot.Doors)),
        SnapshotMember.From(nameof(Snapshot.Portals), new PortalReader()),
        SnapshotMember.FromScenes<Switch>(nameof(Snapshot.Switches)),
        SnapshotMember.FromScenes<Container>(nameof(Snapshot.Containers)),
        SnapshotMember.FromScenes<Breakable>(nameof(Snapshot.Breakables)),
        SnapshotMember.FromScenes<Vines>(nameof(Snapshot.Vines)),
        SnapshotMember.FromScenes<PlacedItem>(nameof(Snapshot.PlacedItems)),
        SnapshotMember.FromScenes<Plant>(nameof(Snapshot.Plants)),
        SnapshotMember.FromScenes<Spawner>(nameof(Snapshot.Spawners)),
        SnapshotMember.FromScenes<Encounter>(nameof(Snapshot.Encounters)),

        SnapshotMember.From(nameof(Snapshot.Quests), new QuestsReader()),
        SnapshotMember.From(nameof(Snapshot.Dialogues), new DialoguesReader()),

        SnapshotMember.From(nameof(Snapshot.Knowledge), new KnowledgeReader()),
        SnapshotMember.From(nameof(Snapshot.Rumours), new RumoursReader()),
        SnapshotMember.From(nameof(Snapshot.Tutorials), new TutorialsReader()),
        SnapshotMember.From(nameof(Snapshot.LoreTerms), new LoreTermsReader()),
        SnapshotMember.From(nameof(Snapshot.TextMarks), new TextMarksReader()),

        SnapshotMember.From<GameAnswer>(
            nameof(Snapshot.GameAnswers),
            new ItemAnswers(),
            new MagicAnswers(),
            new RecipeNameAnswers(),
            new ShopStockAnswers(),
            new CheckThresholdAnswers(),
            new BookAnswers(),
            new LootRollAnswers()),
        SnapshotMember.FromRun<Image>(nameof(Snapshot.Images)),
    };

    /// <summary>What the walk asks in each cell. The checks that end the list look at the rows of all others.</summary>
    public static readonly IReadOnlyList<ISceneReader> SceneReaders =
        new ISceneReader[] { new SceneDialogueReader() }
            .Concat(Reading.SceneReaders.Create(new EncounterReader()))
            .ToList();
}

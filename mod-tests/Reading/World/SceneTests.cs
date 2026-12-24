using System;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using Ardenfall;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class SceneTests
{
    private const string Saved = "0f8fad5b-d9cb-469f-a165-70867728950e";

    [Fact]
    public void A_saved_guid_is_the_identity()
    {
        var component = GameObjects.Alive<GuidComponent>();
        component.Guid = new System.Guid(Saved);

        Assert.Equal(Saved, SceneIdentity.Of(component));
    }

    [Fact]
    public void A_guid_that_the_game_made_at_load_is_no_identity()
    {
        var component = GameObjects.Alive<GuidComponent>();

        Assert.True(component.TryGenerateGUID());
        Assert.True(component.IsGUIDValid());
        Assert.Null(SceneIdentity.Of(component));
    }

    [Fact]
    public void An_object_that_never_woke_and_saved_no_guid_has_no_identity()
    {
        Assert.Null(SceneIdentity.Of(GameObjects.Alive<GuidComponent>()));
        Assert.Null(SceneIdentity.Of(null));
    }

    [Fact]
    public void An_id_from_the_place_tells_neighbours_components_and_cells_apart()
    {
        var spot = new UnityEngine.Vector3(-0.004f, 12.5f, 1040.27f);

        Assert.Equal("Pier_1/PickablePlant/0_1250_104027", SceneIdentity.FromPlace("Pier_1", typeof(PickablePlant), spot));
        Assert.Equal(
            4,
            new[]
            {
                SceneIdentity.FromPlace("Pier_1", typeof(PickablePlant), spot),
                SceneIdentity.FromPlace("Pier_1", typeof(PickablePlant), spot + new UnityEngine.Vector3(0.1f, 0, 0)),
                SceneIdentity.FromPlace("Pier_1", typeof(ItemSpawner), spot),
                SceneIdentity.FromPlace("Pier_2", typeof(PickablePlant), spot),
            }.Distinct().Count());
    }

    [Fact]
    public void The_first_row_of_a_guid_stays_and_the_copy_is_a_problem()
    {
        var run = GameObjects.Run();
        var rows = new SceneRows();
        rows.Plants.AddRange(new[] { Row("a", 1), Row("a", 2), Row("b", 3) });

        DuplicateCheck.Check(run, "cell_one", rows);

        Assert.Equal(new[] { 1, 3 }, rows.Plants.Select(row => row.Count));
        var problem = Assert.Single(run.Problems);
        Assert.Equal(ProblemKind.DuplicateIdentity, problem.Kind);
        Assert.Equal(new Ref { Kind = Kind.Plant, Id = "a" }, problem.Owner);
    }

    [Fact]
    public void One_object_can_have_a_row_in_two_kinds()
    {
        var run = GameObjects.Run();
        var rows = new SceneRows();
        rows.Plants.Add(Row("a", 1));
        rows.PlacedItems.Add(new PlacedItem
        {
            Id = "a",
            Position = Origin,
            PresentAtStart = true,
            HasSavedId = true,
            Item = new Ref { Kind = Kind.Item, Id = "item" },
            Count = 1,
            Durability = null,
            Owners = Array.Empty<Ref>(),
            DroppedBy = null,
        });

        DuplicateCheck.Check(run, "cell_one", rows);

        Assert.Single(rows.Plants);
        Assert.Single(rows.PlacedItems);
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void The_plan_holds_only_cell_scenes_that_the_build_can_load()
    {
        var plan = CellScenes.Plan(new Table(
            ("Assets/Worlds/World/cell_Pier_1.unity", true),
            ("Assets/Menu.unity", true),
            ("Assets/Worlds/World/cell_Cut.unity", false),
            ("Assets/cell_folder/map_Pier.unity", true),
            ("", true)));

        Assert.Equal(new[] { new PlannedScene(0, "cell_Pier_1") }, plan.Cells);
        Assert.Equal("Pier_1", plan.Cells[0].CellId);
        Assert.Equal(new[] { new PlannedScene(2, "cell_Cut") }, plan.Unloadable);
    }

    [Fact]
    public void Every_private_field_that_a_reader_uses_exists_in_this_build()
    {
        var hidden =
            from type in typeof(SceneReaders).Assembly.GetTypes()
            from field in type.GetFields(BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.DeclaredOnly)
            where field.FieldType.IsGenericType && field.FieldType.GetGenericTypeDefinition() == typeof(HiddenField<,>)
            select type;

        foreach (var type in hidden.Distinct()) RuntimeHelpers.RunClassConstructor(type.TypeHandle);
    }

    [Fact]
    public void Every_type_that_a_reader_reads_is_one_that_the_check_would_find()
    {
        // Otherwise a subclass that a later build adds would go unnoticed. The egg has a field from an engine
        // module that the tests do not have.
        Assert.All(PlacingComponents.Read.Where(type => type != typeof(WazumoEgg)), type => Assert.True(PlacingComponents.Places(type), type.Name));
    }

    [Theory]
    [InlineData(typeof(Ardenfall.Creature.CreatureSpawnVolume), true)]
    [InlineData(typeof(ItemRewardPreview), true)]
    [InlineData(typeof(Ladder), false)]
    [InlineData(typeof(Anvil), false)]
    public void The_check_tells_placing_components_from_the_rest(Type type, bool places) =>
        Assert.Equal(places, PlacingComponents.Places(type));

    [Fact]
    public void A_component_that_places_nothing_yet_is_reported_once_it_does()
    {
        var pot = GameObjects.Alive<SimpleDestructable>();
        pot.dropItems = true;
        pot.dropItemLists = new() { null };
        pot.dropAdditionalItems = new();

        Assert.False(PlacingComponents.Idle[typeof(SimpleDestructable)](pot));
        pot.giveXPOnDestroy = 5;
        Assert.True(PlacingComponents.Idle[typeof(SimpleDestructable)](pot));
    }

    private static Position Origin => new() { Map = Cell("map"), Cell = null, X = 0, Y = 0, Z = 0 };

    private static Ref Cell(string id) => new() { Kind = Kind.Cell, Id = id };

    private static Plant Row(string id, int count) => new()
    {
        Id = id,
        Position = Origin,
        PresentAtStart = true,
        HasSavedId = true,
        Item = null,
        Count = count,
        RegrowDays = null,
        Experience = 0,
    };

    private sealed class Table : ISceneTable
    {
        private readonly (string Path, bool Loads)[] _scenes;

        public Table(params (string Path, bool Loads)[] scenes) => _scenes = scenes;

        public int Count => _scenes.Length;

        public string PathOf(int buildIndex) => _scenes[buildIndex].Path;

        public bool CanLoad(int buildIndex) => _scenes[buildIndex].Loads;
    }
}

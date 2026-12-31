using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Avatar;
using Ardenfall.Creature;
using Ardenfall.Item;
using Ardenfall.RecordSystem;
using Ardenfall.Shop;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public static class SceneReaders
{
    /// <summary>The readers of a cell scene, in order.</summary>
    /// <remarks>`SwitchReader` names the rows of all readers before it, and the checks look at every row.</remarks>
    public static IReadOnlyList<ISceneReader> Create() => new ISceneReader[]
    {
        new DoorReader(),
        new StaticContainerReader(),
        new CacheReader(),
        new BodyReader(),
        new ItemSpawnerReader(),
        new CarriedItemReader(),
        new PlantReader(),
        new CraftingStationReader(),
        new UsableObjectReader(),
        new RandomSpawnerReader(),
        new LocalSpawnerReader(),
        new RuntimeSpawnerReader(),
        new EggReader(),
        new RegionAreaReader(),
        new VinesReader(),
        new EncounterReader(),
        new BarrierReader(),
        new FloatingIslandReader(),
        new BubbleLiftReader(),
        new TouchAreaReader(),
        new EntryAreaReader(),
        new SwitchReader(),
        new DuplicateCheck(),
        new ThingReader(),
        new UnreadComponentCheck(),
    };
}

/// <summary>
/// Keeps the first row of an id in a scene, because a copied object keeps the GUID of its original. The
/// export compares the ids of different cells.
/// </summary>
public sealed class DuplicateCheck : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) => Check(run, cell.Scene.name, rows);

    public static void Check(ReadingRun run, string scene, SceneRows rows)
    {
        Drop(run, scene, Kind.RegionArea, rows.RegionAreas, row => row.Id);
        Drop(run, scene, Kind.Barrier, rows.Barriers, row => row.Id);
        Drop(run, scene, Kind.BubbleLift, rows.BubbleLifts, row => row.Id);
        Drop(run, scene, Kind.EntryArea, rows.EntryAreas, row => row.Id);
        Drop(run, scene, Kind.Switch, rows.Switches, row => row.Id);
        Drop(run, scene, Kind.Door, rows.Doors, row => row.Id);
        Drop(run, scene, Kind.Container, rows.Containers, row => row.Id);
        Drop(run, scene, Kind.Vines, rows.Vines, row => row.Id);
        Drop(run, scene, Kind.PlacedItem, rows.PlacedItems, row => row.Id);
        Drop(run, scene, Kind.Plant, rows.Plants, row => row.Id);
        Drop(run, scene, Kind.CraftingStation, rows.CraftingStations, row => row.Id);
        Drop(run, scene, Kind.UsableObject, rows.UsableObjects, row => row.Id);
        Drop(run, scene, Kind.Spawner, rows.Spawners, row => row.Id);
        Drop(run, scene, Kind.Encounter, rows.Encounters, row => row.Id);
    }

    private static void Drop<TRow>(ReadingRun run, string scene, Kind kind, List<TRow> rows, Func<TRow, string> idOf)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        rows.RemoveAll(row =>
        {
            var id = idOf(row);
            if (seen.Add(id)) return false;
            run.Report(
                ProblemKind.DuplicateIdentity,
                new Ref { Kind = kind, Id = id },
                nameof(SceneIdentity),
                $"{scene} holds a second object with this id. It has no row.");
            return true;
        });
    }
}

/// <summary>Reports components that can place something, or that a player can use or hit, and that no reader reads.</summary>
public sealed class UnreadComponentCheck : ISceneReader
{
    private readonly Dictionary<Type, bool> _unread = new();

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var unread = cell.Components.Where(component =>
                PlacingComponents.Idle.TryGetValue(component.GetType(), out var places)
                    ? places(component)
                    : IsUnread(component.GetType()))
            .GroupBy(component => component.GetType());
        foreach (var type in unread)
        {
            run.Report(
                ProblemKind.UnreadComponent, cell.CellRef, type.Key.FullName ?? type.Key.Name, $"{type.Count()} in the scene");
        }
    }

    private bool IsUnread(Type type)
    {
        if (_unread.TryGetValue(type, out var unread)) return unread;
        // A mannequin or the stock of a shop is a container that a player opens, and the first lists know it already.
        unread = PlacingComponents.IsUnread(type) || (!PlacingComponents.Knows(type) && UsableComponents.IsUnread(type));
        _unread[type] = unread;
        return unread;
    }
}

/// <summary>Which component types can place an item, container, plant, person, creature or encounter.</summary>
public static class PlacingComponents
{
    /// <summary>The exact types that a scene reader reads. A new subclass can change what its parent does.</summary>
    public static readonly HashSet<Type> Read = new()
    {
        typeof(Ardenfall.Door),
        typeof(StaticContainer),
        typeof(ArmorMannequin),
        typeof(InteractableItemSpawner),
        typeof(DeadBodyPoser),
        typeof(ItemSpawner),
        typeof(ItemRewardPreview),
        typeof(PickablePlant),
        typeof(NPCRandomSpawner),
        typeof(LocalNPCSpawner),
        typeof(RuntimeNPCSpawner),
        typeof(WazumoEgg),
        typeof(ShopContainer),
        typeof(RandomEncounterPoint),
    };

    /// <summary>The types that hold game data and place nothing of their own, with the reason.</summary>
    public static readonly Dictionary<Type, string> LeftOut = new()
    {
        [typeof(RecordNPCSpawner)] = "Marks a record in the editor. The record places the person.",
        [typeof(PlayerSpawner)] = "Marks the player's record in the editor.",
        [typeof(VolumeReferenceComponent)] = "Marks the record of an owned area.",
        [typeof(Game.Scripts.Internal.AI.NPCTeleportPoint)] = "Marks the record of a point that people move to.",
        [typeof(SpawningContainer)] = "Shows the content of a container that has its own row.",
        [typeof(CombatInteractable)] = "Filters the weapons that trigger it.",
        [typeof(BalanceTestVolumeV2)] = "Asks a developer which enemies to create in a test area.",
    };

    /// <summary>
    /// Types that no object of this build uses to place anything, with the test for one that does. An object
    /// that passes needs a reader.
    /// </summary>
    public static readonly Dictionary<Type, Func<MonoBehaviour, bool>> Idle = new()
    {
        [typeof(PuzzleSwitch)] = component => ((PuzzleSwitch)component).switchLock.IsLocked,
        // The pots that should drop something name no list.
        [typeof(SimpleDestructable)] = component => Gives((SimpleDestructable)component),
        [typeof(LeveledItemSpawner)] = component => ((LeveledItemSpawner)component).itemList != null,
        // It shows the name of someone who won a giveaway.
        [typeof(GiveawayBox)] = component => ((GiveawayBox)component).spawnCharacter,
    };

    private static bool Gives(SimpleDestructable breakable) => breakable.giveXPOnDestroy != 0 || Drops(breakable);

    public static bool Drops(SimpleDestructable breakable) =>
        breakable.dropItems
        && (breakable.dropItemLists.Any(list => list != null)
            || breakable.dropAdditionalItems.Any(counted => counted.item != null));

    private static readonly List<Type> Content = new()
    {
        typeof(ItemData),
        typeof(ItemListAsset),
        typeof(CharacterData),
        typeof(CreatureData),
        typeof(NPCRandomSpawnerGroupPreset),
        typeof(ShopDataAsset),
    };

    /// <summary>
    /// True when a field that Unity saves can lead to an item, list, character or shop, or when the component
    /// stands for a record. A type that a later build adds is found without a list of names.
    /// </summary>
    public static bool Places(Type component) =>
        typeof(IInstanceRecordSceneObject).IsAssignableFrom(component) || SavedFields.CanHold(component, Content);

    /// <summary>Whether one of the two lists names a type.</summary>
    public static bool Knows(Type component) => Read.Contains(component) || LeftOut.ContainsKey(component);

    /// <summary>Whether a type can place something and neither list names it.</summary>
    public static bool IsUnread(Type component) => !Knows(component) && Places(component);
}

/// <summary>
/// Which component types a player can look at and use, or hit with a weapon or with magic. Many of them place nothing,
/// so that the check of `PlacingComponents` never sees them.
/// </summary>
/// <remarks>
/// A type that no scene has held yet stands in neither list. Then the export reports the first one, and someone decides
/// with an example at hand. In the build 0.8.3.22 these were the bed for the player, the bed that sets the time, the
/// ladder, the anvil, the seat with several poses, the object that casts a spell, the switch of a puzzle, the end of the
/// Demo and the part of a boss that takes the hits.
/// </remarks>
public static class UsableComponents
{
    /// <summary>
    /// The exact types that a scene reader reads. A new subclass can do something else. A `SimpleDestructable` that
    /// gives nothing has no row, but one is a pot and the next a pile of rocks in a passage, so no reason fits them all.
    /// </summary>
    public static readonly HashSet<Type> Read = new()
    {
        typeof(Ardenfall.Door),
        typeof(StaticContainer),
        // `ThingReader` reads what it gives, such as the effect of a washing basin.
        typeof(EventInteractable),
        typeof(PickablePlant),
        typeof(InteractableItemSpawner),
        typeof(AlchemyInteractive),
        typeof(SimpleUtilityInteractable),
        typeof(SimpleDialogInteractable),
        typeof(SimpleDestructable),
        typeof(Minko),
        typeof(DestructableVines),
    };

    private const string Moves = "Only moves when a player uses or hits it.";
    private const string MadeInPlay = "The game creates it while someone plays. No scene holds one.";

    /// <summary>The types that do nothing a player looks for, with the reason.</summary>
    public static readonly Dictionary<Type, string> LeftOut = new()
    {
        [typeof(AnimatedOpen)] = Moves,
        [typeof(AnimateOnDamage)] = Moves,
        [typeof(AnimatedInteractable)] = Moves,
        [typeof(InteractableSign)] = "Shows a name when a player looks at it, such as the place on a signpost. Using it does nothing.",
        [typeof(EffectableTrigger)] = "Tells a talking object that an effect has reached it. The conversation asks for that.",
        [typeof(SimpleEffectableComponent)] = "Lets the attacks of a boss name their source. An effect on it does nothing.",
        [typeof(CharacterBodyPart)] = "Passes a hit on to the character it belongs to.",
        [typeof(CreatureBodyPart)] = "Passes a hit on to the creature it belongs to.",
        [typeof(AlarmBell)] = "A gong that calls the people near it against their enemies. A player gets nothing from it.",
        [typeof(ItemPickup)] = MadeInPlay,
        [typeof(Projectile)] = MadeInPlay,
        [typeof(WazumoBomb)] = MadeInPlay,
    };

    public static bool IsUsable(Type component) =>
        typeof(IInteractable).IsAssignableFrom(component) || typeof(IDamagable).IsAssignableFrom(component)
        || typeof(IEffectable).IsAssignableFrom(component);

    /// <summary>The names of the types among these that a player can use or hit and that have no reason to be left out.</summary>
    public static IReadOnlyList<string> WithoutReason(IEnumerable<Type> components) =>
        components.Where(type => IsUsable(type) && !LeftOut.ContainsKey(type)).Select(type => type.Name).Distinct().ToList();

    /// <summary>Whether a player can use or hit a type and neither list names it.</summary>
    public static bool IsUnread(Type component) =>
        !Read.Contains(component) && !LeftOut.ContainsKey(component) && IsUsable(component);
}

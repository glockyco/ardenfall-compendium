using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Ardenfall;
using Ardenfall.Creature;
using Ardenfall.Item;
using Ardenfall.RecordSystem;
using Ardenfall.Shop;
using ArdenfallCompendium.Contract;
using UnityEngine;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

public static class SceneReaders
{
    /// <summary>The readers of a cell scene, in order.</summary>
    /// <param name="encounters">Reads `RandomEncounterPoint`. It needs the rows of the readers before it.</param>
    public static IReadOnlyList<ISceneReader> Create(ISceneReader encounters) => new[]
    {
        new RegionAreaReader(),
        new DoorReader(),
        new StaticContainerReader(),
        new CacheReader(),
        new BodyReader(),
        new VinesReader(),
        new ItemSpawnerReader(),
        new CarriedItemReader(),
        new PlantReader(),
        new RandomSpawnerReader(),
        new LocalSpawnerReader(),
        new RuntimeSpawnerReader(),
        new EggReader(),
        encounters,
        new DuplicateCheck(),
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
        Drop(run, scene, Kind.Door, rows.Doors, row => row.Id);
        Drop(run, scene, Kind.Container, rows.Containers, row => row.Id);
        Drop(run, scene, Kind.Vines, rows.Vines, row => row.Id);
        Drop(run, scene, Kind.PlacedItem, rows.PlacedItems, row => row.Id);
        Drop(run, scene, Kind.Plant, rows.Plants, row => row.Id);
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

/// <summary>Reports components that can place something and that no reader reads.</summary>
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
        unread = !PlacingComponents.Read.Contains(type)
            && !PlacingComponents.LeftOut.ContainsKey(type)
            && PlacingComponents.Places(type);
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
        typeof(ShopContainer),
        typeof(InteractableItemSpawner),
        typeof(DeadBodyPoser),
        typeof(ItemSpawner),
        typeof(ItemRewardPreview),
        typeof(PickablePlant),
        typeof(NPCRandomSpawner),
        typeof(LocalNPCSpawner),
        typeof(RuntimeNPCSpawner),
        typeof(WazumoEgg),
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

    private static bool Gives(SimpleDestructable breakable) =>
        breakable.giveXPOnDestroy != 0
        || (breakable.dropItems
            && (breakable.dropItemLists.Any(list => list != null)
                || breakable.dropAdditionalItems.Any(counted => counted.item != null)));

    private static readonly Type[] Content =
    {
        typeof(ItemData),
        typeof(ItemListAsset),
        typeof(CharacterData),
        typeof(CreatureData),
        typeof(ShopDataAsset),
        typeof(NPCRandomSpawnerGroupPreset),
    };

    /// <summary>
    /// True when a field that Unity saves can lead to an item, list, character or shop, or when the component
    /// stands for a record. A type that a later build adds is found without a list of names.
    /// </summary>
    public static bool Places(Type component) =>
        typeof(IInstanceRecordSceneObject).IsAssignableFrom(component) || HoldsContent(component, new HashSet<Type>());

    private static bool HoldsContent(Type type, HashSet<Type> seen)
    {
        const BindingFlags own =
            BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
        for (var level = type; level != null && level != typeof(MonoBehaviour) && level != typeof(object); level = level.BaseType)
        {
            foreach (var field in level.GetFields(own))
            {
                if (IsSaved(field) && LeadsToContent(field.FieldType, seen)) return true;
            }
        }

        return false;
    }

    private static bool IsSaved(FieldInfo field) =>
        !field.IsNotSerialized
        && (field.IsPublic
            || field.IsDefined(typeof(SerializeField), inherit: false)
            || field.IsDefined(typeof(SerializeReference), inherit: false));

    private static bool LeadsToContent(Type type, HashSet<Type> seen)
    {
        if (type.IsArray) return LeadsToContent(type.GetElementType()!, seen);
        if (type.IsGenericType && type.GetGenericArguments().Any(argument => LeadsToContent(argument, seen))) return true;
        if (Content.Any(content => content.IsAssignableFrom(type))) return true;
        // Unity saves another object as a reference, so what that object holds is not part of this one.
        if (typeof(Object).IsAssignableFrom(type) || type.Assembly != typeof(ItemData).Assembly || type.IsEnum)
            return false;
        return seen.Add(type) && HoldsContent(type, seen);
    }
}

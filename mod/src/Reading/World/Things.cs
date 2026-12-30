using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using Ardenfall.Avatar;
using Ardenfall.ChemistryEngine;
using Ardenfall.Creature;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Lists everything that a player can use, hit, pick up or walk into, with the rows that the readers made of it.</summary>
/// <remarks>
/// It names what no reader understands as well, because leaving a class out says nothing about its number. A class with
/// one harmless object today can have forty after an update, one of them with a reward.
/// </remarks>
public sealed class ThingReader : ISceneReader
{
    private static readonly HiddenField<SimpleUtilityInteractable, List<LeveledStatusEffect>> OnSeat = new("applyStatusEffects");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var ids = new ThingIds();
        foreach (var component in cell.Components.Where(component => ThingComponents.IsThing(component.GetType())))
        {
            var type = component.GetType();
            var (id, saved) = cell.IdOf(component);
            var row = run.Row(cell.CellRef, type.Name, () => new Thing
            {
                Id = ids.Of(id, saved, type),
                HasSavedId = saved,
                GameClass = type.Name,
                ObjectName = component.gameObject.name,
                Name = ThingComponents.NameOf(component),
                Position = cell.PositionOf(component),
                PresentAtStart = component.gameObject.activeInHierarchy,
                Rows = cell.RowsOf(component),
                Effects = Effects(run, cell, component),
                LeftOut = ThingComponents.ReasonFor(type),
            });
            if (row != null) rows.Things.Add(row);
        }
    }

    private static IReadOnlyList<AppliedEffect> Effects(ReadingRun run, CellScene cell, MonoBehaviour component)
    {
        if (component is SimpleUtilityInteractable { enablePlayerInteraction: true } seat)
            return Values.Applied(run, OnSeat.Of(seat), cell.CellRef, "SimpleUtilityInteractable.applyStatusEffects");
        // The events of the other classes belong to the readers of their rows.
        if (!ThingComponents.Names.ContainsKey(component.GetType())) return Array.Empty<AppliedEffect>();

        var given = new List<AppliedEffect>();
        foreach (var call in PersistentCalls.In(component).Where(call => !EventTargets.OnlyShows(call.Target)))
        {
            if (call.Target is AddStatusEffectToPlayer adder && call.Method == nameof(AddStatusEffectToPlayer.Apply))
                given.AddRange(Values.Applied(
                    run, EventTargets.Given(adder), cell.CellRef, "AddStatusEffectToPlayer.statusEffectsToApply"));
            else
                run.Report(
                    ProblemKind.UnreadComponent,
                    cell.CellRef,
                    $"{call.Target.GetType().Name}.{call.Method}",
                    $"Someone who uses the {component.GetType().Name} '{component.name}' calls this.");
        }

        return given;
    }
}

/// <summary>
/// The ids of the entries. One saved id covers a whole object, which can hold several components, so the class
/// and a count tell them apart.
/// </summary>
public sealed class ThingIds
{
    private readonly Dictionary<string, int> _given = new(StringComparer.Ordinal);

    /// <param name="saved">Whether the game saves the id. One that we make from the place names the class already.</param>
    public string Of(string id, bool saved, Type component)
    {
        var name = saved ? $"{id}/{component.Name}" : id;
        var count = _given[name] = _given.TryGetValue(name, out var before) ? before + 1 : 1;
        return count == 1 ? name : $"{name}/{count}";
    }
}

/// <summary>Which component types have an entry in the list of things.</summary>
public static partial class ThingComponents
{
    /// <summary>Points at which people and creatures appear. The coverage of the places counts them.</summary>
    private static readonly HashSet<Type> Characters = new()
    {
        typeof(LocalNPCSpawner), typeof(RuntimeNPCSpawner), typeof(WazumoEgg),
    };

    /// <summary>Types that only pass a contact on to the component that has the entry.</summary>
    private static readonly HashSet<Type> Parts = new()
    {
        typeof(DamageTriggerChild), typeof(ElementReactorChild), typeof(CharacterBodyPart), typeof(CreatureBodyPart),
    };

    /// <summary>
    /// What no interface and no trigger gives away: the source of the bubbles that lift a player, and a hanging sack
    /// whose breakable part tells it to fall and burst.
    /// </summary>
    private static readonly HashSet<Type> Others = new() { typeof(BubbleElevatorSpawner), typeof(DestructableHangingPotion) };

    /// <summary>The field with the name that a player reads, for types that have no row to hold it.</summary>
    public static readonly Dictionary<Type, string> Names = new()
    {
        [typeof(AnimatedOpen)] = "objectName",
        [typeof(AnimatedInteractable)] = "objectName",
        [typeof(EventInteractable)] = "objectName",
        [typeof(InteractableSign)] = nameof(InteractableSign.locationText),
    };

    /// <summary>Adds the types of the game at hand to the lists above.</summary>
    static partial void AddOwn();

    static ThingComponents() => AddOwn();

    public static bool IsThing(Type component) =>
        !Characters.Contains(component) && !Parts.Contains(component)
        && (UsableComponents.IsUsable(component) || GameCode.WatchesPlayer(component)
            || PlacingComponents.Read.Contains(component) || Others.Contains(component));

    public static string? NameOf(MonoBehaviour component) =>
        Names.TryGetValue(component.GetType(), out var field) ? Values.Text(Members.Field<string>(component, field)) : null;

    /// <summary>Why no reader reads a type. Null for one that is read, and for one that no list names.</summary>
    public static string? ReasonFor(Type component)
    {
        if (UsableComponents.Read.Contains(component) || EntryComponents.Read.Contains(component)
            || PlacingComponents.Read.Contains(component)
            || (EntryComponents.LeftOut.TryGetValue(component, out var other) && other == EntryComponents.OwnRow))
            return null;
        foreach (var reasons in new[] { UsableComponents.LeftOut, EntryComponents.LeftOut, PlacingComponents.LeftOut })
        {
            if (reasons.TryGetValue(component, out var reason)) return reason;
        }

        return null;
    }
}

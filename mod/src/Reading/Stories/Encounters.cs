using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the points where one of several scenes may play out.</summary>
/// <remarks>Run it after the readers of containers, items, plants and spawners. It links their rows.</remarks>
public sealed class EncounterReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Encounter,
            rows.Encounters,
            cell.All<RandomEncounterPoint>(),
            (point, owner, placed) => new Encounter
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Level = Values.Level(point.level),
                NothingWeight = point.nothingWeight,
                NothingDuration = Spawns.Seconds(point.nothingDuration),
                Scenes = point.scenes.Select(scene => Scene(run, cell, scene, rows, owner)).ToList(),
            });

    private static Contract.EncounterScene Scene(
        ReadingRun run, CellScene cell, RandomEncounterPoint.EncounterScene scene, SceneRows rows, Ref owner) => new()
        {
            Name = Values.Text(scene.name),
            Weight = scene.weight,
            Duration = Spawns.Seconds(scene.duration),
            Conditions = Checks.Read(run, scene.playerConditions, ParticipantRole.Player, owner)
            .Concat(Checks.Read(run, scene.globalConditions, owner)).ToList(),
            Characters = scene.characters.Select(character => Character(run, character, owner)).ToList(),
            Objects = Objects(cell, scene, rows),
        };

    private static Contract.EncounterCharacter Character(
        ReadingRun run, RandomEncounterPoint.EncounterCharacter character, Ref owner)
    {
        // `EncounterCharacter.GetCharacterData` ignores the character when a preset is set.
        var draws = character.preset != null;
        return new Contract.EncounterCharacter
        {
            Character = draws ? null : run.Ref(character.characterData, owner, "EncounterCharacter.characterData"),
            Choices = draws
                ? Spawns.Choices(run, character.preset!.group, owner, "EncounterCharacter.preset")
                : System.Array.Empty<Spawn>(),
            Shop = run.Ref(character.shop, owner, "EncounterCharacter.shop"),
            Dialogues = Spawns.Dialogues(run, character.characterGraphs, owner, "EncounterCharacter.characterGraphs"),
        };
    }

    private static IReadOnlyList<Ref> Objects(
        CellScene cell, RandomEncounterPoint.EncounterScene scene, SceneRows rows)
    {
        var ids = new HashSet<string>(
            from sceneObject in scene.sceneObjects
            where sceneObject != null
            from component in sceneObject.GetComponentsInChildren<MonoBehaviour>(includeInactive: true)
            where component != null
            select cell.IdOf(component).Id);
        if (ids.Count == 0) return System.Array.Empty<Ref>();
        return Of(Kind.Door, rows.Doors.Select(row => row.Id))
            .Concat(Of(Kind.Switch, rows.Switches.Select(row => row.Id)))
            .Concat(Of(Kind.Container, rows.Containers.Select(row => row.Id)))
            .Concat(Of(Kind.Breakable, rows.Breakables.Select(row => row.Id)))
            .Concat(Of(Kind.Vines, rows.Vines.Select(row => row.Id)))
            .Concat(Of(Kind.PlacedItem, rows.PlacedItems.Select(row => row.Id)))
            .Concat(Of(Kind.Plant, rows.Plants.Select(row => row.Id)))
            .Concat(Of(Kind.Spawner, rows.Spawners.Select(row => row.Id)))
            .Distinct().ToList();

        IEnumerable<Ref> Of(Kind kind, IEnumerable<string> rowIds) =>
            rowIds.Where(ids.Contains).Select(id => new Ref { Kind = kind, Id = id });
    }
}

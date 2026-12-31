using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the points where one of several scenes may play out.</summary>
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
                Scenes = point.scenes.Select(scene => Scene(run, cell, scene, owner)).ToList(),
            });

    private static Contract.EncounterScene Scene(
        ReadingRun run, CellScene cell, RandomEncounterPoint.EncounterScene scene, Ref owner)
    {
        // The objects that a scene brings along are scenery in this build, and one that talks is a speaker.
        run.LeftOut(
            scene.sceneObjects.Where(sceneObject => sceneObject != null)
                .SelectMany(sceneObject => sceneObject.GetComponentsInChildren<MonoBehaviour>(includeInactive: true))
                .Any(component => component != null && PlacingComponents.Read.Contains(component.GetType())),
            owner, "EncounterScene.sceneObjects");
        return new Contract.EncounterScene
        {
            Name = Values.Text(scene.name),
            Weight = scene.weight,
            Duration = Spawns.Seconds(scene.duration),
            Conditions = Checks.Read(run, scene.playerConditions, ParticipantRole.Player, owner)
                .Concat(Checks.Read(run, scene.globalConditions, owner)).ToList(),
            Characters = scene.characters.Select(character => Character(run, cell, scene, character, owner)).ToList(),
        };
    }

    private static Contract.EncounterCharacter Character(
        ReadingRun run,
        CellScene cell,
        RandomEncounterPoint.EncounterScene scene,
        RandomEncounterPoint.EncounterCharacter character,
        Ref owner)
    {
        // With a preset, `EncounterCharacter.GetCharacterData` draws from it and ignores the character.
        run.LeftOut(character.preset != null, owner, "EncounterCharacter.preset");
        return new Contract.EncounterCharacter
        {
            Character = run.Ref(character.characterData, owner, "EncounterCharacter.characterData")
                ?? throw new UnresolvedException("A character of the encounter does not exist."),
            // `RandomEncounterPoint.SpawnCharacter` hands its own seed on only to a character with a point. Any other
            // comes from `NPCSpawningUtility.SpawnNPCInRadius`, which decides about the seed itself.
            DrawsItems = GameCode.DrawsSeed(
                character.spawnPoint != null ? typeof(RandomEncounterPoint) : typeof(NPCSpawningUtility)),
            Shop = run.Ref(character.shop, owner, "EncounterCharacter.shop"),
            Dialogues = Spawns.Dialogues(run, character.characterGraphs, owner, "EncounterCharacter.characterGraphs"),
            // `RandomEncounterPoint.StartScene` lets nobody follow without a leader, and a leader never follows itself.
            FollowsLeader = character.isFollower
                && character.followPackage != null
                && scene.characters.FirstOrDefault(other => other.isLeader) is { } leader
                && leader != character,
            Routines = character.packages.Count == 0
                ? null
                : RoutineReader.Read(
                    run, character.characterData, character.packages.Select(ListedPackage.Of),
                    character.spawnPoint == null
                        ? null
                        : new Whereabouts(cell.Map, character.spawnPoint.position, Home: null),
                    idleRadius: null, owner),
        };
    }
}

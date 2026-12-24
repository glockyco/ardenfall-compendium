using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Newtonsoft.Json.Linq;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Quests, crime regions and routines name scene objects by GUID and may name one that stands in another cell,
/// or one that a later change moved or deleted. This puts in what the walk through the cells found.
/// </summary>
public sealed class SceneLinks
{
    /// <summary>The name of the saved objects in the part of a cell. The snapshot does not carry them.</summary>
    public const string PartMember = "sceneObjects";

    private static readonly string Quests = ExportJson.Name(nameof(Snapshot.Quests));
    private static readonly string CrimeRegions = ExportJson.Name(nameof(Snapshot.CrimeRegions));

    // Where the routines of a row are. An encounter has them deeper down.
    private static readonly Dictionary<string, (Kind Kind, string Routines)> Routines = new(StringComparer.Ordinal)
    {
        [ExportJson.Name(nameof(Snapshot.Characters))] = (Kind.Character, RoutinesPath),
        [ExportJson.Name(nameof(Snapshot.People))] = (Kind.Person, RoutinesPath),
        [ExportJson.Name(nameof(Snapshot.Spawners))] = (Kind.Spawner, RoutinesPath),
        [ExportJson.Name(nameof(Snapshot.Encounters))] = (
            Kind.Encounter,
            $"{ExportJson.Name(nameof(Encounter.Scenes))}[*].{ExportJson.Name(nameof(EncounterScene.Characters))}[*].{RoutinesPath}"),
    };

    private static string RoutinesPath => ExportJson.Name(nameof(Person.Routines)) + "[*]";

    private readonly Dictionary<string, List<JArray>> _waypoints = new(StringComparer.Ordinal);

    // A copied object keeps its GUID, so one can stand in two scenes. The game finds the one that is loaded.
    private readonly Dictionary<string, List<JObject>> _positions = new(StringComparer.Ordinal);
    private readonly Action<Problem> _report;

    public SceneLinks(Action<Problem> report) => _report = report;

    /// <summary>Whether the rows of a member need the objects of every cell first.</summary>
    public static bool Completes(string member) => member == Quests || member == CrimeRegions || Routines.ContainsKey(member);

    public void Add(JObject sceneObject)
    {
        var id = (string)sceneObject[ExportJson.Name(nameof(SceneObject.Id))]!;
        if (!_positions.TryGetValue(id, out var found)) _positions.Add(id, found = new List<JObject>());
        found.Add((JObject)sceneObject[ExportJson.Name(nameof(SceneObject.Position))]!);
        if (sceneObject[ExportJson.Name(nameof(SceneObject.Waypoints))] is not JArray waypoints) return;
        if (!_waypoints.TryGetValue(id, out var sets)) _waypoints.Add(id, sets = new List<JArray>());
        sets.Add(waypoints);
    }

    public void Complete(string member, JObject row, IReadOnlyCollection<string> containers)
    {
        if (member == Quests) CompleteQuest(row);
        if (member == CrimeRegions) CompleteRegion(row, containers);
        if (Routines.TryGetValue(member, out var known)) CompleteRoutines(known.Kind, row, known.Routines);
    }

    private void CompleteRoutines(Kind kind, JObject row, string path)
    {
        var member = ExportJson.Name(nameof(Routine.Waypoints));
        foreach (var routine in row.SelectTokens(path).Cast<JObject>().ToList())
        {
            if (routine[member] is not JObject waypoints) continue;
            var id = (string)waypoints[ExportJson.Name(nameof(RoutineWaypoints.ObjectId))]!;
            // The game cannot start the routine without the object or with one that has no points.
            if (_waypoints.TryGetValue(id, out var sets) && sets.Count == 1 && sets[0].Count > 0)
            {
                waypoints[ExportJson.Name(nameof(RoutineWaypoints.Points))] = sets[0].DeepClone();
                continue;
            }

            Report(kind, row, "WaypointPackage.waypointSet", $"{sets?.Count ?? 0} scene objects with waypoints have the id {id}.");
            routine[member] = JValue.CreateNull();
        }
    }

    private void CompleteQuest(JObject quest)
    {
        foreach (var questObject in Rows(quest, nameof(Quest.Objects)))
        {
            foreach (var place in Rows(questObject, nameof(QuestObject.Places)))
            {
                var id = place[ExportJson.Name(nameof(QuestPlace.ObjectId))]!;
                if (id.Type == JTokenType.Null) continue;
                if (_positions.TryGetValue((string)id!, out var found))
                {
                    place[ExportJson.Name(nameof(QuestPlace.Position))] = Meant(found, place).DeepClone();
                    continue;
                }

                place[ExportJson.Name(nameof(QuestPlace.Position))] = JValue.CreateNull();
                Report(Kind.Quest, quest, "QuestObject.places", $"No scene holds the object {(string)id!}.");
                place[ExportJson.Name(nameof(QuestPlace.ObjectId))] = JValue.CreateNull();
            }
        }
    }

    /// <summary>Of several copies, the one closest to where the author chose it, on the same map first.</summary>
    private static JObject Meant(IReadOnlyList<JObject> found, JObject place)
    {
        if (found.Count == 1 || place[ExportJson.Name(nameof(QuestPlace.Position))] is not JObject chosen) return found[0];
        return found
            .OrderBy(position => JToken.DeepEquals(Member(position, nameof(Position.Map)), Member(chosen, nameof(Position.Map))) ? 0 : 1)
            .ThenBy(position => new[] { nameof(Position.X), nameof(Position.Y), nameof(Position.Z) }
                .Sum(axis => Math.Pow((double)Member(position, axis)! - (double)Member(chosen, axis)!, 2)))
            .First();
    }

    private static JToken? Member(JObject row, string member) => row[ExportJson.Name(member)];

    private void CompleteRegion(JObject region, IReadOnlyCollection<string> containers)
    {
        foreach (var prison in Rows(region, nameof(CrimeRegion.Prisons)))
        {
            var goods = prison[ExportJson.Name(nameof(Prison.StolenGoods))]!;
            if (goods.Type == JTokenType.Null) continue;
            var id = (string)goods[ExportJson.Name(nameof(Ref.Id))]!;
            if (containers.Contains(id)) continue;
            Report(Kind.CrimeRegion, region, "CrimePrisonLocation.containerReference", $"No scene holds the container {id}.");
            prison[ExportJson.Name(nameof(Prison.StolenGoods))] = JValue.CreateNull();
        }
    }

    private void Report(Kind kind, JObject owner, string member, string detail) => _report(new Problem
    {
        Kind = ProblemKind.UnresolvedReference,
        Owner = new Ref { Kind = kind, Id = (string)owner["id"]! },
        Member = member,
        Detail = detail,
    });

    private static IEnumerable<JObject> Rows(JObject row, string member) => row[ExportJson.Name(member)]!.Children<JObject>();
}

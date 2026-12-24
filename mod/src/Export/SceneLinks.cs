using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Newtonsoft.Json.Linq;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Quests and crime regions are read from assets, which name scene objects by GUID and may name one that a
/// later change moved or deleted. This puts in what the walk through the cells found.
/// </summary>
public sealed class SceneLinks
{
    /// <summary>The name of the saved objects in the part of a cell. The snapshot does not carry them.</summary>
    public const string PartMember = "sceneObjects";

    private static readonly string Quests = ExportJson.Name(nameof(Snapshot.Quests));
    private static readonly string CrimeRegions = ExportJson.Name(nameof(Snapshot.CrimeRegions));

    // A copied object keeps its GUID, so one can stand in two scenes. The game finds the one that is loaded.
    private readonly Dictionary<string, List<JObject>> _positions = new(StringComparer.Ordinal);
    private readonly Action<Problem> _report;

    public SceneLinks(Action<Problem> report) => _report = report;

    /// <summary>Whether the rows of a member need the objects of every cell first.</summary>
    public static bool Completes(string member) => member == Quests || member == CrimeRegions;

    public void Add(JObject sceneObject)
    {
        var id = (string)sceneObject[ExportJson.Name(nameof(SceneObject.Id))]!;
        if (!_positions.TryGetValue(id, out var found)) _positions.Add(id, found = new List<JObject>());
        found.Add((JObject)sceneObject[ExportJson.Name(nameof(SceneObject.Position))]!);
    }

    public void Complete(string member, JObject row, IReadOnlyCollection<string> containers)
    {
        if (member == Quests) CompleteQuest(row);
        if (member == CrimeRegions) CompleteRegion(row, containers);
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

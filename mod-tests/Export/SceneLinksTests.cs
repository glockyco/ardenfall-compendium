using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using Newtonsoft.Json.Linq;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class SceneLinksTests
{
    private readonly List<Problem> _problems = new();

    private SceneLinks Links()
    {
        var links = new SceneLinks(_problems.Add);
        links.Add(JObject.Parse("{ id: 'lever', position: { map: 'mine', x: 4 } }"));
        foreach (var (map, x) in new[] { ("mine", 90), ("forest", 2), ("forest", 50) })
            links.Add(JObject.Parse($"{{ id: 'copied', position: {{ map: '{map}', x: {x}, y: 0, z: 0 }} }}"));
        return links;
    }

    [Fact]
    public void AQuestPlaceTakesThePositionThatTheSceneGives()
    {
        var quest = JObject.Parse(
            "{ id: 'q', objects: [{ places: [{ objectId: 'lever', position: { map: 'forest', x: 9 } }, { objectId: null, position: { x: 1 } }] }] }");

        Links().Complete("quests", quest, new HashSet<string>());

        Assert.Equal(new[] { 4, 1 }, quest.SelectTokens("objects[0].places[*].position.x").Select(x => (int)x));
        Assert.Equal("mine", (string)quest.SelectToken("objects[0].places[0].position.map")!);
        Assert.Empty(_problems);
    }

    [Fact]
    public void OfTwoObjectsWithOneGuidTheQuestMeansTheOneItsAuthorChose()
    {
        var quest = JObject.Parse(
            "{ id: 'q', objects: [{ places: [{ objectId: 'copied', position: { map: 'forest', x: 60, y: 0, z: 0 } }] }] }");

        Links().Complete("quests", quest, new HashSet<string>());

        Assert.Equal(50, (int)quest.SelectToken("objects[0].places[0].position.x")!);
    }

    [Fact]
    public void AnObjectThatNoSceneHoldsLosesItsReferenceAndIsAProblemOfItsQuest()
    {
        var quest = JObject.Parse("{ id: 'q', objects: [{ places: [{ objectId: 'gone', position: { x: 9 } }] }] }");

        Links().Complete("quests", quest, new HashSet<string>());

        Assert.All(
            new[] { "objectId", "position" },
            member => Assert.Equal(JTokenType.Null, quest.SelectToken($"objects[0].places[0].{member}")!.Type));
        Assert.Equal(new Ref { Kind = Kind.Quest, Id = "q" }, Assert.Single(_problems).Owner);
    }

    [Fact]
    public void StolenGoodsStayOnlyWithAContainerThatExists()
    {
        var region = JObject.Parse(
            "{ id: 'r', prisons: [{ stolenGoods: { kind: 'container', id: 'chest' } }, { stolenGoods: { kind: 'container', id: 'gone' } }, { stolenGoods: null }] }");

        Links().Complete("crimeRegions", region, new HashSet<string> { "chest" });

        Assert.Equal(
            new[] { JTokenType.Object, JTokenType.Null, JTokenType.Null },
            region["prisons"]!.Select(prison => prison["stolenGoods"]!.Type));
        Assert.Equal(ProblemKind.UnresolvedReference, Assert.Single(_problems).Kind);
    }

    [Theory]
    [InlineData("people", "{ id: 'p', routines: [{ waypoints: null }, { waypoints: { objectId: 'path', points: [] } }] }", "routines[1]")]
    [InlineData(
        "encounters",
        "{ id: 'p', scenes: [{ characters: [{ routines: null }, { routines: [{ waypoints: { objectId: 'path', points: [] } }] }] }] }",
        "scenes[0].characters[1].routines[0]")]
    public void ARoutineTakesThePointsThatTheSceneGives(string member, string json, string routine)
    {
        var row = JObject.Parse(json);

        WithPaths().Complete(member, row, new HashSet<string>());

        Assert.Equal(new[] { 1, 2 }, row.SelectTokens($"{routine}.waypoints.points[*].x").Select(x => (int)x));
        Assert.Empty(_problems);
    }

    [Theory]
    [InlineData("gone")]
    [InlineData("lever")]
    [InlineData("empty")]
    [InlineData("twice")]
    public void ARoutineWithoutOneClearSetOfPointsLosesItAndIsAProblemOfItsSpawner(string id)
    {
        var row = JObject.Parse($"{{ id: 's', routines: [{{ waypoints: {{ objectId: '{id}', points: [] }} }}] }}");

        WithPaths().Complete("spawners", row, new HashSet<string>());

        Assert.Equal(JTokenType.Null, row.SelectToken("routines[0].waypoints")!.Type);
        Assert.Equal(new Ref { Kind = Kind.Spawner, Id = "s" }, Assert.Single(_problems).Owner);
    }

    [Fact]
    public void ASpawnerWithoutRoutinesOfItsOwnStaysAsItIs()
    {
        var row = JObject.Parse("{ id: 's', routines: null }");

        WithPaths().Complete("spawners", row, new HashSet<string>());

        Assert.Equal(JTokenType.Null, row["routines"]!.Type);
        Assert.Empty(_problems);
    }

    private SceneLinks WithPaths()
    {
        var links = Links();
        foreach (var (id, points) in new[] { ("path", "{ x: 1 }, { x: 2 }"), ("empty", ""), ("twice", "{ x: 1 }"), ("twice", "{ x: 5 }") })
            links.Add(JObject.Parse($"{{ id: '{id}', position: {{ x: 0 }}, waypoints: [{points}] }}"));
        return links;
    }
}

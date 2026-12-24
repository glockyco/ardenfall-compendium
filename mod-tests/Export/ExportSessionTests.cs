using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall.FoliageV2;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Preflight;
using ArdenfallCompendium.Reading;
using Newtonsoft.Json.Linq;
using UnityEngine;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class ExportSessionTests : IDisposable
{
    private static readonly PlannedScene Cell = new(7, "cell_test_0.0");

    private readonly string _folder = Directory.CreateTempSubdirectory("ardenfall-export-").FullName;
    private readonly NameReader _names = new("First", "Second");

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    [Fact]
    public async Task PublishesNothingUntilEveryStepIsDone()
    {
        var session = Session();
        var run = await session.Begin(_folder, resume: false);
        var id = run.Record.RunId;

        await Refused("exportIncomplete", () => session.Finish(id));
        await Refused("membersPending", () => session.Walk(id, _ => { }, CancellationToken.None));
        await Read(session, id, "gameAnswers");
        await Read(session, id, "dialogues");
        await Refused("exportIncomplete", () => session.Finish(id));
        Assert.False(Directory.Exists(Path.Combine(_folder, "snapshots")));

        WriteCell(run, Talk("talk", "a scene object"));
        await Refused("exportIncomplete", () => session.Finish(id));
        WriteCrossings(run);
        var (published, rows) = await session.Finish(id);

        Assert.Equal(
            new[] { "build.json", "crossings.json", "dialogues.json", "gameAnswers.json", "gaps.json", "images.json", "problems.json" },
            Directory.GetFiles(published).Select(Path.GetFileName).OrderBy(name => name, StringComparer.Ordinal));
        Assert.Equal(2, rows["gameAnswers"]);
        Assert.Equal(1, rows["problems"]);
        Assert.Null(ExportRun.Unfinished(_folder));
    }

    [Fact]
    public async Task AStepThatFailsStaysPendingAndLeavesNoRowsBehind()
    {
        var session = Session();
        var id = (await session.Begin(_folder, resume: false)).Record.RunId;

        _names.FailAfter = 1;
        await Assert.ThrowsAsync<InvalidOperationException>(() => Read(session, id, "gameAnswers"));
        Assert.Contains("gameAnswers", session.PendingMembers(id, MemberSource.Readers));

        _names.FailAfter = null;
        var (part, _) = await Read(session, id, "gameAnswers");
        Assert.Equal(2, part.Rows);
        // The reader reports one problem each time it starts. The failed attempt's must not count.
        Assert.Single(part.Run.Problems);
        Assert.DoesNotContain("gameAnswers", session.PendingMembers(id, MemberSource.Readers));
    }

    [Fact]
    public async Task AnotherSessionGoesOnWhereACrashedOneStopped()
    {
        var crashed = Session();
        var id = (await crashed.Begin(_folder, resume: false)).Record.RunId;
        await Read(crashed, id, "gameAnswers");

        var next = Session();
        await Refused("unfinishedExport", () => next.Begin(_folder, resume: false));
        var resumed = await next.Begin(_folder, resume: true);

        Assert.Equal(id, resumed.Record.RunId);
        Assert.Equal(new[] { "dialogues" }, next.PendingMembers(id, MemberSource.Readers));
        Assert.Equal(new[] { Cell }, resumed.PendingCells());
    }

    [Fact]
    public async Task AnUnfinishedExportOfAnotherBuildCanOnlyBeDiscarded()
    {
        var id = (await Session().Begin(_folder, resume: false)).Record.RunId;
        var updated = Session(Build with { ModSha256 = "another mod" });

        await Refused("otherBuild", () => updated.Begin(_folder, resume: true));
        Assert.Equal(id, updated.Discard(_folder));
        Assert.Null(updated.Discard(_folder));
        await updated.Begin(_folder, resume: false);
    }

    [Fact]
    public async Task ADialogueFromSeveralPlacesKeepsAllItsSpeakers()
    {
        var session = Session();
        var run = await session.Begin(_folder, resume: false);
        await Read(session, run.Record.RunId, "gameAnswers");
        await Read(session, run.Record.RunId, "dialogues");
        WriteCell(run, Talk("talk", "a scene object"), Talk("other", "a statue"));
        WriteCrossings(run);

        var (published, _) = await session.Finish(run.Record.RunId);

        var dialogues = JArray.Parse(File.ReadAllText(Path.Combine(published, "dialogues.json")));
        Assert.Equal(new[] { "other", "talk" }, dialogues.Select(dialogue => (string)dialogue["id"]!));
        Assert.Equal(
            new[] { "a person", "a scene object" },
            dialogues[1]["speakers"]!.Select(speaker => (string)speaker["objectName"]!));
    }

    [Fact]
    public async Task AFailedTestOfTheCrossingsLeavesASnapshotThatSaysSoAndARunThatCanGoOn()
    {
        var session = Session();
        var run = await session.Begin(_folder, resume: false);
        var id = run.Record.RunId;
        await Read(session, id, "gameAnswers");
        await Read(session, id, "dialogues");
        WriteCell(run, Talk("talk", "a scene object"));

        var (without, _) = await session.Finish(id, "the test broke");

        var problems = JArray.Parse(File.ReadAllText(Path.Combine(without, "problems.json")));
        Assert.Contains(problems, problem => ((string)problem["detail"]!).Contains("the test broke"));
        Assert.Empty(JArray.Parse(File.ReadAllText(Path.Combine(without, "crossings.json"))));

        // The next start of the game finds only the crossings missing.
        var next = Session();
        var resumed = await next.Begin(_folder, resume: true);
        Assert.Empty(next.PendingMembers(id, MemberSource.Readers));
        Assert.Empty(resumed.PendingCells());
        Assert.Equal(new[] { Cell }, resumed.PendingCrossings());
        WriteCrossings(resumed);
        var (whole, _) = await next.Finish(id);
        Assert.NotEqual(without, whole);
        Assert.Single(JArray.Parse(File.ReadAllText(Path.Combine(whole, "problems.json"))));
    }

    [Fact]
    public async Task RefusesToStartOutsideTheMainMenu()
    {
        var session = Session(ready: false);

        var refusal = await Refused("notReady", () => session.Begin(_folder, resume: false));

        Assert.Contains("a world is loaded", refusal.Message);
        Assert.Null(ExportRun.Unfinished(_folder));
    }

    private static readonly Build Build = new()
    {
        ProductName = "Game",
        GameVersion = "1.0",
        BuildProfile = "Full",
        GameAssemblySha256 = "game",
        CompiledAgainstSha256 = "game",
        ModSha256 = "mod",
        ExportedAt = "2026-01-01T00:00:00Z",
    };

    private static readonly PlayerBody Player = new(0.3f, 1.85f, 0.3f, 45, -1, 2.75f, 5.5f, 7.2f, 16.66f, Array.Empty<float>());

    private ExportSession Session(Build? build = null, bool ready = true)
    {
        var state = new Readiness
        {
            Checks = { new ReadinessCheck { Name = "menu", Ok = ready, Reason = ready ? null : "a world is loaded" } },
        };
        return new ExportSession(
            build ?? Build,
            new ExportHost(
                routine => { while (routine.MoveNext()) { } },
                () => state,
                () => new object?[] { FrameSlices.NextFrame },
                () => new CellScenePlan(new[] { Cell }, Array.Empty<PlannedScene>()),
                (_, made) =>
                {
                    made(new CrossingPlan(
                        new SolidWorld(Player, new Dictionary<string, IReadOnlyList<TreeAsset?>>()), Array.Empty<string>(), Array.Empty<CrossingSpot>()));
                    return Array.Empty<object?>();
                },
                _ => new NoImages()),
            new[]
            {
                SnapshotMember.FromRun<Build>(nameof(Snapshot.Build)),
                SnapshotMember.From(nameof(Snapshot.GameAnswers), _names),
                SnapshotMember.From(nameof(Snapshot.Dialogues), new DialogueReader()),
            },
            new CellWalk(Array.Empty<ISceneReader>(), new NoRecords()));
    }

    private static Task<(PartFile Part, long LongestHoldMs)> Read(ExportSession session, string runId, string member) =>
        session.Read(runId, member, _ => { }, CancellationToken.None);

    private static void WriteCell(ExportRun run, params Dialogue[] dialogues)
    {
        using var part = new PartFile(run.CellPath(Cell), new NoImages());
        part.BeginMember("dialogues");
        foreach (var dialogue in dialogues) part.Row(dialogue);
        part.EndMember();
        // A walk writes these for the quests and the crime regions, and no snapshot has a member for them.
        part.BeginMember("sceneObjects");
        part.Row(new { Id = "object", Position = new { X = 1 } });
        part.EndMember();
        // The reader of `gameAnswers` reports the same one.
        part.Run.Report(ProblemKind.ReadFailed, null, "GameAnswer", "a value that never reads");
        part.Commit();
    }

    private static void WriteCrossings(ExportRun run)
    {
        using var part = new PartFile(run.CrossingPath(Cell), new NoImages());
        part.BeginMember("crossingFindings");
        part.EndMember();
        part.Commit();
    }

    private static async Task<ExportRefusal> Refused(string code, Func<Task> step)
    {
        var refusal = await Assert.ThrowsAsync<ExportRefusal>(step);
        Assert.Equal(code, refusal.Code);
        return refusal;
    }

    private static Dialogue Talk(string id, string speaker) => new()
    {
        Id = id,
        Speakers = new[]
        {
            new Speaker
            {
                ObjectId = speaker,
                ObjectName = speaker,
                Position = new Position
                {
                    Map = new Ref { Kind = Kind.Map, Id = "map" }, Cell = null, X = 1, Y = 2, Z = 3,
                },
                PresentAtStart = true,
            },
        },
        Quest = null,
        Graph = new Graph
        {
            Nodes = Array.Empty<Node>(),
            Edges = Array.Empty<Edge>(),
            Variables = Array.Empty<StoredVariable>(),
        },
    };

    private sealed class NameReader : IReader<GameAnswer>
    {
        public NameReader(params string[] names) => Names = names;

        public string[] Names { get; set; }

        public int? FailAfter { get; set; }

        public IEnumerable<GameAnswer> Read(ReadingRun run)
        {
            run.Report(ProblemKind.ReadFailed, null, "GameAnswer", "a value that never reads");
            for (var index = 0; index < Names.Length; index++)
            {
                if (index == FailAfter) throw new InvalidOperationException("broken reader");
                yield return new GameAnswer
                {
                    About = new Ref { Kind = Kind.Item, Id = Names[index] },
                    Question = GameQuestion.Name,
                    Inputs = Array.Empty<string>(),
                    Answer = new[] { Names[index] },
                };
            }
        }
    }

    private sealed class DialogueReader : IReader<Dialogue>
    {
        public IEnumerable<Dialogue> Read(ReadingRun run) => new[] { Talk("talk", "a person") };
    }

    private sealed class NoImages : IImageFiles
    {
        public Image Write(Sprite sprite) => throw new NotSupportedException();

        public Image Write(Texture2D texture) => throw new NotSupportedException();
    }

    private sealed class NoRecords : IRecordCensus
    {
        public IReadOnlyDictionary<string, int> Count() => new Dictionary<string, int>();
    }
}

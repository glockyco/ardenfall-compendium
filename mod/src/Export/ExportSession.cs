using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Preflight;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export;

/// <summary>What the export needs from the running game.</summary>
public sealed record ExportHost(
    Action<IEnumerator> StartCoroutine,
    Func<Readiness> Menu,
    Func<IEnumerable<object?>> LoadWorld,
    Func<CellScenePlan> PlanCells,
    Func<CellScenePlan, Action<CrossingPlan>, IEnumerable<object?>> PlanCrossings,
    Func<string, IImageFiles> Images);

/// <summary>
/// Runs an export one step at a time: begin, read the members, walk the cells, read what lies in the world
/// scene, test the crossings, finish. A step leaves its result in the folder of the run, and nothing is
/// published before every step is there. Only the crossings can be left out, and the snapshot then says so.
/// </summary>
public sealed class ExportSession
{
    /// <summary>
    /// Cells for one call of the walk. A batch bounds how long a cancelled walk goes on, and unused meshes
    /// and textures leave memory after each.
    /// </summary>
    public const int CellsPerBatch = 10;

    private readonly Build _build;
    private readonly ExportHost _host;
    private readonly IReadOnlyList<SnapshotMember> _members;
    private readonly CellWalk _walk;

    private ExportRun? _run;
    private IImageFiles? _images;

    // The search gives the same each time, so a run that goes on in another session needs no file of it.
    private CrossingPlan? _crossings;
    private int _busy;

    public ExportSession(Build build, ExportHost host, IReadOnlyList<SnapshotMember> members, CellWalk walk)
    {
        _build = build;
        _host = host;
        _members = members;
        _walk = walk;
    }

    public async Task<ExportRun> Begin(string outputBaseDir, bool resume)
    {
        using var turn = TakeTurn();
        Require(_host.Menu());
        ExportRun? run = null;
        await FrameSlices.Run(_host.StartCoroutine, Begin(outputBaseDir, resume, begun => run = begun))
            .ConfigureAwait(false);
        return run!;
    }

    private IEnumerable<object?> Begin(string outputBaseDir, bool resume, Action<ExportRun> begun)
    {
        var unfinished = ExportRun.Unfinished(outputBaseDir);
        if (resume && unfinished == null)
            throw new ExportRefusal("nothingToResume", $"{outputBaseDir} holds no unfinished export.");
        if (!resume && unfinished != null)
            throw new ExportRefusal(
                "unfinishedExport",
                $"{outputBaseDir} holds the unfinished export {unfinished.Record.RunId}. Resume or discard it.");
        if (unfinished != null && !RunningBuild.Same(unfinished.Record.Build, _build))
            throw new ExportRefusal(
                "otherBuild",
                $"Another build of the game or the mod began the export {unfinished.Record.RunId}. Discard it.");

        foreach (var pause in _host.LoadWorld()) yield return pause;
        _crossings = null;
        _run = unfinished
            ?? ExportRun.Begin(outputBaseDir, _build with { ExportedAt = RunningBuild.Now() }, _host.PlanCells());
        _images = _host.Images(_run.StagingDir);
        begun(_run);
    }

    /// <summary>
    /// The members of one source that are still to read, in order. Those from the world scene come after the
    /// walk, all others before it.
    /// </summary>
    public IReadOnlyList<string> PendingMembers(string runId, MemberSource source)
    {
        var run = Run(runId);
        return _members
            .Where(member => member.Source == source && !File.Exists(run.PartPath(member)))
            .Select(member => member.Name)
            .ToList();
    }

    public async Task<(PartFile Part, long LongestHoldMs)> Read(
        string runId, string name, Action<PartFile> progress, CancellationToken cancellation)
    {
        using var turn = TakeTurn();
        var run = Run(runId);
        Require(_host.Menu());
        var member = _members.FirstOrDefault(m => m.Name == name && m.HasReader)
            ?? throw new ExportRefusal("unknownMember", $"No reader feeds a member '{name}'.");
        PartFile? part = null;
        var work = ReadStep.Read(
            member, run.PartPath(member), _images!, written => progress(part = written), cancellation);
        var longest = await FrameSlices.Run(_host.StartCoroutine, work).ConfigureAwait(false);
        return (part!, longest);
    }

    /// <summary>Walks the next cells that are not done.</summary>
    /// <param name="progress">Receives each cell as soon as it is done.</param>
    /// <returns>
    /// The walked cells, how many are left, the longest time that the walk held the thread and the memory in use.
    /// </returns>
    public async Task<(IReadOnlyList<WalkedCell> Walked, int Pending, long LongestHoldMs, MemoryUse Memory)> Walk(
        string runId, Action<WalkedCell> progress, CancellationToken cancellation)
    {
        using var turn = TakeTurn();
        var run = Run(runId);
        Require(_host.Menu());
        RequireMembers(runId);

        var walked = new List<WalkedCell>();
        MemoryUse? memory = null;
        var pending = run.PendingCells();
        var batch = pending.Take(CellsPerBatch).ToList();
        var longest = await FrameSlices
            .Run(_host.StartCoroutine, _walk.Walk(
                run,
                batch,
                _images!,
                cell =>
                {
                    walked.Add(cell);
                    progress(cell);
                },
                use => memory = use,
                cancellation))
            .ConfigureAwait(false);
        return (walked, pending.Count - walked.Count, longest, memory!);
    }

    /// <summary>
    /// Tests the crossings in the next cells that are not done, or in one cell by its name. The first call of a
    /// session plans the test, which takes the longest.
    /// </summary>
    public async Task<(IReadOnlyList<CrossedCell> Crossed, CrossingPlan Plan, int Pending, long PlannedMs, MemoryUse Memory)> Cross(
        string runId, string? cellName, Action<string> progress, CancellationToken cancellation)
    {
        using var turn = TakeTurn();
        var run = Run(runId);
        Require(_host.Menu());
        RequireMembers(runId);
        var pending = run.PendingCrossings();
        var cells = cellName == null ? pending.Take(CellsPerBatch).ToList() : run.Record.Scenes.Cells.Where(cell => cell.Name == cellName).ToList();
        if (cells.Count == 0) throw new ExportRefusal("noCell", $"There is no cell '{cellName}' to test.");
        var clock = Stopwatch.StartNew();
        await FrameSlices.Run(_host.StartCoroutine, Ticking(PlanCrossings(run), clock, progress)).ConfigureAwait(false);
        var planned = clock.ElapsedMilliseconds;
        var crossed = new List<CrossedCell>();
        MemoryUse? memory = null;
        await FrameSlices.Run(
            _host.StartCoroutine,
            _walk.Cross(
                run,
                cells,
                _images!,
                _crossings!,
                cell =>
                {
                    crossed.Add(cell);
                    progress(cell.Cell);
                },
                use => memory = use,
                cancellation)).ConfigureAwait(false);
        // Counted from the list, because off the main thread Mono under Wine reports missing files as existing.
        var done = crossed.Select(cell => cell.Cell).ToHashSet();
        return (crossed, _crossings!, pending.Count(cell => !done.Contains(cell.Name)), planned, memory!);
    }

    /// <summary>Tells every second that the work goes on, because the controller gives up on a step that is silent.</summary>
    private static IEnumerable<object?> Ticking(IEnumerable<object?> work, Stopwatch clock, Action<string> progress)
    {
        var told = 0L;
        foreach (var pause in work)
        {
            if (clock.ElapsedMilliseconds >= told + 1000) progress($"planning for {(told = clock.ElapsedMilliseconds) / 1000} s");
            yield return pause;
        }
    }

    private IEnumerable<object?> PlanCrossings(ExportRun run) =>
        _crossings == null
            ? _host.PlanCrossings(run.Record.Scenes, plan => _crossings = plan)
            : Enumerable.Empty<object?>();

    /// <summary>Checks that nothing is missing, then publishes the snapshot as a whole.</summary>
    /// <param name="crossingsFailure">
    /// Why the test of the crossings failed, to publish all the rest without them. The run then stays open.
    /// </param>
    public async Task<(string PublishedDir, IReadOnlyDictionary<string, int> Rows)> Finish(string runId, string? crossingsFailure = null)
    {
        using var turn = TakeTurn();
        var run = Run(runId);
        IReadOnlyDictionary<string, int>? rows = null;
        await FrameSlices.Run(_host.StartCoroutine, Finish(run, crossingsFailure, counts => rows = counts)).ConfigureAwait(false);
        return (crossingsFailure == null ? run.PublishedDir : run.PublishedWithoutCrossingsDir, rows!);
    }

    private IEnumerable<object?> Finish(
        ExportRun run, string? crossingsFailure, Action<IReadOnlyDictionary<string, int>> published)
    {
        SnapshotPublisher.RequireEveryStep(run, _members, withCrossings: crossingsFailure == null);
        if (crossingsFailure == null)
        {
            foreach (var pause in PlanCrossings(run)) yield return pause;
        }

        var plan = crossingsFailure == null ? _crossings : null;
        foreach (var pause in SnapshotPublisher.Publish(run, _members, plan, crossingsFailure, RunningBuild.Now(), published))
            yield return pause;
        if (crossingsFailure != null) yield break;
        _run = null;
        _crossings = null;
        try
        {
            run.Close();
        }
        catch (IOException)
        {
            // The snapshot is out. A leftover folder of parts costs only disk space.
        }
    }

    /// <returns>The run that was discarded, or null when the folder held none.</returns>
    public string? Discard(string outputBaseDir)
    {
        using var turn = TakeTurn();
        var unfinished = ExportRun.Unfinished(outputBaseDir);
        if (unfinished == null) return null;
        unfinished.Close();
        if (_run?.Record.RunId == unfinished.Record.RunId) _run = null;
        return unfinished.Record.RunId;
    }

    public ExportRun Run(string runId) =>
        _run is { } run && run.Record.RunId == runId
            ? run
            : throw new ExportRefusal("unknownRun", $"Export '{runId}' is not open in this session.");

    /// <summary>
    /// A walk unloads assets that nothing refers to, among them some that readers find only because they are
    /// loaded.
    /// </summary>
    private void RequireMembers(string runId)
    {
        var unread = PendingMembers(runId, MemberSource.Readers);
        if (unread.Count > 0)
            throw new ExportRefusal("membersPending", $"Read these members first: {string.Join(", ", unread)}.");
    }

    private static void Require(Readiness readiness)
    {
        var failed = readiness.Checks.Where(check => !check.Ok).ToList();
        if (failed.Count > 0)
            throw new ExportRefusal(
                "notReady", string.Join("; ", failed.Select(check => $"{check.Name}: {check.Reason}")));
    }

    /// <summary>A cancelled step ends at its next pause, so another call can arrive while it still writes.</summary>
    private IDisposable TakeTurn()
    {
        if (Interlocked.CompareExchange(ref _busy, 1, 0) != 0)
            throw new ExportRefusal("exportBusy", "A step of the export is still running.");
        return new Turn(this);
    }

    private sealed class Turn : IDisposable
    {
        private readonly ExportSession _session;

        public Turn(ExportSession session) => _session = session;

        public void Dispose() => Interlocked.Exchange(ref _session._busy, 0);
    }
}

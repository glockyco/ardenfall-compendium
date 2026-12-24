using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Control.Args;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Export;
using HotRepl.Control;
using Newtonsoft.Json.Linq;
using UnityEngine;

namespace ArdenfallCompendium.Control.Handlers;

public sealed class ExportBeginCommand : ExportCommand<ExportBeginArgs, ExportBeginResult>
{
    public ExportBeginCommand(ExportSession session)
        : base(session, "export.begin", ControlCommandKind.Job, mutatesState: true) { }

    protected override async Task<ExportBeginResult> Run(
        ControlCommandContext<ExportBeginResult> context, ExportBeginArgs args, CancellationToken cancellationToken)
    {
        var run = await Session.Begin(Folder(args.OutputBaseDir), args.Resume).ConfigureAwait(false);
        return new ExportBeginResult { RunId = run.Record.RunId };
    }
}

public sealed class ExportPlanCommand : ExportCommand<ExportRunArgs, ExportPlanResult>
{
    public ExportPlanCommand(ExportSession session)
        : base(session, "export.plan", ControlCommandKind.Sync, mutatesState: false) { }

    protected override Task<ExportPlanResult> Run(
        ControlCommandContext<ExportPlanResult> context, ExportRunArgs args, CancellationToken cancellationToken)
    {
        var run = Session.Run(args.RunId);
        return Task.FromResult(new ExportPlanResult
        {
            RunId = args.RunId,
            PendingMembers = Session.PendingMembers(args.RunId, MemberSource.Readers),
            PendingMembersAfterWalk = Session.PendingMembers(args.RunId, MemberSource.WorldScene),
            Cells = run.Record.Scenes.Cells.Count,
            PendingCells = run.PendingCells().Count,
            PendingCrossings = run.PendingCrossings().Count,
            UnloadableCells = run.Record.Scenes.Unloadable.Select(scene => scene.Name).ToList(),
        });
    }
}

public sealed class ExportReadCommand : ExportCommand<ExportReadArgs, ExportReadResult>
{
    public ExportReadCommand(ExportSession session)
        : base(session, "export.read", ControlCommandKind.Job, mutatesState: true) { }

    protected override async Task<ExportReadResult> Run(
        ControlCommandContext<ExportReadResult> context, ExportReadArgs args, CancellationToken cancellationToken)
    {
        // The controller gives up on a step that stops moving, so every pause counts, not only every row.
        var pauses = 0;
        var (part, longest) = await Session.Read(
            args.RunId,
            args.Member,
            written => context.Progress.Report(new ControlCommandProgress(
                new JObject { ["rows"] = written.Rows, ["pauses"] = ++pauses })),
            cancellationToken).ConfigureAwait(false);
        return new ExportReadResult
        {
            Member = args.Member,
            Rows = part.Rows,
            Problems = part.Run.Problems.Count,
            LongestHoldMs = longest,
        };
    }
}

public sealed class ExportWalkCommand : ExportCommand<ExportRunArgs, ExportWalkResult>
{
    public ExportWalkCommand(ExportSession session)
        : base(session, "export.walk", ControlCommandKind.Job, mutatesState: true) { }

    protected override async Task<ExportWalkResult> Run(
        ControlCommandContext<ExportWalkResult> context, ExportRunArgs args, CancellationToken cancellationToken)
    {
        var (walked, pending, longest, memory) = await Session.Walk(
            args.RunId,
            cell => context.Progress.Report(new ControlCommandProgress(new JObject { ["cell"] = cell.Cell })),
            cancellationToken).ConfigureAwait(false);
        return new ExportWalkResult
        {
            Walked = walked
                .Select(cell => new ExportWalkedCell { Cell = cell.Cell, Rows = cell.Rows, Problems = cell.Problems })
                .ToList(),
            PendingCells = pending,
            LongestHoldMs = longest,
            Memory = memory,
        };
    }
}

public sealed class ExportCrossingsCommand : ExportCommand<ExportCrossingsArgs, ExportCrossingsResult>
{
    private const float NearDistance = 4;

    public ExportCrossingsCommand(ExportSession session)
        : base(session, "export.crossings", ControlCommandKind.Job, mutatesState: true) { }

    protected override async Task<ExportCrossingsResult> Run(
        ControlCommandContext<ExportCrossingsResult> context, ExportCrossingsArgs args, CancellationToken cancellationToken)
    {
        var (crossed, plan, pending, plannedMs, memory) = await Session.Cross(
            args.RunId,
            args.Cell,
            step => context.Progress.Report(new ControlCommandProgress(new JObject { ["step"] = step })),
            cancellationToken).ConfigureAwait(false);
        var found = new Crossings(plan);
        foreach (var finding in crossed.SelectMany(cell => cell.Findings)) found.Add(finding);
        var near = args.Near is { } at
            ? found.Near(new Vector3((float)at[0], (float)at[1], (float)at[2]), NearDistance).ToList()
            : new List<Crossing>();
        var rows = found.Rows().ToList();
        return new ExportCrossingsResult
        {
            Cells = crossed
                .Select(cell => new ExportCrossedCell { Cell = cell.Cell, Spots = cell.Findings.Count, Ms = cell.Milliseconds })
                .ToList(),
            PendingCells = pending,
            Spots = plan.Spots.Count,
            PlannedMs = plannedMs,
            Memory = memory,
            Clear = rows.Count(row => row.Result == CrossingResult.Clear),
            Blocked = rows.Count(row => row.Result == CrossingResult.Blocked),
            Near = near.Select(row => FormattableString.Invariant(
                $"{row.Result} {row.Move} from ({row.From.X}, {row.From.Y}, {row.From.Z}) to ({row.To.X}, {row.To.Y}, {row.To.Z}) {row.By}")).ToList(),
        };
    }
}

public sealed class ExportFinishCommand : ExportCommand<ExportFinishArgs, ExportFinishResult>
{
    public ExportFinishCommand(ExportSession session)
        : base(session, "export.finish", ControlCommandKind.Job, mutatesState: true) { }

    protected override async Task<ExportFinishResult> Run(
        ControlCommandContext<ExportFinishResult> context, ExportFinishArgs args, CancellationToken cancellationToken)
    {
        var (publishedDir, rows) = await Session.Finish(args.RunId, args.CrossingsFailure).ConfigureAwait(false);
        return new ExportFinishResult { PublishedDir = publishedDir, Rows = rows };
    }
}

public sealed class ExportDiscardCommand : ExportCommand<ExportFolderArgs, ExportDiscardResult>
{
    public ExportDiscardCommand(ExportSession session)
        : base(session, "export.discard", ControlCommandKind.Sync, mutatesState: true) { }

    protected override Task<ExportDiscardResult> Run(
        ControlCommandContext<ExportDiscardResult> context, ExportFolderArgs args, CancellationToken cancellationToken) =>
        Task.FromResult(new ExportDiscardResult { DiscardedRunId = Session.Discard(Folder(args.OutputBaseDir)) });
}

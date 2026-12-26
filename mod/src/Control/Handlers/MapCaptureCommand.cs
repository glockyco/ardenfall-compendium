using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Control.Args;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Photos;
using HotRepl.Control;
using Newtonsoft.Json.Linq;

namespace ArdenfallCompendium.Control.Handlers;

/// <summary>Draws one cell of the loaded map from above.</summary>
public sealed class MapCaptureCommand : RefusingCommand<MapCaptureArgs, MapCaptureResult>
{
    private readonly PhotoSession _session;

    public MapCaptureCommand(PhotoSession session)
        : base("map.capture", ControlCommandKind.Job, mutatesState: true) => _session = session;

    protected override Task<MapCaptureResult> Run(
        ControlCommandContext<MapCaptureResult> context, MapCaptureArgs args, CancellationToken cancellationToken)
    {
        Folder(args.File);
        Folder(args.DryFile);
        if (args.LandmarkFile != null) Folder(args.LandmarkFile);
        if (args.TreeFile != null) Folder(args.TreeFile);
        return _session.Capture(
            args,
            step => context.Progress.Report(new ControlCommandProgress(new JObject { ["step"] = step })),
            cancellationToken);
    }
}

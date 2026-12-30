using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Control.Args;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Photos;
using HotRepl.Control;
using Newtonsoft.Json.Linq;

namespace ArdenfallCompendium.Control.Handlers;

/// <summary>Starts a new game for pictures from the main menu.</summary>
public sealed class PhotosEnterCommand : RefusingCommand<EmptyArgs, PhotosEnterResult>
{
    private readonly PhotoSession _session;

    public PhotosEnterCommand(PhotoSession session)
        : base("photos.enter", ControlCommandKind.Job, mutatesState: true) => _session = session;

    protected override Task<PhotosEnterResult> Run(
        ControlCommandContext<PhotosEnterResult> context, EmptyArgs args, CancellationToken cancellationToken) =>
        _session.Enter(cancellationToken);
}

/// <summary>Takes one picture and says what is in it.</summary>
public sealed class PhotosTakeCommand : RefusingCommand<PhotosTakeArgs, PhotoTaken>
{
    private readonly PhotoSession _session;

    public PhotosTakeCommand(PhotoSession session)
        : base("photos.take", ControlCommandKind.Job, mutatesState: true) => _session = session;

    protected override Task<PhotoTaken> Run(
        ControlCommandContext<PhotoTaken> context, PhotosTakeArgs args, CancellationToken cancellationToken)
    {
        Folder(args.Shot.File);
        return _session.Take(
            args.Shot,
            step => context.Progress.Report(new ControlCommandProgress(new JObject { ["step"] = step })),
            cancellationToken);
    }
}

/// <summary>Copies the screen of a player at a place, to compare pictures with.</summary>
public sealed class PhotosSeeCommand : RefusingCommand<PhotosSeeArgs, PhotoSeen>
{
    private readonly PhotoSession _session;

    public PhotosSeeCommand(PhotoSession session)
        : base("photos.see", ControlCommandKind.Job, mutatesState: true) => _session = session;

    protected override Task<PhotoSeen> Run(
        ControlCommandContext<PhotoSeen> context, PhotosSeeArgs args, CancellationToken cancellationToken)
    {
        Folder(args.Stand.File);
        return _session.See(
            args.Stand,
            step => context.Progress.Report(new ControlCommandProgress(new JObject { ["step"] = step })),
            cancellationToken);
    }
}

/// <summary>Draws one model alone, in the main menu.</summary>
public sealed class PhotosRenderCommand : RefusingCommand<PhotosRenderArgs, ModelRendered>
{
    private readonly Studio _studio;

    public PhotosRenderCommand(Studio studio)
        : base("photos.render", ControlCommandKind.Job, mutatesState: true) => _studio = studio;

    protected override Task<ModelRendered> Run(
        ControlCommandContext<ModelRendered> context, PhotosRenderArgs args, CancellationToken cancellationToken)
    {
        Folder(args.Model.File);
        return _studio.Render(args.Model, cancellationToken);
    }
}

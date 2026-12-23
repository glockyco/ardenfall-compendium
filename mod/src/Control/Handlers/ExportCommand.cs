using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Export;
using HotRepl.Control;

namespace ArdenfallCompendium.Control.Handlers;

/// <summary>A command of the export. A refusal reaches the controller as a failed precondition with its code.</summary>
public abstract class ExportCommand<TArgs, TOutput> : IControlCommandHandler<TArgs, TOutput>
{
    protected ExportCommand(ExportSession session, string name, ControlCommandKind kind, bool mutatesState)
    {
        Session = session;
        Name = name;
        Kind = kind;
        MutatesState = mutatesState;
    }

    public string Name { get; }

    public int Version => 1;

    public ControlCommandKind Kind { get; }

    public bool MutatesState { get; }

    protected ExportSession Session { get; }

    public async ValueTask<ControlCommandResult<TOutput>> ExecuteAsync(
        ControlCommandContext<TOutput> context, TArgs args, CancellationToken cancellationToken)
    {
        try
        {
            return ControlCommandResult.Ok(await Run(context, args, cancellationToken).ConfigureAwait(false));
        }
        catch (ExportRefusal refusal)
        {
            return context.PreconditionFailed(refusal.Code, refusal.Message);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // HotRepl passes on only the message, which says nothing about the place.
            throw new InvalidOperationException($"{Name} failed: {exception}", exception);
        }
    }

    protected abstract Task<TOutput> Run(
        ControlCommandContext<TOutput> context, TArgs args, CancellationToken cancellationToken);

    /// <summary>A relative folder would end up beside the game.</summary>
    protected static string Folder(string path) =>
        Path.IsPathRooted(path)
            ? path
            : throw new ExportRefusal("relativeFolder", $"The output folder '{path}' is not an absolute path.");
}

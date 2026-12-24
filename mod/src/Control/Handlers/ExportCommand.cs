using ArdenfallCompendium.Export;
using HotRepl.Control;

namespace ArdenfallCompendium.Control.Handlers;

/// <summary>A command of the export.</summary>
public abstract class ExportCommand<TArgs, TOutput> : RefusingCommand<TArgs, TOutput>
{
    protected ExportCommand(ExportSession session, string name, ControlCommandKind kind, bool mutatesState)
        : base(name, kind, mutatesState) => Session = session;

    protected ExportSession Session { get; }
}

using System;
using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Preflight;
using HotRepl.Control;

namespace ArdenfallCompendium.Control.Handlers;

/// <summary>Says which game and mod answer and what they are ready for.</summary>
public sealed class CompendiumPreflightCommand : IControlCommandHandler<EmptyArgs, CompendiumPreflightResult>
{
    private readonly RunningBuild _running;
    private readonly Func<Readiness> _menu;
    private readonly Func<Readiness> _world;

    public CompendiumPreflightCommand(RunningBuild running, Func<Readiness> menu, Func<Readiness> world)
    {
        _running = running;
        _menu = menu;
        _world = world;
    }

    public string Name => "compendium.preflight";

    public int Version => 1;

    public ControlCommandKind Kind => ControlCommandKind.Sync;

    public bool MutatesState => false;

    public ValueTask<ControlCommandResult<CompendiumPreflightResult>> ExecuteAsync(
        ControlCommandContext<CompendiumPreflightResult> context,
        EmptyArgs args,
        CancellationToken cancellationToken) =>
        new(ControlCommandResult.Ok(new CompendiumPreflightResult
        {
            ProductName = _running.Build.ProductName,
            GameVersion = _running.Build.GameVersion,
            GameAssemblySha256 = _running.Build.GameAssemblySha256,
            CompiledAgainstSha256 = _running.Build.CompiledAgainstSha256,
            PluginPath = _running.PluginPath,
            PluginSha256 = _running.Build.ModSha256,
            PluginModifiedAt = _running.PluginModifiedAt,
            Menu = _menu(),
            World = _world(),
        }));
}

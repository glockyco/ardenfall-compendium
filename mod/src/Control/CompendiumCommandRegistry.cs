using System;
using System.Collections;
using System.Collections.Generic;
using ArdenfallCompendium.Control.Handlers;
using ArdenfallCompendium.Export;
using HotRepl.Control;

namespace ArdenfallCompendium.Control;

/// <summary>Registers every command with HotRepl and takes them back on dispose.</summary>
public sealed class CompendiumCommandRegistry : IDisposable
{
    private readonly List<IDisposable> _registrations = new();

    public CompendiumCommandRegistry(
        RunningBuild running, ExportSession export, Action<IEnumerator> startCoroutine)
    {
        Register(new CompendiumPreflightCommand(
            running, () => Preflight.Preflight.Menu(running.Build), Preflight.Preflight.World));
        Register(new ContinueFromMenuCommand());
        Register(new GameQuitCommand());

        Register(new ExportBeginCommand(export));
        Register(new ExportPlanCommand(export));
        Register(new ExportReadCommand(export));
        Register(new ExportWalkCommand(export));
        Register(new ExportCrossingsCommand(export));
        Register(new ExportFinishCommand(export));
        Register(new ExportDiscardCommand(export));

        var photos = new Photos.PhotoSession(startCoroutine);
        Register(new PhotosEnterCommand(photos));
        Register(new PhotosTakeCommand(photos));
        Register(new PhotosSeeCommand(photos));
        Register(new MapCaptureCommand(photos));
        Register(new PhotosRenderCommand(new Photos.Studio(startCoroutine)));

        // The operator commands share one live target and one session ledger, so a photo-mode disable
        // restores the flag an earlier enable recorded.
        var target = new OperatorTools.UnityOperatorTarget();
        var session = new OperatorTools.OperatorSessionLedger();
        Register(new OperatorStatusCommand(target, session));
        Register(new OperatorSetInvulnerableCommand(target, session));
        Register(new OperatorRecoverFromDeathCommand(target));
        Register(new OperatorTeleportCommand(target));
        Register(new OperatorSetPhotoModeCommand(target, session));
        Register(new OperatorSetTimescaleCommand(target, session));
    }

    private void Register<TArgs, TOutput>(IControlCommandHandler<TArgs, TOutput> handler) =>
        _registrations.Add(GlobalControlCommandRegistry.Instance.Register(handler));

    public void Dispose()
    {
        foreach (var registration in _registrations) registration.Dispose();
        _registrations.Clear();
    }
}

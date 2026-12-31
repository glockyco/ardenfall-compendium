using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Control.Args;
using ArdenfallCompendium.Control.Handlers;
using ArdenfallCompendium.Control.OperatorTools;
using ArdenfallCompendium.Control.Results;
using HotRepl.Control;
using Xunit;

namespace ArdenfallCompendium.Tests;

public sealed class OperatorCommandTests
{
    private readonly FakeGame _game = new();
    private readonly OperatorSessionLedger _session = new();

    /// <summary>Whoever uses the commands puts back what the status still lists at the end.</summary>
    [Fact]
    public async Task TheStatusListsWhatTheSessionChangedUntilItIsPutBack()
    {
        await Run(new OperatorSetInvulnerableCommand(_game, _session), new OperatorEnabledArgs { Enabled = true });
        await Run(new OperatorSetTimescaleCommand(_game, _session), new OperatorTimescaleArgs { Scale = 0.5f });
        Assert.Equal(new[] { OperatorSessionKeys.Invulnerable, OperatorSessionKeys.Timescale }, await Changed());

        // The game sets the timescale back itself when it closes the free camera.
        _game.Timescale = 1f;
        await Run(new OperatorSetInvulnerableCommand(_game, _session), new OperatorEnabledArgs { Enabled = false });
        Assert.Empty(await Changed());
    }

    /// <summary>The game plays the clip of a death without an end, so its pose outlives a plain revival.</summary>
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task RecoveringLeavesNothingOfADeath(bool isDead)
    {
        (_game.IsDead, _game.DeathInterfaceOpen, _game.LiesAsDead) = (isDead, isDead, true);

        var result = await Run(new OperatorRecoverFromDeathCommand(_game), new EmptyArgs());

        Assert.Equal((false, false, false), (_game.IsDead, _game.DeathInterfaceOpen, _game.LiesAsDead));
        Assert.Equal((isDead, isDead), (result.Output!.Revived, result.Output.DeathInterfaceClosed));
    }

    [Fact]
    public async Task ATeleportEndsAboveTheGround()
    {
        _game.Surface = new OperatorSurface(12.5f, "pier_deck");

        await Run(new OperatorTeleportCommand(_game), new OperatorTeleportArgs { X = 50f, Z = -1073f });

        Assert.Equal((50f, -1073f), (_game.CharacterPosition.X, _game.CharacterPosition.Z));
        Assert.InRange(_game.CharacterPosition.Y, 12.5f, 15f);
    }

    [Fact]
    public async Task ATeleportToWhereNoGroundIsLoadedIsRefused()
    {
        var before = _game.CharacterPosition;

        var result = await Run(new OperatorTeleportCommand(_game), new OperatorTeleportArgs { X = 50f, Z = -1073f });

        Assert.False(result.Succeeded);
        Assert.Equal(before, _game.CharacterPosition);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task PhotoModeGivesBackTheDebugToolsAsItFoundThem(bool hadTools)
    {
        _game.DebugTools = hadTools;
        var command = new OperatorSetPhotoModeCommand(_game, _session);

        // Turning it on again must not take its own change for what the game had.
        await Run(command, new OperatorEnabledArgs { Enabled = true });
        await Run(command, new OperatorEnabledArgs { Enabled = true });
        Assert.True(_game.DebugTools);

        var result = await Run(command, new OperatorEnabledArgs { Enabled = false });
        Assert.Equal(hadTools, _game.DebugTools);
        // The game closes the camera only after an animation.
        Assert.True(result.Output!.FreeCameraClosePending);
        _game.FinishClosing();
        Assert.Empty(await Changed());
    }

    [Theory]
    [InlineData(1.5f)]
    [InlineData(-0.5f)]
    [InlineData(float.NaN)]
    public async Task ATimescaleThatTheGameCannotRunAtIsRefused(float scale)
    {
        var result = await Run(new OperatorSetTimescaleCommand(_game, _session), new OperatorTimescaleArgs { Scale = scale });

        Assert.False(result.Succeeded);
        Assert.Equal(1f, _game.Timescale);
    }

    private async Task<IReadOnlyList<string>> Changed() =>
        (await Run(new OperatorStatusCommand(_game, _session), new EmptyArgs())).Output!.Changed;

    private static async Task<ControlCommandResult<TOutput>> Run<TArgs, TOutput>(
        IControlCommandHandler<TArgs, TOutput> command, TArgs args) =>
        await command.ExecuteAsync(TestControlCommandContext.Create<TOutput>(), args, CancellationToken.None);

    private sealed class FakeGame : IOperatorTarget
    {
        public bool HasCharacter => true;

        public bool HasGame => true;

        public bool Invulnerable { get; set; }

        public bool IsDead { get; set; }

        public bool DeathInterfaceOpen { get; set; }

        /// <summary>The character still has the pose of its death.</summary>
        public bool LiesAsDead { get; set; }

        public bool FreeCameraEnabled { get; private set; }

        public bool DebugTools { get; set; }

        public float Timescale { get; set; } = 1f;

        public OperatorPoint CharacterPosition { get; private set; } = new(0f, 0f, 0f);

        public OperatorSurface? Surface { get; set; }

        /// <summary>The game's own revival closes the interface too.</summary>
        public void Revive() => (IsDead, DeathInterfaceOpen) = (false, false);

        public void CloseDeathInterface() => DeathInterfaceOpen = false;

        public void StopAnimationOverride() => LiesAsDead = false;

        public void RefreshAnimatorState()
        {
        }

        /// <summary>The free camera pauses the game.</summary>
        public void EnableFreeCamera() => (FreeCameraEnabled, Timescale) = (true, 0f);

        /// <summary>Only starts an animation, at whose end the game calls <see cref="FinishClosing" />.</summary>
        public void DisableFreeCamera()
        {
        }

        public void FinishClosing() => (FreeCameraEnabled, Timescale) = (false, 1f);

        public void MoveCharacter(OperatorPoint position) => CharacterPosition = position;

        public OperatorSurface? FindSurface(float x, float z) => Surface;
    }
}

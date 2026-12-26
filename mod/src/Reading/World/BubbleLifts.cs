using System;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public sealed class BubbleLiftReader : ISceneReader
{
    private static readonly HiddenField<BubbleElevatorSpawner, Transform> Target = new("target");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(run, Kind.BubbleLift, rows.BubbleLifts, cell.All<BubbleElevatorSpawner>(), (lift, owner, placed) =>
        {
            var top = Target.Of(lift);
            // `Spawn` reads the target without a check, so bubbles without one never rise.
            if (top == null) throw new InvalidOperationException("The bubbles have no place to rise to.");
            return new BubbleLift
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Top = cell.PositionOf(top),
            };
        });
}

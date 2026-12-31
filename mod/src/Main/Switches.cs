using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;
using UnityEngine.Events;

namespace ArdenfallCompendium.Reading;

/// <summary>The random encounters and what only moonlight opens. The released Demo has neither class.</summary>
public sealed partial class SwitchReader
{
    private static readonly HiddenField<MoonKissedSwapper, List<Transform?>> MoonOn = new("enableTransforms");
    private static readonly HiddenField<MoonKissedSwapper, List<Transform?>> MoonOff = new("disableTransforms");
    private static readonly HiddenField<MoonKissedSwapper, List<MonoBehaviour?>> MoonComponentsOn = new("enableComponents");
    private static readonly HiddenField<MoonKissedSwapper, List<MonoBehaviour?>> MoonComponentsOff = new("disableComponents");
    private static readonly HiddenField<MoonKissedSwapper, UnityEvent> OnMoon = new("onActivate");
    private static readonly HiddenField<MoonKissedSwapper, UnityEvent> OnMoonEnd = new("onDeactivate");

    static partial void AddOwn(HashSet<Type> read)
    {
        read.Add(typeof(RandomEncounterPoint));
        read.Add(typeof(MoonKissedSwapper));
    }

    static partial void ReadOwn(ReadingRun run, CellScene cell, SceneRows rows)
    {
        // The scene that the encounter draws brings its objects, and they go again when it ends.
        cell.Each(run, Kind.Switch, rows.Switches, cell.All<RandomEncounterPoint>(), (point, owner, placed) =>
            Row(
                run,
                cell,
                point,
                owner,
                placed,
                point.scenes.SelectMany(scene => scene.sceneObjects)
                    .Where(brought => brought != null).Select(brought => brought.transform),
                Enumerable.Empty<Component?>()) is { } row
                // What it brings can hold the only collider below it, but nobody has to touch the encounter itself.
                ? row with { TurnsOn = row.TurnsOn.Where(brought => brought.Id != owner.Id).ToList() }
                : null);

        // All of them share the hours of the master data.
        cell.Each(run, Kind.Switch, rows.Switches, cell.All<MoonKissedSwapper>(), (swapper, owner, placed) =>
        {
            run.LeftOut(
                MoonComponentsOn.Of(swapper).Concat(MoonComponentsOff.Of(swapper)).Any(component => component != null),
                owner, "MoonKissedSwapper.enableComponents");
            var row = Row(
                run,
                cell,
                swapper,
                owner,
                placed,
                MoonOn.Of(swapper).Concat(ActivatedBy(OnMoon.Of(swapper))),
                MoonOff.Of(swapper).Concat(ActivatedBy(OnMoonEnd.Of(swapper))));
            return DuringHours(row, swapper, ArdenfallMasterData.Instance.moonKissedTime.timeRange);
        });
    }
}

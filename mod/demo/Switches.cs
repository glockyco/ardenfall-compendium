using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>What the makers of the Demo can turn on from their server.</summary>
public sealed partial class SwitchReader
{
    private static readonly HiddenField<AnalyticConfigSceneSwapper, string> Setting = new("configString");
    private static readonly HiddenField<AnalyticConfigSceneSwapper, string> Wanted = new("checkValue");
    private static readonly HiddenField<AnalyticConfigSceneSwapper, bool> WithoutServer = new("defaultValue");
    private static readonly HiddenField<AnalyticConfigSceneSwapper, Transform?> ServerOn = new("toggleOn");
    private static readonly HiddenField<AnalyticConfigSceneSwapper, Transform?> ServerOff = new("toggleOff");

    static partial void AddOwn(HashSet<Type> read) => read.Add(typeof(AnalyticConfigSceneSwapper));

    static partial void ReadOwn(ReadingRun run, CellScene cell, SceneRows rows)
    {
        cell.Each(run, Kind.Switch, rows.Switches, cell.All<AnalyticConfigSceneSwapper>(), (swapper, owner, placed) =>
        {
            run.LeftOut(WithoutServer.Of(swapper), owner, "AnalyticConfigSceneSwapper.defaultValue");
            return Row(
                run, cell, swapper, owner, placed,
                new Component?[] { ServerOn.Of(swapper) }, new Component?[] { ServerOff.Of(swapper) }) is { } row
                ? row with
                {
                    When = Blank.Check(CheckKind.Program, typeof(AnalyticConfigSceneSwapper).FullName!) with
                    {
                        Name = Setting.Of(swapper),
                        Comparison = "EqualTo",
                        Value = Wanted.Of(swapper),
                    },
                }
                : null;
        });
    }
}

using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Questing;
using ArdenfallCompendium.Contract;
using UnityEngine;
using UnityEngine.Events;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads what turns the rows of a scene on and off. A switch that changes no row has none itself.</summary>
public sealed class SwitchReader : ISceneReader
{
    private static readonly HiddenField<QuestSceneObjectSwapper, Transform?> QuestOn = new("enabledTransform");
    private static readonly HiddenField<QuestSceneObjectSwapper, Transform?> QuestOff = new("disabledTransform");
    private static readonly HiddenField<QuestSceneObjectSwapper, PickablePlant?> QuestPlant = new("pickablePlant");
    private static readonly HiddenField<QuestSceneObjectSwapper, ItemSpawner?> QuestItem = new("itemSpawner");

    private static readonly HiddenField<MoonKissedSwapper, List<Transform?>> MoonOn = new("enableTransforms");
    private static readonly HiddenField<MoonKissedSwapper, List<Transform?>> MoonOff = new("disableTransforms");
    private static readonly HiddenField<MoonKissedSwapper, List<MonoBehaviour?>> MoonComponentsOn = new("enableComponents");
    private static readonly HiddenField<MoonKissedSwapper, List<MonoBehaviour?>> MoonComponentsOff = new("disableComponents");
    private static readonly HiddenField<MoonKissedSwapper, UnityEvent> OnMoon = new("onActivate");
    private static readonly HiddenField<MoonKissedSwapper, UnityEvent> OnMoonEnd = new("onDeactivate");

    /// <summary>The types that turn rows on or off for a reason that no player waits for.</summary>
    private static readonly Dictionary<Type, string> LeftOut = new()
    {
        [typeof(DestructableSaver)] = "Keeps a thing broken after someone broke it.",
        [typeof(SpawningWhirlpool)] = "Brings the whirl that does the harm its own entry area names.",
        [typeof(EnableOnNavigationBatch)] = "Runs only while the navigation mesh is built.",
        [typeof(CellPreviewEnabler)] = "Runs only while a preview is rendered.",
    };

    private static readonly HashSet<Type> Known = new()
    {
        typeof(QuestSceneObjectSwapper), typeof(QuestEventReactorComponent), typeof(TimeRangeTrigger),
        typeof(RandomEncounterPoint), typeof(MoonKissedSwapper),
    };

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        // `QuestSceneObjectSwapper.OnEnable` does nothing when the game never creates the quest.
        cell.Each(
            run,
            Kind.Switch,
            rows.Switches,
            cell.All<QuestSceneObjectSwapper>().Where(swapper => swapper.quest != null && !swapper.quest.disabled),
            (swapper, owner, placed) => Row(
                run,
                cell,
                swapper,
                owner,
                placed,
                new Component?[] { QuestOn.Of(swapper), QuestPlant.Of(swapper), QuestItem.Of(swapper) },
                new Component?[] { QuestOff.Of(swapper) }) is { } row
                ? row with { When = Checks.Read(run, swapper, owner) }
                : null);

        cell.Each(run, Kind.Switch, rows.Switches, cell.All<TimeRangeTrigger>(), (trigger, owner, placed) =>
        {
            var row = Row(
                run,
                cell,
                trigger,
                owner,
                placed,
                trigger.enableWhenTimeRangeActive.Concat(ActivatedBy(trigger.whenTimeRangeActive)),
                trigger.enableWhenTimeRangeInactive.Concat(ActivatedBy(trigger.whenTimeRangeInactive)));
            return DuringHours(row, trigger, trigger.asset != null ? trigger.asset.timeRange : trigger.timeRange);
        });

        cell.Each(run, Kind.Switch, rows.Switches, cell.All<QuestEventReactorComponent>(), (reactor, owner, placed) =>
        {
            var calls = Activations(reactor).ToList();
            return Row(
                run,
                cell,
                reactor,
                owner,
                placed,
                calls.Where(call => call.Argument).Select(call => call.Object),
                calls.Where(call => !call.Argument).Select(call => call.Object),
                onlyTurnsOff: true) is { } row
                ? row with
                {
                    When = Blank.Check(CheckKind.QuestEvent, typeof(QuestEventReactorComponent).FullName!) with
                    {
                        QuestPart = Blank.QuestPart(
                            run.Ref(reactor.questData, owner, "QuestEventReactorComponent.questData")
                            ?? throw new InvalidOperationException("The component names no quest.")) with
                        {
                            Event = reactor.eventId,
                        },
                    },
                }
                : null;
        });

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
        DropWhatStaysAway(cell, rows);
        ReportOthers(run, cell);
    }

    /// <summary>
    /// Takes out what no switch can bring, because an object above it, or its own, stays off. This has to wait for
    /// all switches, since two of them can hold one thing.
    /// </summary>
    private static void DropWhatStaysAway(CellScene cell, SceneRows rows)
    {
        for (var index = rows.Switches.Count - 1; index >= 0; index--)
        {
            var row = rows.Switches[index];
            row = row with
            {
                TurnsOn = row.TurnsOn.Where(cell.CanBeThere).ToList(),
                TurnsOff = row.TurnsOff.Where(cell.CanBeThere).ToList(),
                SpeakersOn = row.SpeakersOn.Where(cell.CanSpeak).ToList(),
                SpeakersOff = row.SpeakersOff.Where(cell.CanSpeak).ToList(),
            };
            if (row.TurnsOn.Count + row.TurnsOff.Count + row.SpeakersOn.Count + row.SpeakersOff.Count == 0)
            {
                rows.Switches.RemoveAt(index);
                cell.Forget(new Ref { Kind = Kind.Switch, Id = row.Id });
            }
            else
                rows.Switches[index] = row;
        }
    }

    /// <summary>The row of a switch, or null for one that changes no row.</summary>
    /// <param name="off">What is there while the switch is off. It turns that on again itself, unless `onlyTurnsOff`.</param>
    private static Contract.Switch? Row(
        ReadingRun run,
        CellScene cell,
        MonoBehaviour component,
        Ref owner,
        Placement placed,
        IEnumerable<Component?> on,
        IEnumerable<Component?> off,
        bool onlyTurnsOff = false)
    {
        var (switchedOn, switchedOff) = (on.ToList(), off.ToList());
        cell.AddSwitchedOn(onlyTurnsOff ? switchedOn : switchedOn.Concat(switchedOff));
        cell.AddSwitched(switchedOn.Concat(switchedOff));
        var (turnsOn, speakersOn) = Under(cell, switchedOn);
        var (turnsOff, speakersOff) = Under(cell, switchedOff);
        if (turnsOn.Count + speakersOn.Count + turnsOff.Count + speakersOff.Count == 0)
        {
            var held = switchedOn.Concat(switchedOff).Where(target => target != null)
                .SelectMany(target => target!.GetComponentsInChildren<MonoBehaviour>(includeInactive: true))
                .Where(found => found != null).Select(found => found.GetType());
            if (UsableComponents.WithoutReason(held) is { Count: > 0 } usable)
                run.Report(
                    ProblemKind.UnreadComponent, owner, component.GetType().FullName!,
                    $"'{component.name}' changes no row, but a player can use what it turns on or off: {string.Join(", ", usable)}.");
            return null;
        }

        return new Contract.Switch
        {
            Id = owner.Id,
            HasSavedId = placed.HasSavedId,
            GameClass = component.GetType().Name,
            Position = placed.Position,
            PresentAtStart = placed.PresentAtStart,
            When = null,
            TurnsOn = turnsOn,
            TurnsOff = turnsOff,
            SpeakersOn = speakersOn,
            SpeakersOff = speakersOff,
        };
    }

    /// <summary>The switch, on during these hours of each day.</summary>
    private static Contract.Switch? DuringHours(Contract.Switch? row, MonoBehaviour component, Ardenfall.TimeRange hours) =>
        row == null
            ? null
            : row with
            {
                When = Blank.Check(CheckKind.Time, component.GetType().FullName!) with { During = Hours.Of(hours) },
            };

    private static (IReadOnlyList<Ref> Rows, IReadOnlyList<string> Speakers) Under(
        CellScene cell, IEnumerable<Component?> targets)
    {
        var roots = targets.Where(target => target != null).Select(target => target!.transform).ToList();
        return (
            roots.SelectMany(root => cell.RowsUnder(root).Concat(cell.RowsTouchedBy(root))).Distinct().ToList(),
            roots.SelectMany(root => cell.SpeakersUnder(root).Concat(cell.SpeakersTouchedBy(root))).Distinct().ToList());
    }

    /// <summary>What an event switches on.</summary>
    private static IEnumerable<Component> ActivatedBy(UnityEventBase source) =>
        PersistentCalls.Of(source).SelectMany(call => Activated(call, true));

    private static IEnumerable<(Component Object, bool Argument)> Activations(MonoBehaviour component) =>
        PersistentCalls.In(component).SelectMany(call =>
            Activated(call, true).Select(found => (found, true)).Concat(Activated(call, false).Select(found => (found, false))));

    /// <summary>
    /// The object that a call switches on, or off. Nobody can use a thing whose collider is off, so that counts
    /// like the thing itself.
    /// </summary>
    private static IEnumerable<Component> Activated(PersistentCall call, bool on)
    {
        if (call.Argument != on) yield break;
        if (call.Target is GameObject found && call.Method == nameof(GameObject.SetActive)) yield return found.transform;
        if (call.Target is Collider collider
            && call.Method == "set_" + nameof(Collider.enabled))
        {
            yield return collider;
        }
    }

    /// <summary>Reports a component of another type whose code or whose events switch an object with rows.</summary>
    private static void ReportOthers(ReadingRun run, CellScene cell)
    {
        var others = cell.Components.Where(component =>
            !Known.Contains(component.GetType()) && !LeftOut.ContainsKey(component.GetType()));
        foreach (var component in others)
        {
            var targets = Activations(component).Select(call => call.Object.transform);
            if (GameCode.SwitchesObjects(component.GetType()))
                targets = targets.Concat(SavedFields.In(component).Select(TransformOf).OfType<Transform>());
            var switched = targets
                // A component can hide its own object, such as a plant that someone picked.
                .Where(target => target != component.transform)
                .SelectMany(target => cell.RowsUnder(target).Select(row => $"{row.Kind} {row.Id}")
                    .Concat(cell.SpeakersUnder(target).Select(id => $"speaker {id}")))
                .Distinct().ToList();
            if (switched.Count == 0) continue;
            run.Report(
                ProblemKind.UnreadComponent,
                cell.CellRef,
                component.GetType().FullName!,
                $"'{component.name}' can turn on or off: {string.Join(", ", switched)}.");
        }
    }

    private static Transform? TransformOf(object value) => value switch
    {
        GameObject found => found.transform,
        Transform found => found,
        _ => null,
    };
}

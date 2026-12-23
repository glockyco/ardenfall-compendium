using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class DoorReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var areas = new OwnedAreas(cell);
        cell.Each(run, Kind.Door, rows.Doors, cell.All<Ardenfall.Door>(), (door, owner, placed) => new Contract.Door
        {
            Id = owner.Id,
            HasSavedId = placed.HasSavedId,
            Position = placed.Position,
            PresentAtStart = placed.PresentAtStart,
            Name = PlaceNames.OfDoor(door, door.enablePortal ? Portals.Behind(door.recordReference) : null),
            Lock = Locks.OfDoor(run, door, door.GetComponent<DialogLock>(), areas.Keys(door), owner),
            LockedDuring = LockedDuring(door),
            OpensFromInside = door.disableLockFromInside,
            Portal = door.enablePortal
                ? Portals.Ref(run, door.recordReference, owner, "Door.recordReference")
                : null,
            Owners = areas.Owners(run, door, door.owner, owner, "Door.owner"),
        });
    }

    /// <summary>The rule of the private `Door.AutoLockTimeRange`.</summary>
    private static Contract.TimeRange? LockedDuring(Ardenfall.Door door)
    {
        if (!door.timedLock) return null;
        return Hours.Of(
            (door.timedLockAtNight ? ArdenfallMasterData.Instance.doorNightLockTime : door.customTimedLockTime).timeRange);
    }
}

/// <summary>A switch without a lock asks nothing of a player, so it has no row.</summary>
public sealed class SwitchReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Switch,
            rows.Switches,
            cell.All<PuzzleSwitch>().Where(puzzle => puzzle.switchLock.IsLocked),
            (puzzle, owner, placed) => new Switch
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Name = Values.Text(puzzle.switchName),
                Lock = Locks.Of(run, puzzle.switchLock, null, Enumerable.Empty<ItemData>(), owner),
            });
}

public static class Locks
{
    private static readonly HiddenField<DialogLock, DialogFlowGraph> Conversation = new("dialog");

    /// <summary>
    /// The lock at the start of a game. `Door.Init` and `Container.Init` lock an unlocked object fully when
    /// it has a `DialogLock`.
    /// </summary>
    public static Contract.Lock Of(ReadingRun run, Ardenfall.Lock authored, DialogLock? dialogue, IEnumerable<ItemData> addedKeys, Ref owner)
    {
        var talks = dialogue != null;
        var state = talks && authored.locked == LockMode.Unlocked ? LockMode.FullyLocked : authored.locked;
        return new Contract.Lock
        {
            State = state.ToString(),
            Level = authored.lockLevel.ToString(),
            LevelName = Values.Text(authored.GetLockLevelName()),
            CanBePicked = authored.allowLockpick,
            // `Lock.GetSuffix` writes the label whether or not `hasCustomLockedLabel` is set.
            Label = Values.Text(authored.customLockedLabel),
            Keys = Keys(run, authored, addedKeys, owner),
            Dialogue = talks ? run.Ref(Conversation.Of(dialogue!), owner, "DialogLock.dialog") : null,
        };
    }

    /// <summary>`OwnedStaticsVolume.ApplyToObjects` adds keys only to an object that is locked by then.</summary>
    private static IReadOnlyList<Ref> Keys(
        ReadingRun run, Ardenfall.Lock authored, IEnumerable<ItemData> added, Ref owner)
    {
        var keys = run.Refs(authored.keys, owner, "Lock.keys");
        return authored.IsLocked
            ? keys.Concat(run.Refs(added, owner, "VolumeRecord.Keys")).Distinct().ToList()
            : keys;
    }

    /// <summary>
    /// The clock sets a timed lock as soon as the door exists, so its own state never counts. `Door.OnInteract`
    /// opens the conversation of a `DialogLock` instead of the lockpicking window, which a container does not.
    /// </summary>
    public static Contract.Lock OfDoor(ReadingRun run, Ardenfall.Door door, DialogLock? dialogue, IEnumerable<ItemData> addedKeys, Ref owner)
    {
        var read = Of(run, door.doorLock, dialogue, addedKeys, owner);
        return read with
        {
            State = door.timedLock ? null : read.State,
            CanBePicked = read.CanBePicked && dialogue == null,
        };
    }
}

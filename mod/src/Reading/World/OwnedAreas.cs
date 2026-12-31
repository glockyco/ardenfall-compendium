using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// The areas whose owners and keys the game gives to the doors, containers and items inside, by the rule of
/// `OwnedStaticsVolume.ApplyToObjects`. It does so in `Start`, which has not run when a scene is read, so the
/// fields of the objects alone would miss both.
/// </summary>
public sealed class OwnedAreas
{
    private static readonly HiddenField<OwnedStaticsVolume, List<OwnedStaticsVolume.IgnoredStaticObject>> Exceptions =
        new("ignoreOwnables");

    private static readonly HiddenField<OwnedStaticsVolume, List<GameObject>> Included = new("includeOwnables");

    private static readonly HiddenField<OwnedStaticsVolume, bool> HasOwnersItself = new("selfOwner");
    private static readonly HiddenField<OwnedStaticsVolume, OwnedObject> OwnersOf = new("owner");

    private readonly List<(OwnedStaticsVolume Area, AreaGift Gift)> _areas = new();

    public OwnedAreas(CellScene cell)
    {
        foreach (var area in cell.All<OwnedStaticsVolume>())
        {
            if (area.isActiveAndEnabled && Gift(area) is { } gift) _areas.Add((area, gift));
        }
    }

    /// <summary>The owners of an object, its own and those of the areas around it.</summary>
    public IReadOnlyList<Ref> Owners(
        ReadingRun run, Component component, OwnedObject? owned, Ref owner, string member)
    {
        var owners = GameWorld.Owners(run, owned, owner, member).ToList();
        foreach (var (area, gift) in Around(component))
        {
            if (GivesOwners(ExceptionFor(area, component)))
                owners.AddRange(GameWorld.Owners(run, gift.Owners, owner, "OwnedStaticsVolume"));
        }

        return owners.Distinct().ToList();
    }

    /// <summary>
    /// Whether the object is somebody's by the rule of `OwnedObject.IsIlligal`, which counts owners and never asks
    /// whether they exist.
    /// </summary>
    public bool IsOwned(Component component, OwnedObject? owned) =>
        HasOwner(owned)
        || Around(component).Any(entry => GivesOwners(ExceptionFor(entry.Area, component)) && HasOwner(entry.Gift.Owners));

    public static bool HasOwner(OwnedObject? owned) =>
        owned != null
        && (owned.isOwnedGeneric || owned.factionOwners?.Count > 0 || owned.characterOwners?.Count > 0);

    /// <summary>The keys that the areas around a locked door or container add to its own.</summary>
    public IEnumerable<ItemData> Keys(Component component) =>
        from entry in Around(component)
        where GivesKeys(ExceptionFor(entry.Area, component))
        from key in entry.Gift.Keys
        select key;

    public static bool GivesOwners(OwnedStaticsVolume.IgnoredStaticObject? exception) =>
        exception == null || !exception.doNotApplyOwnership;

    public static bool GivesKeys(OwnedStaticsVolume.IgnoredStaticObject? exception) =>
        exception == null || !exception.doNotApplyKey;

    /// <summary>An area can name its owners itself. Then the game ignores its record and gives no keys.</summary>
    internal static AreaGift? Gift(OwnedStaticsVolume area) =>
        HasOwnersItself.Of(area) ? new AreaGift(OwnersOf.Of(area), Array.Empty<ItemData>()) : RecordGift(area);

    /// <summary>What the record of an area gives. The game does nothing for an area whose record is missing.</summary>
    private static AreaGift? RecordGift(OwnedStaticsVolume area) =>
        area.VolumeReference is { } reference
        && reference.enableRecord
        && GameWorld.Record<VolumeRecord>(reference.recordReference) is { } record
            ? new AreaGift(
                new OwnedObject
                {
                    factionOwners = record.OwningFactions,
                    characterOwners = record.OwningCharacters.Select(id => new RecordReference(id)).ToList(),
                },
                record.Keys ?? (IReadOnlyList<ItemData>)Array.Empty<ItemData>())
            : null;

    private static OwnedStaticsVolume.IgnoredStaticObject? ExceptionFor(OwnedStaticsVolume area, Component component) =>
        Exceptions.Of(area).FirstOrDefault(exception => exception.modifyObject == component.gameObject);

    /// <summary>The game finds an object through its enabled `GuidComponent`, or in the area's own list.</summary>
    private IEnumerable<(OwnedStaticsVolume Area, AreaGift Gift)> Around(Component component)
    {
        var guid = component.GetComponent<GuidComponent>();
        var found = guid != null && guid.isActiveAndEnabled;
        return _areas.Where(entry =>
            Included.Of(entry.Area).Contains(component.gameObject)
            || (found && VolumeVisual.PointInOABB(component.transform.position, entry.Area.transform)));
    }
}

/// <summary>What an area adds to the objects inside.</summary>
internal sealed record AreaGift(OwnedObject Owners, IReadOnlyList<ItemData> Keys);

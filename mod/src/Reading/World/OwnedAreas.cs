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

    private readonly List<(OwnedStaticsVolume Area, VolumeRecord Record)> _areas = new();

    public OwnedAreas(CellScene cell)
    {
        foreach (var area in cell.All<OwnedStaticsVolume>())
        {
            // The game does nothing for an area whose record is missing.
            if (area.isActiveAndEnabled
                && area.VolumeReference is { } reference
                && reference.enableRecord
                && GameWorld.Record<VolumeRecord>(reference.recordReference) is { } record)
                _areas.Add((area, record));
        }
    }

    /// <summary>The owners of an object, its own and those of the areas around it.</summary>
    public IReadOnlyList<Ref> Owners(
        ReadingRun run, Component component, OwnedObject? owned, Ref owner, string member)
    {
        var owners = GameWorld.Owners(run, owned, owner, member).ToList();
        foreach (var (area, record) in Around(component))
        {
            if (!GivesOwners(ExceptionFor(area, component))) continue;
            var given = new OwnedObject
            {
                factionOwners = record.OwningFactions,
                characterOwners = record.OwningCharacters.Select(id => new RecordReference(id)).ToList(),
            };
            owners.AddRange(GameWorld.Owners(run, given, owner, "VolumeRecord"));
        }

        return owners.Distinct().ToList();
    }

    /// <summary>The keys that the areas around a locked door or container add to its own.</summary>
    public IEnumerable<ItemData> Keys(Component component) =>
        from entry in Around(component)
        where GivesKeys(ExceptionFor(entry.Area, component))
        from key in entry.Record.Keys ?? Enumerable.Empty<ItemData>()
        select key;

    /// <summary>
    /// The game reads this flag the wrong way round. An object marked `doNotApplyOwnership` still gets the
    /// owners, and one listed without the mark does not.
    /// </summary>
    public static bool GivesOwners(OwnedStaticsVolume.IgnoredStaticObject? exception) =>
        exception == null || exception.doNotApplyOwnership;

    public static bool GivesKeys(OwnedStaticsVolume.IgnoredStaticObject? exception) =>
        exception == null || !exception.doNotApplyKey;

    private static OwnedStaticsVolume.IgnoredStaticObject? ExceptionFor(OwnedStaticsVolume area, Component component) =>
        Exceptions.Of(area).FirstOrDefault(exception => exception.modifyObject == component.gameObject);

    /// <summary>The game finds an object through its enabled `GuidComponent`, or in the area's own list.</summary>
    private IEnumerable<(OwnedStaticsVolume Area, VolumeRecord Record)> Around(Component component)
    {
        var guid = component.GetComponent<GuidComponent>();
        var found = guid != null && guid.isActiveAndEnabled;
        return _areas.Where(entry =>
            Included.Of(entry.Area).Contains(component.gameObject)
            || (found && VolumeVisual.PointInOABB(component.transform.position, entry.Area.transform)));
    }
}

using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using Ardenfall.Behavior;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>One entry of a character's list, with the settings that belong to this use of the package.</summary>
public sealed record ListedPackage(AIPackageAsset Package, PackageInstanceData Settings, bool Enabled, string? Name)
{
    public static ListedPackage? Of(PackageAssetContainer? container) =>
        container == null || container.PackageAsset == null
            ? null
            : new ListedPackage(container.PackageAsset, container.InstanceData, container.Enabled, Values.Text(container.CustomId));
}

/// <summary>Where a character first stands, and the area it owns as its home.</summary>
public sealed record Whereabouts(MapData Map, Vector3 Start, VolumeRecord? Home);

/// <summary>Reads the packages that `CharacterAIController` runs while nothing disturbs the character.</summary>
/// <remarks>
/// `PackageStack.UpdatePackageSelection` runs the last package of the list that is enabled and passes its
/// conditions, so the export turns the list around. The packages of `overridePackages` go before these. In
/// this game they only make a guard walk to a criminal.
/// </remarks>
public static class RoutineReader
{
    /// <param name="added">What a spawner or an encounter adds behind the character's own packages.</param>
    /// <param name="at">Null for a definition.</param>
    /// <param name="idleRadius">Null for the one that the definition sets.</param>
    public static IReadOnlyList<Routine> Read(
        ReadingRun run, CharacterData data, IEnumerable<ListedPackage?> added, Whereabouts? at, float? idleRadius, Ref owner)
    {
        run.LeftOut(
            data.overridePackages.Get().Concat(Modules(data).SelectMany(module => module.overridePackages.Get()))
                .Select(ListedPackage.Of).Any(listed => listed is { Package: not GuardApprehendPackage }),
            owner, "CharacterData.overridePackages");
        return FirstChoiceFirst(InOrder(data, added))
            .Select(listed => Routine(run, listed, at, idleRadius ?? data.idleRadius.Get(), owner)).ToList();
    }

    /// <summary>The packages that can ever run. Nothing can switch on one without a name.</summary>
    public static IEnumerable<ListedPackage> FirstChoiceFirst(IEnumerable<ListedPackage> inOrder) =>
        inOrder.Where(listed => listed.Enabled || listed.Name != null).Reverse();

    public static WakingBlow? WakingBlow(ReadingRun run, CharacterData data, Ref owner) =>
        WakingBlow(run, InOrder(data, Enumerable.Empty<ListedPackage?>()), owner);

    /// <summary>`MonsterSleepPackage.OnAwaken`, for the way the character sleeps from the start.</summary>
    public static WakingBlow? WakingBlow(ReadingRun run, IEnumerable<ListedPackage> inOrder, Ref owner)
    {
        var sleep = inOrder.Where(listed => listed.Enabled)
            .Select(listed => listed.Package).OfType<MonsterSleepPackage>().LastOrDefault();
        return sleep is null || sleep.damageOnAwakenRadius <= 0f
            ? null
            : new WakingBlow
            {
                Radius = sleep.damageOnAwakenRadius,
                WakesWithin = sleep.forceEnemyDetectDistance > 0f ? sleep.forceEnemyDetectDistance : null,
                DamageMultiplier = sleep.damageOnAwaken.damageMultiplier,
                DamageForm = nameof(DamageForm.physical),
                Effects = AttackReader.Effects(run, sleep.damageOnAwaken.applyEffects, owner),
            };
    }

    /// <summary>The list of `CharacterAIController.InitPackages`, in the order of the game.</summary>
    private static IEnumerable<ListedPackage> InOrder(CharacterData data, IEnumerable<ListedPackage?> added) =>
        data.idlePackages.Get().Select(ListedPackage.Of)
            .Concat(added)
            .Concat(Modules(data).SelectMany(module => module.idlePackages.Get()).Select(ListedPackage.Of))
            .OfType<ListedPackage>();

    private static IEnumerable<CharacterModule> Modules(CharacterData data) =>
        data.modules.Get().Where(module => module != null);

    private static Routine Routine(ReadingRun run, ListedPackage listed, Whereabouts? at, float idleRadius, Ref owner)
    {
        var routine = new Routine
        {
            AssetName = listed.Package.name,
            GameClass = listed.Package.GetType().Name,
            Name = listed.Name,
            OnAtStart = listed.Enabled,
            During = null,
            ExactHours = true,
            Activity = listed.Package.dialogFlag == AIPackageAsset.NPCDialogFlag.None ? null : listed.Package.dialogFlag.ToString(),
            Uses = Array.Empty<string>(),
            NeedsObject = false,
            Place = null,
            Waypoints = null,
        };
        switch (listed.Settings)
        {
            case ObjectInteractionPackage.ObjectInteractionInstanceData objects:
                var tags = objects.overrideWhitelistTags
                    ? objects.whiteListTags
                    : ((ObjectInteractionPackage)listed.Package).whiteListTags;
                return routine with
                {
                    During = During(objects.time),
                    ExactHours = objects.exactTime,
                    Uses = tags.Where(tag => tag != null).Select(tag => tag.name).ToList(),
                    NeedsObject = objects.failPackageIfNoObjects,
                    Place = Place(run, objects.area, at, idleRadius, owner),
                };
            case WanderPackage.WanderInstanceData wander:
                return routine with
                {
                    During = During(wander.time),
                    ExactHours = wander.exactTime,
                    Place = Place(run, wander.area, at, idleRadius, owner),
                };
            case WaypointPackage.WaypointInstanceData walk:
                return routine with
                {
                    During = walk.requireTime ? During(walk.time) : null,
                    Waypoints = Waypoints(run, (WaypointPackage)listed.Package, walk, owner),
                };
            case MonsterSleepPackage.MonsterSleepInstanceData sleep:
                return routine with
                {
                    During = sleep.requireTime ? During(sleep.time) : null,
                    Place = sleep.requireArea ? Place(run, sleep.area, at, idleRadius, owner) : null,
                };
            case var _ when listed.Package is HoldPositionPackage:
                return routine;
            default:
                run.Report(
                    ProblemKind.ReadFailed, owner, "CharacterData.idlePackages",
                    $"No reader for the package class {listed.Package.GetType().FullName}");
                return routine;
        }
    }

    /// <summary>`PackageAssetSchedule.Success`.</summary>
    private static Contract.TimeRange? During(PackageAssetSchedule? schedule) =>
        schedule is not { enabled: true }
            ? null
            : Hours.Of(schedule.asset != null ? schedule.asset.timeRange : schedule.timeRange);

    /// <summary>`PackageArea.GetArea`, which needs a loaded world for the records.</summary>
    private static RoutinePlace Place(ReadingRun run, PackageArea area, Whereabouts? at, float idleRadius, Ref owner)
    {
        switch (area.positionType)
        {
            case PackageArea.PackageAreaPositionType.VolumeRecord:
                return Volume(run, RoutineAnchor.Fixed, GameWorld.Record<VolumeRecord>(area.volumeRecord), owner);
            case PackageArea.PackageAreaPositionType.Home:
                return Volume(run, RoutineAnchor.Home, at?.Home, owner);
            case PackageArea.PackageAreaPositionType.SpawnPointRadius:
                var radius = area.spawnPointUsesCustomRadius ? area.radius : idleRadius;
                return Around(run, area, at, center => Shapes.Sphere(center, radius, anyHeight: true), radius, owner);
            case PackageArea.PackageAreaPositionType.Absolute or PackageArea.PackageAreaPositionType.Relative:
                return area.areaType == PackageArea.PackageAreaType.Sphere
                    ? Around(run, area, at, center => Shapes.Sphere(center, area.radius), area.radius, owner)
                    : Around(run, area, at, center => Shapes.Box(center, Quaternion.Euler(area.rotation), area.scale), null, owner);
            default:
                throw new InvalidOperationException($"No reader for an area of the kind {area.positionType}.");
        }
    }

    private static RoutinePlace Around(
        ReadingRun run, PackageArea area, Whereabouts? at, Func<Position, AreaShape> shape, double? radius, Ref owner)
    {
        var isFixed = area.positionType == PackageArea.PackageAreaPositionType.Absolute;
        if (at != null)
        {
            var center = isFixed ? area.position : area.position + at.Start;
            return new RoutinePlace
            {
                Anchor = isFixed ? RoutineAnchor.Fixed : RoutineAnchor.Start,
                Shape = shape(GameWorld.Position(at.Map, center)),
                Radius = null,
            };
        }

        run.LeftOut(
            isFixed || radius == null || area.position != Vector3.zero, owner, "PackageArea.position of a definition");
        return new RoutinePlace { Anchor = isFixed ? RoutineAnchor.Fixed : RoutineAnchor.Start, Shape = null, Radius = radius };
    }

    private static RoutinePlace Volume(ReadingRun run, RoutineAnchor anchor, VolumeRecord? volume, Ref owner)
    {
        if (volume == null && anchor == RoutineAnchor.Fixed)
            run.Report(ProblemKind.UnresolvedReference, owner, "PackageArea.volumeRecord", "The area of a routine does not exist.");
        return new RoutinePlace
        {
            Anchor = anchor,
            Shape = volume == null
                ? null
                : Shapes.Box(GameWorld.Position(volume.transform), volume.transform.rotation, volume.transform.scale),
            Radius = null,
        };
    }

    /// <summary>`SceneLinks` fills in the points, which the scene of the object holds.</summary>
    private static RoutineWaypoints? Waypoints(
        ReadingRun run, WaypointPackage package, WaypointPackage.WaypointInstanceData walk, Ref owner)
    {
        if (Values.Text(walk.waypointSet?.guid) is { } id)
        {
            return new RoutineWaypoints
            {
                ObjectId = id,
                Order = CharacterRows.Private<WaypointPackage.WaypointMode>(package, "mode").ToString(),
                Points = Array.Empty<Position>(),
                Spread = walk.enableRandomArea ? walk.randomAreaRadius : null,
            };
        }

        run.Report(ProblemKind.UnresolvedReference, owner, "WaypointPackage.waypointSet", "The routine names no waypoints.");
        return null;
    }
}

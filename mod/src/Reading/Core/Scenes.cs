using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Ardenfall;
using Ardenfall.AI;
using ArdenfallCompendium.Contract;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads what one loaded cell scene holds.</summary>
/// <remarks>
/// Call it after the scene's `Awake` and before its first `Start`. `Start` spawns characters and builds
/// avatars, which would then look like something the scene places.
/// </remarks>
public interface ISceneReader
{
    void Read(ReadingRun run, CellScene cell, SceneRows rows);
}

/// <summary>What the scene readers found in one cell. Each list feeds the `Snapshot` member of its name.</summary>
public sealed class SceneRows
{
    public List<RegionArea> RegionAreas { get; } = new();
    public List<Barrier> Barriers { get; } = new();
    public List<FloatingIsland> FloatingIslands { get; } = new();
    public List<BubbleLift> BubbleLifts { get; } = new();
    public List<TouchArea> TouchAreas { get; } = new();
    public List<EntryArea> EntryAreas { get; } = new();
    public List<Contract.Switch> Switches { get; } = new();
    public List<Contract.Door> Doors { get; } = new();
    public List<Contract.Container> Containers { get; } = new();
    public List<Vines> Vines { get; } = new();
    public List<PlacedItem> PlacedItems { get; } = new();
    public List<Plant> Plants { get; } = new();
    public List<CraftingStation> CraftingStations { get; } = new();
    public List<UsableObject> UsableObjects { get; } = new();
    public List<Thing> Things { get; } = new();
    public List<Contract.Spawner> Spawners { get; } = new();
    public List<Encounter> Encounters { get; } = new();
    public List<Dialogue> Dialogues { get; } = new();
}

/// <summary>The build's scene table.</summary>
public interface ISceneTable
{
    int Count { get; }
    string PathOf(int buildIndex);
    bool CanLoad(int buildIndex);
}

public sealed class UnitySceneTable : ISceneTable
{
    public int Count => SceneManager.sceneCountInBuildSettings;

    public string PathOf(int buildIndex) => SceneUtility.GetScenePathByBuildIndex(buildIndex);

    public bool CanLoad(int buildIndex) => Application.CanStreamedLevelBeLoaded(buildIndex);
}

public sealed record PlannedScene(int BuildIndex, string Name)
{
    public string CellId => Name.Substring(CellScenes.Prefix.Length);
}

public sealed record CellScenePlan(IReadOnlyList<PlannedScene> Cells, IReadOnlyList<PlannedScene> Unloadable);

/// <summary>The cell scenes of the running build.</summary>
/// <remarks>
/// The scene table decides, not the `CellData` assets. A build can hold hundreds of cell assets whose
/// scenes it leaves out, as the Demo does.
/// </remarks>
public static class CellScenes
{
    /// <summary>`LoadCellTask` loads the scene `cell_` + `CellData.id`.</summary>
    public const string Prefix = "cell_";

    public static CellScenePlan Plan(ISceneTable table)
    {
        var cells = new List<PlannedScene>();
        var unloadable = new List<PlannedScene>();
        for (var buildIndex = 0; buildIndex < table.Count; buildIndex++)
        {
            var name = NameOf(table.PathOf(buildIndex));
            if (!name.StartsWith(Prefix, StringComparison.Ordinal)) continue;
            (table.CanLoad(buildIndex) ? cells : unloadable).Add(new PlannedScene(buildIndex, name));
        }

        return new CellScenePlan(cells, unloadable);
    }

    private static string NameOf(string? path)
    {
        const string extension = ".unity";
        if (string.IsNullOrEmpty(path)) return "";
        var name = path!.Substring(path.LastIndexOf('/') + 1);
        return name.EndsWith(extension, StringComparison.Ordinal)
            ? name.Substring(0, name.Length - extension.Length)
            : name;
    }
}

/// <summary>A loaded cell scene, the cell it belongs to and its components.</summary>
public sealed class CellScene
{
    private readonly List<MonoBehaviour> _components = new();

    private CellScene(Scene scene, MapData map, CellData cell, Ref mapRef, Ref cellRef)
    {
        Scene = scene;
        Map = map;
        Cell = cell;
        MapRef = mapRef;
        CellRef = cellRef;
        foreach (var root in scene.GetRootGameObjects())
        {
            foreach (var component in root.GetComponentsInChildren<MonoBehaviour>(includeInactive: true))
            {
                // Unity returns null for a component whose script the build has stripped.
                if (component != null) _components.Add(component);
            }
        }
    }

    public Scene Scene { get; }
    public MapData Map { get; }
    public CellData Cell { get; }
    public Ref MapRef { get; }
    public Ref CellRef { get; }

    /// <summary>Every component of the scene, active or not, in the order of its hierarchy.</summary>
    public IReadOnlyList<MonoBehaviour> Components => _components;

    /// <summary>Opens a loaded scene. Null, with a problem, when no map lists its cell.</summary>
    public static CellScene? Open(ReadingRun run, PlannedScene planned, Scene scene)
    {
        foreach (var map in GameWorld.Data.maps)
        {
            var cell = map.GetCellByID(planned.CellId);
            if (cell == null) continue;
            if (AssetIdentity.Of(map) is { } mapRef && AssetIdentity.Of(cell) is { } cellRef)
                return new CellScene(scene, map, cell, mapRef, cellRef);
            break;
        }

        run.Report(ProblemKind.UnresolvedReference, null, "MapData.cells", $"No map has a cell for the scene '{planned.Name}'.");
        return null;
    }

    public IEnumerable<T> All<T>()
        where T : MonoBehaviour => _components.OfType<T>();

    /// <summary>The components of an engine type, such as colliders, active or not, in the order of the hierarchy.</summary>
    public IEnumerable<T> Engine<T>()
        where T : Component =>
        Scene.GetRootGameObjects().SelectMany(root => root.GetComponentsInChildren<T>(includeInactive: true));

    private readonly List<(Transform At, Ref Row)> _rows = new();
    private readonly Dictionary<Component, List<Ref>> _made = new();
    private readonly List<(Transform At, string Id)> _speakers = new();

    /// <summary>The rows read so far whose object is the given one or lies below it.</summary>
    public IEnumerable<Ref> RowsUnder(Transform root) =>
        _rows.Where(row => row.At.IsChildOf(root)).Select(row => row.Row);

    /// <summary>
    /// The rows that the readers made of a component, with the conversations of one that talks. A component that only
    /// helps another on its object, such as the lock of a door, gives the rows of that one.
    /// </summary>
    public IReadOnlyList<Ref> RowsOf(Component component) =>
        _made.TryGetValue(component, out var own)
            ? own
            : component.GetComponents<MonoBehaviour>()
                .SelectMany(other => other != null && _made.TryGetValue(other, out var rows) ? rows : Enumerable.Empty<Ref>())
                .Distinct().ToList();

    /// <summary>Notes a row of a component.</summary>
    public void AddMade(Component component, Ref row)
    {
        if (!_made.TryGetValue(component, out var rows)) _made.Add(component, rows = new List<Ref>());
        if (!rows.Contains(row)) rows.Add(row);
    }

    /// <summary>Takes back a row that the export leaves out after all.</summary>
    public void Forget(Ref row)
    {
        foreach (var rows in _made.Values) rows.Remove(row);
    }

    /// <summary>
    /// The rows that nobody can touch without this part of their object. A door can lie above the part that a switch
    /// takes away, which holds its picture and its colliders.
    /// </summary>
    public IEnumerable<Ref> RowsTouchedBy(Transform part) =>
        _rows.Where(row => IsTouchedBy(row.At, part)).Select(row => row.Row);

    /// <summary>The same for the talking objects, by their `Speaker.ObjectId`.</summary>
    public IEnumerable<string> SpeakersTouchedBy(Transform part) =>
        _speakers.Where(speaker => IsTouchedBy(speaker.At, part)).Select(speaker => speaker.Id);

    private static bool IsTouchedBy(Transform thing, Transform part) =>
        thing != part && part.IsChildOf(thing) && Presence.HoldsAll(
            part,
            thing.GetComponentsInChildren<Collider>(includeInactive: true).Select(body => body.transform),
            Above);

    /// <summary>The `Speaker.ObjectId` of each talking object that is the given one or lies below it.</summary>
    public IEnumerable<string> SpeakersUnder(Transform root) =>
        _speakers.Where(speaker => speaker.At.IsChildOf(root)).Select(speaker => speaker.Id);

    public void AddSpeaker(Component component, string id) => _speakers.Add((component.transform, id));

    private readonly List<Transform> _switched = new();

    /// <summary>The objects that a known switch turns on or off, with or without a row.</summary>
    public IReadOnlyList<Transform> SwitchedObjects => _switched;

    public void AddSwitched(IEnumerable<Component?> objects) =>
        _switched.AddRange(objects.Where(found => found != null).Select(found => found!.transform));

    private readonly HashSet<Transform> _switchedOn = new();

    /// <summary>Notes the objects that a switch turns on. A collider that it enables leaves its object as it is.</summary>
    public void AddSwitchedOn(IEnumerable<Component?> objects) =>
        _switchedOn.UnionWith(objects.Where(found => found != null && found is not Collider).Select(found => found!.transform));

    /// <summary>Whether the row's object is there at some time. Ask only after every switch of the scene is read.</summary>
    public bool CanBeThere(Ref row) => _rows.Where(known => known.Row == row).Any(known => CanBeThere(known.At));

    /// <inheritdoc cref="CanBeThere(Ref)"/>
    public bool CanSpeak(string id) => _speakers.Where(speaker => speaker.Id == id).Any(speaker => CanBeThere(speaker.At));

    private bool CanBeThere(Transform at) => Presence.CanBeThere(at, Above, IsOn, _switchedOn);

    /// <summary>Whether an object below another one is on there. It says nothing about the other one itself.</summary>
    public static bool IsOnBelow(Component part, Component top) => Presence.CanBeThere(
        part.transform,
        at => at == top.transform ? null : Above(at),
        at => at == top.transform || IsOn(at),
        Array.Empty<Transform>());

    private static Transform? Above(Transform at) => at.parent == null ? null : at.parent;

    private static bool IsOn(Transform at) => at.gameObject.activeSelf;

    public Position PositionOf(Component component) => GameWorld.Position(Map, component.transform.position);

    /// <summary>Every object with a saved GUID, by which quests and crime regions find it.</summary>
    public IEnumerable<SceneObject> SavedObjects()
    {
        foreach (var component in All<GuidComponent>())
        {
            if (SceneIdentity.Of(component) is { } id) yield return new SceneObject(id, PositionOf(component), Waypoints(component));
        }
    }

    /// <summary>`WaypointPackage.OnEnter`. The points move with the object but do not turn with it.</summary>
    private IReadOnlyList<Position>? Waypoints(Component component)
    {
        if (component.GetComponent<WaypointComponent>() is not { } waypoints || waypoints == null) return null;
        return ThisGame.IsPoint(waypoints)
            ? new[] { PositionOf(component) }
            : waypoints.points.Select(point => GameWorld.Position(Map, component.transform.position + point.position)).ToList();
    }

    private readonly Dictionary<Component, string> _madeIds = new();
    private readonly Dictionary<string, int> _idsMade = new(StringComparer.Ordinal);

    /// <summary>The id of the row for a component, and whether the game saves it.</summary>
    /// <remarks>
    /// Variants of one building can stand at one spot, so an id from a place is counted. The count repeats
    /// between exports of one build, because the readers go through the hierarchy in its order.
    /// </remarks>
    public (string Id, bool Saved) IdOf(Component component)
    {
        if (SceneIdentity.Of(component.GetComponent<GuidComponent>()) is { } saved) return (saved, true);
        if (_madeIds.TryGetValue(component, out var made)) return (made, false);
        var place = SceneIdentity.FromPlace(Cell.id, component.GetType(), component.transform.position);
        var count = _idsMade[place] = _idsMade.TryGetValue(place, out var before) ? before + 1 : 1;
        return (_madeIds[component] = count == 1 ? place : $"{place}/{count}", false);
    }

    /// <summary>Reads one row from each component. A build that gives null leaves the component out.</summary>
    public void Each<TComponent, TRow>(
        ReadingRun run,
        Kind kind,
        List<TRow> rows,
        IEnumerable<TComponent> components,
        Func<TComponent, Ref, Placement, TRow?> build)
        where TComponent : Component
        where TRow : class
    {
        foreach (var component in components)
        {
            var (id, saved) = IdOf(component);
            var owner = new Ref { Kind = kind, Id = id };
            var row = run.Row(
                owner,
                component.GetType().Name,
                () => build(
                    component,
                    owner,
                    new Placement(PositionOf(component), saved, component.gameObject.activeInHierarchy)));
            if (row == null) continue;
            rows.Add(row);
            _rows.Add((component.transform, owner));
            AddMade(component, owner);
        }
    }
}

/// <summary>What every row of a scene object says about it.</summary>
public sealed record Placement(Position Position, bool HasSavedId, bool PresentAtStart);

/// <summary>An object that the game finds by its saved GUID, with the waypoints it holds.</summary>
public sealed record SceneObject(string Id, Position Position, IReadOnlyList<Position>? Waypoints);

public static class SceneIdentity
{
    private static readonly HiddenField<GuidComponent, bool> MadeAtLoad = new("generatedRuntimeGUID");

    /// <summary>
    /// The GUID that the game saves with a scene object and finds it by, or null. An object without a saved
    /// GUID receives a random one in `Awake` that looks like a saved one and differs on every load. While it
    /// is inactive it has the empty GUID.
    /// </summary>
    public static string? Of(GuidComponent? component) =>
        component is null || component.Guid == System.Guid.Empty || MadeAtLoad.Of(component)
            ? null
            : component.Guid.ToString();

    /// <summary>
    /// An id for an object without a saved GUID, in centimetres. It repeats between exports of one build,
    /// because a scene loads its objects at the same place each time.
    /// </summary>
    public static string FromPlace(string cellId, Type component, Vector3 position)
    {
        return $"{cellId}/{component.Name}/{Centimetres(position.x)}_{Centimetres(position.y)}_{Centimetres(position.z)}";

        static long Centimetres(float metres) => (long)Math.Round(metres * 100.0);
    }
}

/// <summary>A field that the game keeps private. It fails when a build has no such field.</summary>
public sealed class HiddenField<TOwner, TValue>
{
    private readonly FieldInfo _field;

    public HiddenField(string name)
    {
        _field = typeof(TOwner).GetField(
                name, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly)
            ?? throw new MissingFieldException(typeof(TOwner).FullName, name);
        if (!typeof(TValue).IsAssignableFrom(_field.FieldType))
            throw new MissingFieldException($"{typeof(TOwner).FullName}.{name} is a {_field.FieldType}, not a {typeof(TValue)}.");
    }

    public TValue Of(TOwner owner) => (TValue)_field.GetValue(owner);
}

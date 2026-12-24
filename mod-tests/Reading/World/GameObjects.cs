using System;
using System.Collections.Generic;
using System.Reflection;
using System.Runtime.CompilerServices;
using Ardenfall;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Tests.Reading.World;

/// <summary>Real game objects without the engine that normally creates them.</summary>
internal static class GameObjects
{
    private static int _lastPointer;

    public static ReadingRun Run() => new(
        _ => throw new InvalidOperationException("No sprite expected."),
        _ => throw new InvalidOperationException("No texture expected."));

    /// <summary>An object that Unity's own null check accepts as alive.</summary>
    public static T Alive<T>()
        where T : UnityEngine.Object
    {
        var instance = (T)RuntimeHelpers.GetUninitializedObject(typeof(T));
        Set(typeof(UnityEngine.Object), instance, "m_CachedPtr", new IntPtr(++_lastPointer));
        return instance;
    }

    public static void Set(Type type, object instance, string field, object value) =>
        (type.GetField(field, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)
            ?? throw new MissingFieldException(type.Name, field)).SetValue(instance, value);

    /// <summary>A map of one column with 10 metre cells. A null name leaves a gap in the grid.</summary>
    public static MapData Map(string? doorName, params string?[] cellNames)
    {
        var map = Alive<MapData>();
        map.id = "map";
        map.gridSize = new UnityEngine.Vector2Int(1, cellNames.Length);
        map.mapSettings = Alive<MapSettings>();
        map.mapSettings.cellSize = 10;
        map.mapSettings.doorLocationName = doorName;
        var generated = Alive<GeneratedMapReferencesAsset>();
        generated.buildCellList = new List<CellData>();
        foreach (var name in cellNames)
        {
            if (name == null)
            {
                generated.buildCellList.Add(null!);
                continue;
            }

            var cell = Alive<CellData>();
            cell.map = map;
            cell.cellSettings = new CellSettings { cellInGameName = name };
            generated.buildCellList.Add(cell);
        }

        map.EditorCachedGeneratedAssetReferences = generated;
        Set(typeof(MapData), map, "foundRuntimeCachedGeneratedAssets", true);
        return map;
    }
}

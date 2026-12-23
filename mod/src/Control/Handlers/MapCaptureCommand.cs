using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall;
using ArdenfallCompendium.Control.Args;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Control.MapCapture;
using ArdenfallCompendium.Export;
using HotRepl.Control;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using UnityEngine;

namespace ArdenfallCompendium.Control.Handlers;

/// <summary>Captures a declared map-cell range as content-hashed plates.</summary>
public sealed class MapCaptureCommand : IControlCommandHandler<MapCaptureArgs, MapCaptureResult>
{
    private readonly string _gameVersion;
    private readonly Action<System.Collections.IEnumerator> _startCoroutine;
    private readonly Func<string, MapCaptureGrid?> _gridOf;

    public MapCaptureCommand(
        string gameVersion,
        Action<System.Collections.IEnumerator> startCoroutine,
        Func<string, MapCaptureGrid?>? gridOf = null)
    {
        _gameVersion = gameVersion;
        _startCoroutine = startCoroutine ?? throw new ArgumentNullException(nameof(startCoroutine));
        _gridOf = gridOf ?? DeclaredGrid;
    }

    public string Name => "map.capture";

    public int Version => 1;

    public ControlCommandKind Kind => ControlCommandKind.Job;

    public bool MutatesState => true;

    public async ValueTask<ControlCommandResult<MapCaptureResult>> ExecuteAsync(
        ControlCommandContext<MapCaptureResult> context,
        MapCaptureArgs args,
        CancellationToken cancellationToken)
    {
        if (!Path.IsPathRooted(args.OutputBaseDir))
            return CompendiumCommandResults.Validation(
                context, "relativeFolder", $"The output folder '{args.OutputBaseDir}' is not an absolute path.");
        var mapValidation = CompendiumCommandResults.RequiredString(context, args.MapId, "mapId");
        if (mapValidation != null) return mapValidation;
        if (args.PixelsPerUnit <= 0 || float.IsNaN(args.PixelsPerUnit) || float.IsInfinity(args.PixelsPerUnit))
            return CompendiumCommandResults.Validation(
                context, "invalidPixels", "pixelsPerUnit must be finite and positive.");

        var grid = _gridOf(args.MapId);
        if (grid == null)
            return CompendiumCommandResults.Precondition(
                context,
                "mapSettingsMissing",
                $"No map declaration provides a grid and cell size for '{args.MapId}'.");
        if (args.MinCellX < grid.OffsetX || args.MaxCellX >= grid.OffsetX + grid.SizeX
            || args.MinCellY < grid.OffsetY || args.MaxCellY >= grid.OffsetY + grid.SizeY
            || args.MaxCellX < args.MinCellX || args.MaxCellY < args.MinCellY)
            return CompendiumCommandResults.Validation(
                context,
                "invalidCellRange",
                $"Cell range [{args.MinCellX},{args.MinCellY}]..[{args.MaxCellX},{args.MaxCellY}] is outside the declared grid.");

        var pixelsPerCell = (int)Math.Round(
            args.PixelsPerUnit * grid.CellSize,
            MidpointRounding.AwayFromZero);
        if (pixelsPerCell <= 0 || pixelsPerCell > 4096)
            return CompendiumCommandResults.Validation(
                context,
                "invalidPixels",
                $"pixelsPerUnit produces unsupported {pixelsPerCell} pixel cell plates.");

        var name = $"{args.MapId}-{DateTime.UtcNow:yyyyMMdd-HHmmssfff}";
        var stagingDir = Path.Combine(args.OutputBaseDir, "captures", ".staging-" + name);
        var publishedDir = Path.Combine(args.OutputBaseDir, "captures", name);
        var inputs = CellCapture.Inputs(
            args.MapId,
            _gameVersion,
            grid,
            pixelsPerCell,
            args.MinCellX,
            args.MinCellY,
            args.MaxCellX,
            args.MaxCellY,
            CellCapture.DefaultCameraHeight,
            CellCapture.CaptureCullingMask());
        var requested = (args.MaxCellX - args.MinCellX + 1) * (args.MaxCellY - args.MinCellY + 1);

        var capture = new CellCapture(_startCoroutine, CellCapture.FileWriter(stagingDir));
        var snapshot = await capture.CaptureAsync(
            inputs,
            tiles => context.Progress.Report(new ControlCommandProgress(new JObject { ["tiles"] = tiles })),
            cancellationToken).ConfigureAwait(false);
        if (snapshot.Failure != null)
            return CompendiumCommandResults.Precondition(context, "captureFailed", snapshot.Failure);
        if (snapshot.Tiles.Count != requested)
            return CompendiumCommandResults.Precondition(
                context, "captureIncomplete", $"The capture holds {snapshot.Tiles.Count} of {requested} cells.");

        var record =
            $"map-capture-{args.MapId}-{pixelsPerCell}-{args.MinCellX}.{args.MinCellY}-{args.MaxCellX}.{args.MaxCellY}.json";
        await FrameSlices.Run(_startCoroutine, Publish()).ConfigureAwait(false);

        return ControlCommandResult.Ok(new MapCaptureResult
        {
            MapId = args.MapId,
            Tiles = snapshot.Tiles.Count,
            AuthoredTiles = snapshot.Tiles.Count(tile => tile.Authored),
            EmptyTiles = snapshot.Tiles.Count(tile => tile.Empty),
            Bytes = snapshot.Tiles.Sum(tile => (long)tile.Bytes),
            PixelsPerUnit = snapshot.Inputs.PixelsPerUnit,
            Restored = snapshot.Restored,
            PublishedDir = publishedDir,
        });

        IEnumerable<object?> Publish()
        {
            AtomicFile.WriteAllText(
                Path.Combine(stagingDir, record), JsonConvert.SerializeObject(snapshot, Formatting.Indented));
            Directory.Move(stagingDir, publishedDir);
            yield break;
        }
    }

    private static MapCaptureGrid? DeclaredGrid(string mapId)
    {
        var maps = ArdenfallGame.instance?.worldData?.maps;
        if (maps == null) return null;
        foreach (var map in maps)
        {
            if (map == null || !string.Equals(map.id, mapId, StringComparison.Ordinal)) continue;
            if (map.mapSettings == null) return null;
            return new MapCaptureGrid(
                map.gridOffset.x,
                map.gridOffset.y,
                map.gridSize.x,
                map.gridSize.y,
                map.mapSettings.cellSize);
        }

        return null;
    }
}

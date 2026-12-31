using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall;
using Ardenfall.Effects;
using Ardenfall.FoliageV2;
using Ardenfall.Sky;
using ArdenfallCompendium.Control.Args;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Reading;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Photos;

/// <summary>The pictures of the map from above, one for each cell of its grid.</summary>
public sealed partial class PhotoSession
{
    /// <summary>
    /// Effects that depend on the distance of the camera or on what else is in the picture. Neighbouring parts
    /// would differ. The names are those of the classes.
    /// </summary>
    private static readonly HashSet<string> Uneven = new(StringComparer.Ordinal)
    {
        "AutoExposureOverride", "Bloom", "Blur", "ChromaticAberration", "CloudShadows", "DepthOfField", "FilmGrain", "Fog",
        "LensDistortion", "LightStreaks", "MotionBlur", "Ripples", "Sunshafts", "Vignette",
    };

    /// <summary>In metres above the lowest point of the world, from where the game counts its distances to objects.</summary>
    private const float LowEye = 60;

    public async Task<MapCaptureResult> Capture(MapCaptureArgs args, Action<string> report, CancellationToken cancellation)
    {
        MapCaptureResult? result = null;
        await FrameSlices.Run(_startCoroutine, Alone(Work())).ConfigureAwait(false);
        return result!;

        IEnumerable<object?> Work()
        {
            var camera = _camera ?? throw new ExportRefusal("notEntered", "Call photos.enter first.");
            var clock = Stopwatch.StartNew();
            var map = WorldManager.instance.currentMap;
            if (map.id != args.MapId)
                throw new ExportRefusal("mapNotLoaded", $"The game has loaded the map '{map.id}' and not '{args.MapId}'.");
            var view = new MapCell(args.CellX, args.CellY, map.mapSettings.cellSize, args.PixelsPerMetre);
            var cell = map.GetCellByGridPosition(new Vector2Int(args.CellX - map.gridOffset.x, args.CellY - map.gridOffset.y));
            result = new MapCaptureResult { CellSize = map.mapSettings.cellSize, Ground = "empty", Weather = args.Weather };
            var off = new List<Renderer>();
            var people = new List<CharacterBase>();
            var effects = new List<VolumeComponent>();
            var lodBias = QualitySettings.lodBias;
            Freeze(false);
            try
            {
                StartWeather(MapWeather(args.Weather));
                result.Weather = WeatherManager.instance.GetCurrentWeather().weatherData.name;
                SetHour(args.Hour);
                camera.Use();
                Haze.Share = 0;
                camera.Expose(args.Exposure);

                // The game leaves out what is far from the camera when it changes to another cell, so it loads the
                // cell from close by.
                var middle = new Vector3(view.Middle.X, LowEye, view.Middle.Z);
                var before = WorldStreamer.instance.centerCell;
                camera.Aim(middle, middle + Vector3.forward, 60);
                report("loading");
                foreach (var step in Loaded(cancellation, report)) yield return step;
                if (WorldStreamer.instance.streamQueue.HasTasks())
                    throw new ExportRefusal("notLoaded", $"The cell {args.CellX}.{args.CellY} was not loaded within {LoadSeconds} seconds.");
                if (WorldStreamer.instance.centerCell != before)
                    foreach (var step in Unload()) yield return step;

                result.Ground = cell == null ? "empty"
                    : WorldManager.instance.loadedCells.Contains(cell) ? "authored"
                    : WorldManager.instance.distantCellMeshes.ContainsKey(cell) ? "distant"
                    : "empty";
                if (result.Ground == "empty") yield break;

                // From here on nothing around the camera changes the light any more.
                AimDown(camera, view, view.Middle.X, view.Middle.Z);
                report("settling");
                foreach (var step in Settled(3, cancellation)) yield return step;
                SetHour(args.Hour);
                HideSigns();
                // Trees hide the paths below them.
                foreach (var trees in Object.FindObjectsOfType<FoliageTreeRenderer>()) trees.SetActiveCells(Array.Empty<CellData>(), null);
                people.AddRange(People().Where(person => person.avatar != null));
                foreach (var person in people) person.avatar.Hide();
                // They lie below a camera high above the world.
                if (VolumetricCloudRenderer.Instance is { } clouds && clouds != null) clouds.enabled = false;
                // The best mesh of everything, without a blend between two.
                QualitySettings.lodBias = 100;
                effects.AddRange(Object.FindObjectsOfType<Volume>()
                    .Select(volume => volume.HasInstantiatedProfile() ? volume.profile : volume.sharedProfile)
                    .Where(profile => profile != null)
                    .SelectMany(profile => profile.components)
                    .Where(effect => effect.active && Uneven.Contains(effect.GetType().Name)));
                foreach (var effect in effects) effect.active = false;

                var drawn = Object.FindObjectsOfType<Renderer>().Where(renderer => renderer.enabled && !renderer.forceRenderingOff).ToList();
                var hidden = drawn.Where(renderer => args.Hide.Any(entry => IsMeant(entry, renderer))).ToList();
                result.Hidden = hidden.Count;
                off.AddRange(hidden);
                off.AddRange(drawn.Where(renderer => renderer is ParticleSystemRenderer));
                foreach (var renderer in off) renderer.forceRenderingOff = true;
                var water = drawn.Except(off).Where(IsWater).ToList();
                result.Water = water.SelectMany(renderer => renderer.sharedMaterials).Where(material => material != null)
                    .Select(material => material.name).Distinct().OrderBy(name => name, StringComparer.Ordinal).ToArray();
                off.AddRange(water);
                for (var frame = 0; frame < 3; frame++) yield return NextFrame;
                Freeze(true);

                var landmarks = hidden.Where(renderer => args.Hide.Any(entry => entry.Landmark && IsMeant(entry, renderer))).ToList();
                var takes = new List<MapTake>
                {
                    new(args.File, () => Show(water, true)),
                    new(args.DryFile, () => Show(water, false)),
                };
                if (args.LandmarkFile is { } landmarkFile)
                    takes.Add(new MapTake(landmarkFile, () => { Show(water, true); Show(landmarks, true); }, () => Show(landmarks, false)));
                report("drawing");
                foreach (var step in Parts(camera, view, takes, report, cancellation)) yield return step;
            }
            finally
            {
                foreach (var renderer in off.Where(renderer => renderer != null)) renderer.forceRenderingOff = false;
                foreach (var person in people.Where(person => person != null)) person.avatar.Show();
                foreach (var effect in effects.Where(effect => effect != null)) effect.active = true;
                QualitySettings.lodBias = lodBias;
                Freeze(false);
                result.Memory = PhotoMemory.Now();
                result.Milliseconds = clock.ElapsedMilliseconds;
            }
        }
    }

    /// <summary>All cells of a map have the same weather, also where a player never has it.</summary>
    private static Weather MapWeather(string name) =>
        (name == Clear
            ? PossibleWeathers().FirstOrDefault(found => found.weather.name.EndsWith("_clear", StringComparison.Ordinal))?.weather
            : Weathers().FirstOrDefault(found => found.name == name))
        ?? throw new ExportRefusal(
            "unknownWeather", $"There is no weather '{name}'. There are {string.Join(", ", Weathers().Select(found => found.name))}.");

    /// <summary>Draws the parts of a cell in each of these ways.</summary>
    private static IEnumerable<object?> Parts(
        PhotoCamera camera, MapCell view, IReadOnlyList<MapTake> takes, Action<string> report, CancellationToken cancellation)
    {
        // The mean of four by four pixels, as light.
        const int halvings = 2;
        var side = view.ViewPixels << halvings;
        var target = camera.Open(side, side);
        var pictures = takes.Select(_ => new Texture2D(view.Pixels, view.Pixels, TextureFormat.RGB24, false)).ToList();
        try
        {
            var count = 0;
            var from = new RectInt(view.MarginPixels, view.MarginPixels, view.PartPixels, view.PartPixels);
            foreach (var part in view.Parts())
            {
                cancellation.ThrowIfCancellationRequested();
                AimDown(camera, view, part.X, part.Z);
                for (var at = 0; at < takes.Count; at++)
                {
                    takes[at].Before();
                    // The first frame after a move still culls for the old place.
                    foreach (var step in camera.Draw(at == 0 ? 3 : 2, NextFrame)) yield return step;
                    PhotoCamera.Copy(target, halvings, from, pictures[at], part.Left, part.Bottom);
                    takes[at].After?.Invoke();
                }

                report($"drawing {++count}");
            }

            for (var at = 0; at < takes.Count; at++) AtomicFile.WriteAllBytes(takes[at].File, ImageConversion.EncodeToPNG(pictures[at]));
        }
        finally
        {
            camera.Close(target);
            foreach (var picture in pictures) Object.Destroy(picture);
        }
    }

    /// <param name="File">Where the picture goes.</param>
    /// <param name="Before">Shows and hides what the picture is about.</param>
    /// <param name="After">Undoes that for the next one.</param>
    private sealed record MapTake(string File, Action Before, Action? After = null);

    private static void Show(List<Renderer> renderers, bool shown)
    {
        foreach (var renderer in renderers) renderer.forceRenderingOff = !shown;
    }

    /// <summary>
    /// The picture is exact at the height that the camera looks at. That is where most of the ground lies, so that
    /// neighbouring parts fit together and an arch or a tower in the middle doesn't count.
    /// </summary>
    private static void AimDown(PhotoCamera camera, MapCell view, float x, float z)
    {
        const float sky = 1500;
        var heights = new List<float>();
        for (var across = -1; across <= 1; across++)
            for (var up = -1; up <= 1; up++)
            {
                var from = new Vector3(x + (across * view.PartSide / 3f), sky, z + (up * view.PartSide / 3f));
                if (Physics.Raycast(from, Vector3.down, out var ground, 2 * sky, LayerUtility.GetStaticLayerMask(), QueryTriggerInteraction.Ignore))
                    heights.Add(ground.point.y);
            }

        heights.Sort();
        var height = heights.Count == 0 ? 0 : heights[heights.Count / 2];
        camera.AimDown(new Vector3(x, height, z), view.FieldOfView, MapCell.Distance, MapCell.Reach);
    }

    private static bool IsWater(Renderer renderer) =>
        renderer.gameObject.layer == LayerUtility.WaterLayer
        || renderer.sharedMaterials.Any(material => material != null
            && (Has(material.name, "water") || (material.shader != null && Has(material.shader.name, "water"))));

    private static bool Has(string text, string part) => text.Contains(part, StringComparison.OrdinalIgnoreCase);

    private static bool IsMeant(HiddenObject entry, Renderer renderer)
    {
        var isNamed = false;
        // The mesh is often a part without a telling name.
        for (var part = renderer.transform; part != null && !isNamed; part = part.parent)
            isNamed = part.name.Contains(entry.Name, StringComparison.Ordinal);
        if (!isNamed) return false;
        if (entry.Within is not { } within) return true;
        if (within.Length != 4) throw new ExportRefusal("badArea", "An area has four numbers: west, east, south and north.");
        var middle = renderer.bounds.center;
        return middle.x >= within[0] && middle.x <= within[1] && middle.z >= within[2] && middle.z <= within[3];
    }
}

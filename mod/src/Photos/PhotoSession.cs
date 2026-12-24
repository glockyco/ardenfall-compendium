using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall;
using Ardenfall.Sky;
using Ardenfall.UI;
using ArdenfallCompendium.Control.Results;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Reading;
using UnityEngine;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Photos;

/// <summary>A new game that nobody plays, and the pictures taken in it.</summary>
/// <remarks>
/// A new game starts the same in each run and after each update, which no save does. It ends with the process, so
/// nothing here puts the world back. Only a shot's own changes to it are undone before the next one.
/// </remarks>
public sealed class PhotoSession
{
    private const double EnterSeconds = 180;
    private const double LoadSeconds = 90;
    private const double SteadySeconds = 20;

    /// <summary>As a share of the whole brightness. A single flickering light stays below it.</summary>
    private const float SteadyChange = 0.0005f;

    private const int SteadyFrames = 4;
    private const int FramesPerSecond = 60;

    private static readonly object NextFrame = FrameSlices.NextFrame;

    private readonly Action<IEnumerator> _startCoroutine;
    private PhotoCamera? _camera;
    private Vector3 _stand;
    private bool _busy;

    public PhotoSession(Action<IEnumerator> startCoroutine) => _startCoroutine = startCoroutine;

    public async Task<PhotosEnterResult> Enter(CancellationToken cancellation)
    {
        PhotosEnterResult? result = null;
        await FrameSlices.Run(_startCoroutine, Alone(Work())).ConfigureAwait(false);
        return result!;

        IEnumerable<object?> Work()
        {
            if (!PhotoGuard.Stands)
                throw new ExportRefusal(
                    "unguarded", $"The game was started without {PhotoGuard.Argument}, so a new game could touch the player's saves.");
            if (!ReferenceEquals(ArdenfallGame.instance, null))
                throw new ExportRefusal("worldLoaded", "This session has loaded a world already. Restart the game.");

            // The first ready-made character of the character creation, which the pictures don't show.
            var preset = CreationScreen.Layer().bodyTab.RacePresets[0].characterData;
            UnityEngine.Random.InitState(1);
            ArdenfallMaster.PlayGame((CharacterData)ParameterizedObject.CreateChildInstance(preset));
            foreach (var step in UntilInPlay(EnterSeconds, cancellation)) yield return step;

            BestQuality();
            _stand = PlayerCharacter.instance.Transform.position;
            _camera = new PhotoCamera();
            Haze.Take();
            HidePlayer();
            // The settings load other distances of ground and grass.
            foreach (var step in Loaded(cancellation, _ => { })) yield return step;
            result = new PhotosEnterResult
            {
                Map = WorldManager.instance.currentMap.id,
                Weathers = Weathers().Select(weather => weather.name).OrderBy(name => name, StringComparer.Ordinal).ToList(),
            };
        }
    }

    public async Task<PhotoTaken> Take(PhotoShot shot, Action<string> report, CancellationToken cancellation)
    {
        PhotoTaken? taken = null;
        await FrameSlices.Run(_startCoroutine, Alone(Work())).ConfigureAwait(false);
        return taken!;

        IEnumerable<object?> Work()
        {
            var camera = _camera ?? throw new ExportRefusal("notEntered", "Call photos.enter first.");
            var clock = Stopwatch.StartNew();
            var game = ArdenfallGame.instance;
            var hidden = new List<CharacterBase>();
            game.SetToolTimescale(1);
            try
            {
                SetWeather(shot.Weather);
                SetHour(shot.Hour);
                Haze.Share = shot.Haze;
                camera.Expose(shot.Exposure);

                // The game loads what is around the camera, not what is around the player.
                var place = At(shot.Subject.Point);
                var first = shot.Position is { } position ? At(position) : place + (Vector3.up * 3);
                camera.Aim(first, shot.Look is { } look ? At(look) : place + Vector3.forward, shot.Fov);
                report("loading");
                foreach (var step in OnMap(shot.Map, place, cancellation)) yield return step;
                foreach (var step in Loaded(cancellation, report)) yield return step;

                report("settling");
                var ready = Time.time + shot.Settle;
                var settling = Stopwatch.StartNew();
                while (Time.time < ready)
                {
                    cancellation.ThrowIfCancellationRequested();
                    if (settling.Elapsed.TotalSeconds > 60 + (5 * shot.Settle))
                        throw new ExportRefusal("timeStopped", $"The game's time doesn't pass. {WhyNotInPlay()}");
                    CloseMessages();
                    yield return NextFrame;
                }

                var who = Find(shot.Subject);
                if (shot.HidePeople)
                    hidden.AddRange(ThisGame.People().Where(person => person != who && person.avatar != null));
                foreach (var person in hidden) person.avatar.Hide();
                var (middle, extents) = Size(who, shot.Subject);
                var eye = shot.Around is { } around
                    ? AboveGround(PhotoView.Around(middle, who == null ? 0 : who.Transform.eulerAngles.y, around), around.AboveGround)
                    : first;
                var target = shot.Look is { } fixedLook ? At(fixedLook) : middle;
                camera.Aim(eye, target, shot.Fov);
                foreach (var step in Loaded(cancellation, report)) yield return step;
                SetHour(shot.Hour);
                CloseMessages();
                HideSigns();
                // The game takes a frame or two to put the haze and the light of the camera's place in order.
                for (var frame = 0; frame < 3; frame++) yield return NextFrame;
                game.SetToolTimescale(0);
                (middle, extents) = Size(who, shot.Subject);

                report("drawing");
                var picture = camera.Open(shot.Width * shot.Oversample, shot.Height * shot.Oversample);
                try
                {
                    var result = new Result();
                    foreach (var step in Steady(camera, picture, result, cancellation)) yield return step;
                    PhotoCamera.Write(picture, shot.Width, shot.Height, shot.File);
                    taken = Describe(camera.Camera, shot, who, middle, extents, eye, target);
                    taken.Steady = result.Steady;
                    taken.Change = result.Change;
                }
                finally
                {
                    camera.Close(picture);
                }

                taken.CellsLoaded = !WorldStreamer.instance.streamQueue.HasTasks();
                taken.Milliseconds = clock.ElapsedMilliseconds;
            }
            finally
            {
                foreach (var person in hidden.Where(person => person != null)) person.avatar.Show();
                game.SetToolTimescale(1);
            }
        }
    }

    /// <summary>Two jobs would move one camera.</summary>
    private IEnumerable<object?> Alone(IEnumerable<object?> work)
    {
        if (_busy) throw new ExportRefusal("photosBusy", "Another picture is still being taken.");
        _busy = true;
        try
        {
            foreach (var step in work)
            {
                AudioListener.volume = 0;
                HoldPlayer();
                yield return step;
            }
        }
        finally
        {
            _busy = false;
        }
    }

    private static IEnumerable<object?> UntilInPlay(double seconds, CancellationToken cancellation)
    {
        var clock = Stopwatch.StartNew();
        // The state has to last, because the loading screen closes for a moment between two loads.
        for (var calm = 0; calm < 20;)
        {
            cancellation.ThrowIfCancellationRequested();
            if (clock.Elapsed.TotalSeconds > seconds)
                throw new ExportRefusal("notInPlay", $"No game within {seconds} seconds. {WhyNotInPlay()}");
            yield return NextFrame;
            CloseMessages();
            calm = WhyNotInPlay() == null ? calm + 1 : 0;
        }
    }

    private static string? WhyNotInPlay()
    {
        var game = ArdenfallGame.instance;
        if (game == null || PlayerCharacter.instance == null) return "There is no player yet.";
        if (WorldStreamer.instance == null || game.gameUI == null) return "The world is not set up yet.";
        if (game.isLoadScreenEnabled) return "The loading screen is open.";
        if (WorldStreamer.instance.streamQueue.HasTasks()) return "Parts of the world are still loading.";
        if (game.gameUI.CurrentLayer != game.gameUI.hudLayer) return $"The layer {game.gameUI.CurrentLayer?.name} is open.";
        return game.gameUI.fadingScreen.IsFading ? "The screen is fading." : null;
    }

    private IEnumerable<object?> OnMap(string id, Vector3 position, CancellationToken cancellation)
    {
        if (WorldManager.instance.currentMap.id == id) yield break;
        var map = GameWorld.Data.maps.FirstOrDefault(found => found.id == id)
            ?? throw new ExportRefusal("unknownMap", $"There is no map '{id}'. There are {string.Join(", ", GameWorld.Data.maps.Select(found => found.id))}.");
        PlayerCharacter.instance.TeleportFar(position, map);
        _stand = position;
        foreach (var step in UntilInPlay(EnterSeconds, cancellation)) yield return step;
        HidePlayer();
    }

    /// <summary>Waits until the parts of the world around the camera are there.</summary>
    private static IEnumerable<object?> Loaded(CancellationToken cancellation, Action<string> report)
    {
        yield return NextFrame;
        WorldStreamer.instance.UpdateStreamer();
        yield return NextFrame;
        var clock = Stopwatch.StartNew();
        while (WorldStreamer.instance.streamQueue.HasTasks() && clock.Elapsed.TotalSeconds < LoadSeconds)
        {
            cancellation.ThrowIfCancellationRequested();
            report($"loading {clock.Elapsed.TotalSeconds:0} s");
            yield return NextFrame;
        }
    }

    /// <summary>Draws the frozen game until its picture stays the same. Meshes and textures arrive late.</summary>
    private static IEnumerable<object?> Steady(
        PhotoCamera camera, RenderTexture picture, Result result, CancellationToken cancellation)
    {
        // The first frames still fill the buffers that effects keep from one frame to the next.
        foreach (var step in camera.Draw(6, NextFrame)) yield return step;
        var before = PhotoCamera.Small(picture);
        var clock = Stopwatch.StartNew();
        for (var same = 0; same < SteadyFrames;)
        {
            cancellation.ThrowIfCancellationRequested();
            // Loading takes time and not frames, so the pictures lie apart.
            for (var frame = 0; frame < 5; frame++) yield return NextFrame;
            foreach (var step in camera.Draw(1, NextFrame)) yield return step;
            var after = PhotoCamera.Small(picture);
            result.Change = PhotoView.Change(before, after);
            before = after;
            same = result.Change <= SteadyChange ? same + 1 : 0;
            if (clock.Elapsed.TotalSeconds > SteadySeconds) yield break;
        }

        result.Steady = true;
    }

    private static PhotoTaken Describe(
        Camera camera, PhotoShot shot, CharacterBase? who, Vector3 middle, Vector3 extents, Vector3 eye, Vector3 target)
    {
        var solid = LayerUtility.GetStaticLayerMask();
        var points = PhotoView.PointsOf(middle, extents);
        var inside = points.Where(point => Shows(camera, point)).ToList();
        // A place has ground and walls of its own, which hide nothing of it.
        var margin = who == null ? shot.Subject.Radius : 0.3f;
        string? hiddenBy = null;
        var free = 0;
        foreach (var point in inside)
        {
            if (!Physics.Linecast(eye, point, out var hit, solid, QueryTriggerInteraction.Ignore)
                || Vector3.Distance(hit.point, point) <= margin)
                free++;
            else
                hiddenBy ??= hit.collider.name;
        }

        return new PhotoTaken
        {
            Position = Of(eye),
            Look = Of(target),
            InFrame = (float)inside.Count / points.Count,
            Visible = inside.Count == 0 ? 0 : (float)free / inside.Count,
            HiddenBy = hiddenBy,
            Clearance = Physics.Raycast(eye, target - eye, out var ahead, 1000, solid, QueryTriggerInteraction.Ignore)
                ? ahead.distance
                : null,
            InsideSomething = Physics.CheckSphere(eye, 0.15f, solid, QueryTriggerInteraction.Ignore),
            People = ThisGame.People()
                .Where(person => person != null && Shows(camera, person.EyePosition) && !(shot.HidePeople && person != who))
                .Where(person => !Physics.Linecast(eye, person.EyePosition, solid, QueryTriggerInteraction.Ignore))
                .Select(person => person.GetVisualName()).OrderBy(name => name, StringComparer.Ordinal).ToList(),
            Region = WorldManager.instance.regionManager.currentRegion?.name,
            Weather = WeatherManager.instance.GetCurrentWeather()?.weatherData?.name,
        };
    }

    private static bool Shows(Camera camera, Vector3 point)
    {
        var seen = camera.WorldToViewportPoint(point);
        return seen.z > camera.nearClipPlane && seen.x is > 0 and < 1 && seen.y is > 0 and < 1;
    }

    /// <summary>Null for a place.</summary>
    private static CharacterBase? Find(PhotoSubject subject)
    {
        if (subject.Character is not { } name) return null;
        var place = At(subject.Point);
        var near = ThisGame.People()
            .Where(person => person != null && person.avatar != null && !person.Dead)
            .OrderBy(person => Vector3.Distance(person.Transform.position, place)).ToList();
        var found = near.FirstOrDefault(person => person.GetVisualName() == name || person.characterData.name == name);
        if (found != null && Vector3.Distance(found.Transform.position, place) <= subject.Radius) return found;
        var others = string.Join(", ", near.Take(12).Select(person =>
            $"{person.GetVisualName()} ({person.characterData.name}) at {person.Transform.position}"));
        throw new ExportRefusal(
            "subjectMissing",
            found == null
                ? $"Nobody called '{name}' is loaded near {place}. Nearest: {others}"
                : $"'{name}' is at {found.Transform.position}, more than {subject.Radius} m from {place}.");
    }

    private static (Vector3 Middle, Vector3 Extents) Size(CharacterBase? who, PhotoSubject subject)
    {
        if (who == null) return (At(subject.Point), Vector3.one * subject.Radius);
        Bounds? all = null;
        foreach (var renderer in who.avatar.GetComponentsInChildren<Renderer>())
        {
            if (!renderer.enabled || renderer is ParticleSystemRenderer) continue;
            if (all is { } bounds) bounds.Encapsulate(renderer.bounds);
            else bounds = renderer.bounds;
            all = bounds;
        }

        return all is { } size
            ? (size.center, size.extents)
            : throw new ExportRefusal("subjectInvisible", $"'{subject.Character}' has nothing to draw.");
    }

    private static Vector3 AboveGround(Vector3 eye, float? height)
    {
        if (height is not { } least) return eye;
        var solid = LayerUtility.GetStaticLayerMask();
        // Nothing below means that the camera is under the ground, and the ray from above finds it.
        if (!Physics.Raycast(eye, Vector3.down, out var ground, 500, solid, QueryTriggerInteraction.Ignore)
            && !Physics.Raycast(eye + (Vector3.up * 300), Vector3.down, out ground, 300, solid, QueryTriggerInteraction.Ignore))
            return eye;
        return new Vector3(eye.x, Mathf.Max(eye.y, ground.point.y + least), eye.z);
    }

    private static void SetWeather(string name)
    {
        var weather = Weathers().FirstOrDefault(found => found.name == name)
            ?? throw new ExportRefusal(
                "unknownWeather", $"There is no weather '{name}'. There are {string.Join(", ", Weathers().Select(found => found.name))}.");
        var manager = WeatherManager.instance;
        manager.weatherBasedOnRegion = false;
        if (manager.GetCurrentWeather()?.weatherData != weather || manager.WeatherTransitionEnabled)
            manager.StartWeather(weather, 0, true);
    }

    private static List<Weather> Weathers() =>
        BuiltLookupTable.GetAssetsOfType<Weather>().Where(weather => weather != null).ToList();

    private static void SetHour(float hour)
    {
        var time = WorldSingleton<TimeManager>.Instance;
        time.timeMultiplier = 0;
        time.SetTime((long)(hour * 3600));
        ArdenfallSkybox.instance.ForceUpdate();
    }

    private static void CloseMessages()
    {
        if (AlertMessageUI.IsOpen) Object.FindObjectOfType<AlertMessageUI>(includeInactive: true).OnOkButtonClick();
    }

    /// <summary>The blur behind menus, and texts that hang in the world.</summary>
    private static void HideSigns()
    {
        var blur = ArdenfallGame.instance.gameUI.blurVolume;
        if (blur != null) blur.gameObject.SetActive(false);
        foreach (var canvas in Object.FindObjectsOfType<Canvas>().Where(found => found.renderMode == RenderMode.WorldSpace))
            canvas.enabled = false;
    }

    private static void HidePlayer()
    {
        var player = PlayerCharacter.instance;
        player.DisableInput();
        player.GodMode = true;
        player.avatar.Hide();
    }

    /// <summary>The ground below the player unloads while the camera is far away.</summary>
    private void HoldPlayer()
    {
        if (_camera != null && PlayerCharacter.instance != null && !ArdenfallGame.instance.isLoadScreenEnabled)
            PlayerCharacter.instance.Transform.position = _stand;
    }

    /// <summary>The same for everyone, whatever the player has set.</summary>
    private static void BestQuality()
    {
        var defaults = DefaultGameSettingsAsset.Instance;
        var game = Object.Instantiate(defaults).defaultGameSettings;
        game.gamma = 1;
        game.retroEffect = GameSettings.PixelizeEffect.None;
        game.enableAutoSave = false;
        game.enableVsync = false;
        // The first level is the highest.
        var graphics = defaults.InstantiateGraphicsSettingsLevel(0);
        graphics.shadowQuality = GraphicSettings.ShadowQuality.Ultra;
        graphics.ambientOcclusion = GraphicSettings.AmbientOcclusion.Ultra;
        graphics.shadowDistance = 160;
        graphics.foliageDistanceMultiplier = 2;
        graphics.terrainGrassDistanceMultiplier = 2;
        graphics.terrainGrassShadows = true;
        graphics.lodBias = 3;
        graphics.lightDistance = 4;
        ThisGame.PictureSettings(game, graphics);
        ArdenfallSettings.UpdateSettings(game, graphics, 0);
        // In batch mode nothing else limits the frames, and the game sets this back to no limit.
        Application.targetFrameRate = FramesPerSecond;
    }

    private static Vector3 At(float[] point) =>
        point.Length == 3
            ? new Vector3(point[0], point[1], point[2])
            : throw new ExportRefusal("badPoint", "A point has three numbers.");

    private static float[] Of(Vector3 point) => new[] { point.x, point.y, point.z };

    private sealed class Result
    {
        public bool Steady { get; set; }

        public float Change { get; set; }
    }
}

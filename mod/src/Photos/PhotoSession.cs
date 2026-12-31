using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall;
using Ardenfall.RecordSystem;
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
public sealed partial class PhotoSession
{
    private const double EnterSeconds = 180;
    private const double LoadSeconds = 90;
    private const double SteadySeconds = 20;

    /// <summary>Of game time. After a change of the hour people walk to where they belong, up to 50 metres.</summary>
    private const float ArriveSeconds = 60;

    /// <summary>
    /// Of 255. Each part of the small picture is the mean of some hundred pixels, so the noise of an effect stays
    /// far below this, and a plant, a wall or a finer texture that arrives late lies above.
    /// </summary>
    private const int Noise = 5;

    private const int SteadyFrames = 4;

    /// <summary>The game queues its trees in each frame, drawn or not, so fewer frames leave less behind.</summary>
    private const int FramesPerSecond = 30;

    /// <summary>The corners of a turned square, each in a row and a column of its own.</summary>
    private static readonly (float X, float Y)[] Shifts = { (-0.125f, -0.375f), (0.375f, -0.125f), (0.125f, 0.375f), (-0.375f, 0.125f) };

    private static readonly object NextFrame = FrameSlices.NextFrame;

    private readonly Action<IEnumerator> _startCoroutine;
    private PhotoCamera? _camera;
    private Vector3 _stand;
    private bool _busy;
    private bool _left;
    private bool? _bestQuality;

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

            SetQuality(best: true);
            _stand = PlayerCharacter.instance.Transform.position;
            _camera = new PhotoCamera(PlayerCharacter.instance.cameraController);
            _camera.Use();
            Haze.Take();
            HidePlayer();
            // The settings load other distances of ground and grass.
            foreach (var step in Loaded(cancellation, _ => { })) yield return step;
            foreach (var step in Unload()) yield return step;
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
            var hidden = new List<CharacterBase>();
            var leftOut = new List<Renderer>();
            CharacterBase? who = null;
            Freeze(false);
            camera.Use();
            try
            {
                SetQuality(shot.BestQuality);
                SetHour(shot.Hour);
                Haze.Share = shot.Haze;
                camera.Expose(shot.Exposure);

                // The game loads what is around the camera, not what is around the player.
                var place = At(shot.Subject.Point);
                var first = shot.Position is { } position ? At(position) : place + (Vector3.up * 3);
                var cell = WorldStreamer.instance.centerCell;
                camera.Aim(first, shot.Look is { } look ? At(look) : place + Vector3.forward, shot.Fov);
                report("loading");
                foreach (var step in OnMap(shot.Map, place, cancellation)) yield return step;
                foreach (var step in Loaded(cancellation, report)) yield return step;
                // The game unloads the scenes it leaves, but keeps their meshes and textures until a loading screen.
                if (WorldStreamer.instance.centerCell != cell)
                    foreach (var step in Unload()) yield return step;

                report("settling");
                foreach (var step in Settled(shot.Settle, cancellation)) yield return step;

                // The engine doesn't move the bones of someone whom no camera draws, and here none draws until the
                // picture. The camera would aim at the pose that was drawn last.
                foreach (var person in People()) AlwaysMove(person);
                if (shot.Subject.Head)
                    foreach (var step in Arrived(shot.Subject, cancellation)) yield return step;
                else if (shot.Subject.Character != null)
                    foreach (var step in Appeared(camera, shot, report, cancellation)) yield return step;
                who = Find(shot.Subject);
                if (who != null) Cull(who, false);
                if (shot.HidePeople)
                    hidden.AddRange(People().Where(person => person != who && person.avatar != null));
                foreach (var person in hidden) person.avatar.Hide();
                Aim(camera, shot, who, first);
                foreach (var step in Loaded(cancellation, report)) yield return step;
                SetHour(shot.Hour);
                // The region and the areas around the camera, which decide, are known only now.
                SetWeather(shot.Weather);
                CloseMessages();
                HideSigns();
                leftOut.AddRange(Object.FindObjectsOfType<Renderer>().Where(renderer =>
                    !renderer.forceRenderingOff && shot.Hide.Any(name => renderer.gameObject.name.Contains(name, StringComparison.Ordinal))));
                foreach (var renderer in leftOut) renderer.forceRenderingOff = true;
                foreach (var step in Blended(cancellation)) yield return step;
                Freeze(true);
                report("drawing");
                var picture = camera.Open(shot.Width, shot.Height);
                try
                {
                    // The camera goes to where the head is now. The first frames can still bring the bones up to date.
                    var view = Aim(camera, shot, who, first);
                    for (var tries = 0; tries < 5; tries++)
                    {
                        foreach (var step in camera.Draw(3, NextFrame)) yield return step;
                        if (Vector3.Distance(Size(who, shot.Subject).Middle, view.Middle) < 0.02f) break;
                        view = Aim(camera, shot, who, first);
                    }

                    var result = new Result();
                    if (who != null && shot.Around is { } around && around.Angles.Length * around.Heights.Length > 1)
                    {
                        report("choosing");
                        foreach (var step in Choose(camera, picture, shot, who, around, result)) yield return step;
                        view = result.Best!;
                        camera.Aim(view.Eye, view.Look, shot.Fov);
                    }

                    foreach (var step in camera.Adapted(camera.Draw(3, NextFrame))) yield return step;
                    var stops = 0f;
                    if (who != null && shot.Brighten > 0)
                    {
                        foreach (var step in Shown(camera, picture, who, result)) yield return step;
                        stops = PhotoView.Brighten(result.Before, result.After, Noise, shot.Brighten);
                    }
                    else if (shot.Brighten > 0)
                    {
                        foreach (var step in camera.Draw(3, NextFrame)) yield return step;
                        stops = PhotoView.Brighten(PhotoCamera.Small(picture, out _), shot.Brighten);
                    }

                    if (stops > 0) camera.Expose(shot.Exposure + stops);

                    foreach (var step in camera.Adapted(Steady(camera, picture, result, cancellation))) yield return step;
                    foreach (var step in Write(camera, picture, shot)) yield return step;
                    taken = Describe(camera.Camera, shot, who, view);
                    taken.Brightened = stops;
                    report("checking");
                    if (who != null)
                    {
                        foreach (var step in Shown(camera, picture, who, result)) yield return step;
                        taken.Shown = result.Share;
                    }

                    taken.Steady = result.Moving == null;
                    taken.Moving = result.Moving;
                }
                finally
                {
                    camera.Close(picture);
                }

                taken.CellsLoaded = !WorldStreamer.instance.streamQueue.HasTasks();
                taken.Memory = PhotoMemory.Now();
                taken.Milliseconds = clock.ElapsedMilliseconds;
            }
            finally
            {
                foreach (var person in hidden.Where(person => person != null)) person.avatar.Show();
                if (who != null) Cull(who, true);
                foreach (var renderer in leftOut.Where(renderer => renderer != null)) renderer.forceRenderingOff = false;
                Freeze(false);
            }
        }
    }

    /// <summary>Lets the game go on for this many seconds of its time.</summary>
    private static IEnumerable<object?> Settled(float seconds, CancellationToken cancellation)
    {
        var ready = Time.time + seconds;
        var clock = Stopwatch.StartNew();
        while (Time.time < ready)
        {
            cancellation.ThrowIfCancellationRequested();
            if (clock.Elapsed.TotalSeconds > 60 + (5 * seconds))
                throw new ExportRefusal("timeStopped", $"The game's time doesn't pass. {WhyNotInPlay()}");
            CloseMessages();
            yield return NextFrame;
        }
    }

    private static void AlwaysMove(CharacterBase person)
    {
        if (person == null || person.avatar == null) return;
        foreach (var animator in person.avatar.GetComponentsInChildren<Animator>()) animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
    }

    /// <summary>Waits until someone of the name stands still at the place, or until it takes too long.</summary>
    private static IEnumerable<object?> Arrived(PhotoSubject subject, CancellationToken cancellation)
    {
        const float still = 1.5f;
        var limit = Time.time + ArriveSeconds;
        var clock = Stopwatch.StartNew();
        CharacterBase? who = null;
        var since = Time.time;
        var at = Vector3.zero;
        while (Time.time < limit && clock.Elapsed.TotalSeconds < 3 * ArriveSeconds)
        {
            cancellation.ThrowIfCancellationRequested();
            var found = Near(subject);
            // Someone who isn't loaded anywhere doesn't come.
            if (clock.Elapsed.TotalSeconds > 5 && !ByDistance(subject).Any(person => IsCalled(person, subject.Character!))) yield break;
            if (found == null || found != who || Vector3.Distance(found.Transform.position, at) > 0.05f)
            {
                who = found;
                at = found == null ? at : found.Transform.position;
                since = Time.time;
            }
            else if (Time.time - since >= still)
            {
                yield break;
            }

            CloseMessages();
            yield return NextFrame;
        }
    }

    /// <summary>Waits until the character has a body and, if placed in the world, is where they spend this hour.</summary>
    /// <remarks>
    /// Out of sight, the game moves people between hidden points around their routine, so someone can be a hundred
    /// metres away from it. It creates them only near the camera and lets them walk from there.
    /// </remarks>
    private static IEnumerable<object?> Appeared(PhotoCamera camera, PhotoShot shot, Action<string> report, CancellationToken cancellation)
    {
        // The game creates people up to 90 m away and draws them up to 60 m away.
        const float near = 40;
        const float still = 5;
        var subject = shot.Subject;
        var record = subject.Id == null ? null
            : GameWorld.Data.masterRecordTable.GetRecords<NPCRecord>().FirstOrDefault(found => found.id.id == subject.Id)
                ?? throw new ExportRefusal("subjectMissing", $"There is no person '{subject.Id}' in this build.");
        var limit = Time.time + ArriveSeconds;
        var clock = Stopwatch.StartNew();
        var (at, since) = (Vector3.zero, Time.time);
        while (Time.time < limit && clock.Elapsed.TotalSeconds < 3 * ArriveSeconds)
        {
            cancellation.ThrowIfCancellationRequested();
            var who = Near(subject);
            if (who != null && who.avatar.HasGeneratedSkinnedMeshes())
            {
                var place = who.Transform.position;
                if (record == null || Vector3.Distance(place, At(subject.Point)) <= subject.Radius) yield break;
                if (Vector3.Distance(place, at) > 0.05f) (at, since) = (place, Time.time);
                // Whoever stands there for so long doesn't go on.
                else if (Time.time - since >= still) yield break;
            }

            if (record != null && Vector3.Distance(camera.Camera.transform.position, record.GetPosition()) > near)
            {
                var place = record.GetPosition();
                report($"following to {place}");
                camera.Aim(place + (Vector3.up * 3), place + Vector3.forward, shot.Fov);
                foreach (var step in Loaded(cancellation, report)) yield return step;
            }

            CloseMessages();
            yield return NextFrame;
        }
    }

    /// <summary>
    /// The game switches off the body of someone who is outside its camera's view or more than 60 m away, and their
    /// movement with it. Then nothing says how large they are or where their head is.
    /// </summary>
    private static void Cull(CharacterBase who, bool allowed)
    {
        var culler = who.avatar == null ? null : who.avatar.GetComponentInChildren<CharacterCuller>(true);
        if (culler == null) return;
        // Finds its character, which it otherwise does only in its first frame.
        culler.ForceUpdate();
        culler.SetForceDisableCull(!allowed);
        culler.ForceUpdate();
        // It would also set the movement back to one that stops when no camera draws.
        culler.enabled = allowed;
        if (!allowed) AlwaysMove(who);
    }

    /// <summary>Some materials, such as those of bubbles, move by the time of the clock, which goes on.</summary>
    private static void Freeze(bool frozen)
    {
        ArdenfallGame.instance.SetToolTimescale(frozen ? 0 : 1);
        foreach (var clock in Object.FindObjectsOfType<ShaderTime>()) clock.enabled = !frozen;
        foreach (var clock in Object.FindObjectsOfType<UnscaledTimePropertyUpdater>()) clock.enabled = !frozen;
    }

    private static IEnumerable<object?> Unload()
    {
        MemoryUse.AfterCleaning();
        var unloading = Resources.UnloadUnusedAssets();
        while (!unloading.isDone) yield return NextFrame;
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
        // After a visit to the caves everything outside was drawn far too bright. That was before `PhotoCamera.Adapted`,
        // and nobody has tried it since.
        if (_left)
            throw new ExportRefusal("mapLeft", "The game has left its first map. Another map needs a new start of the game.");
        var map = GameWorld.Data.maps.FirstOrDefault(found => found.id == id)
            ?? throw new ExportRefusal("unknownMap", $"There is no map '{id}'. There are {string.Join(", ", GameWorld.Data.maps.Select(found => found.id))}.");
        _left = true;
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
        var before = PhotoCamera.Small(picture, out var width);
        var clock = Stopwatch.StartNew();
        for (var same = 0; same < SteadyFrames;)
        {
            cancellation.ThrowIfCancellationRequested();
            // Loading takes time and not frames, so the pictures lie apart.
            for (var frame = 0; frame < 3; frame++) yield return NextFrame;
            foreach (var step in camera.Draw(1, NextFrame)) yield return step;
            var after = PhotoCamera.Small(picture, out _);
            result.Moving = PhotoView.Changed(before, after, width, 3, Noise);
            // Against the last picture that differed, so that a slow change adds up.
            if (result.Moving == null)
            {
                same++;
            }
            else
            {
                same = 0;
                before = after;
            }

            if (clock.Elapsed.TotalSeconds > SteadySeconds) yield break;
        }
    }

    /// <summary>Everything here is as large as the picture and gone afterwards.</summary>
    private static IEnumerable<object?> Write(PhotoCamera camera, RenderTexture picture, PhotoShot shot)
    {
        var pixels = new Texture2D(shot.Width, shot.Height, TextureFormat.RGB24, false);
        try
        {
            if (shot.Samples == 1)
            {
                PhotoCamera.Read(picture, pixels);
            }
            else
            {
                var mean = new PictureMean(pixels.GetRawTextureData<byte>().Length);
                foreach (var (x, y) in Shifts.Take(shot.Samples))
                {
                    camera.Shift(x, y);
                    foreach (var step in camera.Draw(1, NextFrame)) yield return step;
                    PhotoCamera.Read(picture, pixels);
                    mean.Add(pixels.GetRawTextureData<byte>().AsReadOnlySpan());
                }

                mean.Write(pixels.GetRawTextureData<byte>().AsSpan());
            }

            AtomicFile.WriteAllBytes(shot.File, ImageConversion.EncodeToPNG(pixels));
        }
        finally
        {
            Object.Destroy(pixels);
        }
    }

    /// <summary>Draws the picture twice and counts the parts that differ.</summary>
    private static IEnumerable<object?> Compare(
        PhotoCamera camera, RenderTexture picture, Action one, Action other, Result result)
    {
        one();
        foreach (var step in camera.Draw(3, NextFrame)) yield return step;
        var before = PhotoCamera.Small(picture, out var width);
        other();
        foreach (var step in camera.Draw(3, NextFrame)) yield return step;
        var after = PhotoCamera.Small(picture, out _);
        (result.Before, result.After) = (before, after);
        var changed = PhotoView.Changed(before, after, width, 3, Noise);
        result.Parts = changed?.Parts ?? 0;
        result.Share = changed == null ? 0 : (float)changed.Parts / changed.Of;
    }

    /// <summary>
    /// The pixels that change when the character goes, as a share of those that change when nothing else is there.
    /// </summary>
    private static IEnumerable<object?> Shown(PhotoCamera camera, RenderTexture picture, CharacterBase who, Result result)
    {
        var body = who.avatar.GetComponentsInChildren<Renderer>().Where(renderer => renderer.enabled && !renderer.forceRenderingOff).ToList();
        void Show(bool shown)
        {
            foreach (var renderer in body) renderer.forceRenderingOff = !shown;
        }

        var mask = camera.Camera.cullingMask;
        try
        {
            camera.Camera.cullingMask = body.Aggregate(0, (layers, renderer) => layers | (1 << renderer.gameObject.layer));
            foreach (var step in Compare(camera, picture, () => Show(false), () => Show(true), result)) yield return step;
            var whole = result.Parts;
            camera.Camera.cullingMask = mask;
            foreach (var step in Compare(camera, picture, () => Show(false), () => Show(true), result)) yield return step;
            // Its shadow changes too, so the share can come out above one.
            result.Share = whole == 0 ? 0 : Mathf.Min(1, (float)result.Parts / whole);
        }
        finally
        {
            camera.Camera.cullingMask = mask;
            Show(true);
        }
    }

    /// <summary>Tries the most promising views and takes the one that shows most of the character.</summary>
    private static IEnumerable<object?> Choose(
        PhotoCamera camera, RenderTexture picture, PhotoShot shot, CharacterBase who, PhotoAngle around, Result result)
    {
        const int most = 12;
        var best = float.NegativeInfinity;
        foreach (var view in Views(shot, who, around).Take(most))
        {
            camera.Aim(view.Eye, view.Look, shot.Fov);
            foreach (var step in camera.Adapted(camera.Draw(2, NextFrame))) yield return step;
            foreach (var step in Shown(camera, picture, who, result)) yield return step;
            // As much as the colliders weigh.
            var worth = view.Worth + (3 * result.Share);
            if (worth <= best) continue;
            best = worth;
            result.Best = view;
        }
    }

    private static View Aim(PhotoCamera camera, PhotoShot shot, CharacterBase? who, Vector3 first)
    {
        View view;
        if (shot.Around is { } around)
        {
            view = Views(shot, who, around).First();
        }
        else
        {
            var (middle, extents) = Size(who, shot.Subject);
            view = new View { Eye = first, Look = shot.Look is { } look ? At(look) : middle, Middle = middle, Extents = extents };
        }

        camera.Aim(view.Eye, view.Look, shot.Fov);
        return view;
    }

    /// <summary>The views around a subject, best first.</summary>
    private static List<View> Views(PhotoShot shot, CharacterBase? who, PhotoAngle around)
    {
        var (middle, extents) = Size(who, shot.Subject);
        return around.Heights
            .SelectMany(height => around.Angles.Select(angle => Around(shot, who, around, angle, height, middle, extents)))
            .OrderByDescending(view => view.Worth).ToList();
    }

    private static View Around(
        PhotoShot shot, CharacterBase? who, PhotoAngle around, float angle, float height, Vector3 middle, Vector3 extents)
    {
        var aspect = (float)shot.Width / shot.Height;
        var distance = around.Distance ?? PhotoView.Filling(extents, shot.Fov, aspect, around.Fills);
        var facing = who == null ? 0 : Facing(who, shot.Subject.Head);
        var eye = AboveGround(PhotoView.Around(middle, facing, angle, distance, height), around.AboveGround);
        var solid = LayerUtility.GetStaticLayerMask();
        var points = PhotoView.PointsOf(middle, extents);
        var visible = points.Count(point => IsFree(eye, point, solid)) / (float)points.Count;

        // Seven by seven rays through the picture say what crowds it.
        var turn = Quaternion.LookRotation(middle - eye);
        var high = Mathf.Tan(shot.Fov * Mathf.Deg2Rad / 2);
        var hits = new List<float?>();
        for (var column = -3; column <= 3; column++)
        {
            for (var row = -3; row <= 3; row++)
            {
                var way = turn * new Vector3(column / 3.5f * high * aspect, row / 3.5f * high, 1);
                hits.Add(Hit(eye, eye + (way * 1000), solid)?.distance);
            }
        }

        var reach = Vector3.Distance(eye, middle);
        var open = PhotoView.Open(hits, reach);
        var front = hits.Count(hit => hit < reach * 0.8f) / (float)hits.Count;
        // Caves have no sun.
        var sky = ArdenfallSkybox.instance;
        var light = sky != null && sky.sunTransform != null ? Vector3.Dot((eye - middle).normalized, sky.SunDirection) : 0;
        return new View
        {
            Eye = eye,
            Look = PhotoView.Turned(eye, middle, around.Turn, around.Tilt),
            Middle = middle,
            Extents = extents,
            Angle = angle,
            Height = height,
            Open = open,
            Worth = PhotoView.Worth(visible, front, open, light, who == null ? 0 : angle),
        };
    }

    /// <summary>In degrees from north. The face can look elsewhere than the body stands.</summary>
    private static float Facing(CharacterBase who, bool head)
    {
        if (head && who.GetEyeBone() is { } eyes && eyes != null)
        {
            // `CharacterBase.EyeDirection` reads the bone the same way.
            var way = -eyes.forward;
            // Someone who looks at the ground has no side to stand on.
            if (new Vector2(way.x, way.z).magnitude > 0.3f) return Mathf.Atan2(way.x, way.z) * Mathf.Rad2Deg;
        }

        return who.Transform.eulerAngles.y;
    }

    private static PhotoTaken Describe(Camera camera, PhotoShot shot, CharacterBase? who, View view)
    {
        var solid = LayerUtility.GetStaticLayerMask();
        // Read again after the drawing, because the camera could have aimed at a pose that is gone.
        var (middle, extents) = Size(who, shot.Subject);
        var points = PhotoView.PointsOf(middle, extents);
        var inside = points.Where(point => Shows(camera, point)).ToList();
        // A place has ground and walls of its own, which hide nothing of it.
        var margin = who == null ? shot.Subject.Radius : 0.3f;
        string? hiddenBy = null;
        var free = 0;
        foreach (var point in inside)
        {
            var hit = Hit(view.Eye, point, solid) ?? Hit(point, view.Eye, solid);
            if (hit is not { } known || Vector3.Distance(known.point, point) <= margin) free++;
            else hiddenBy ??= $"{known.collider.name} at {known.point}";
        }

        return new PhotoTaken
        {
            Position = Of(view.Eye),
            Look = Of(view.Look),
            Angle = view.Angle,
            Height = view.Height,
            Open = view.Open,
            InFrame = (float)inside.Count / points.Count,
            Visible = inside.Count == 0 ? 0 : (float)free / inside.Count,
            HiddenBy = hiddenBy,
            HeadShown = who != null && shot.Subject.Head ? ShowsHead(camera, who, view.Eye, solid) : null,
            Others = People()
                .Where(person => person != null && person != who && !shot.HidePeople)
                .Where(person => IsFree(view.Eye, person.EyePosition, solid))
                .Sum(person => ShareOf(camera, person)),
            Clearance = Hit(view.Eye, view.Eye + ((view.Look - view.Eye).normalized * 1000), solid)?.distance,
            InsideSomething = Physics.OverlapSphere(view.Eye, 0.15f, solid, QueryTriggerInteraction.Ignore).Any(IsSeen),
            People = People()
                .Where(person => person != null && Shows(camera, person.EyePosition) && !(shot.HidePeople && person != who))
                .Where(person => IsFree(view.Eye, person.EyePosition, solid))
                .Select(person => person.GetVisualName()).OrderBy(name => name, StringComparer.Ordinal).ToList(),
            Region = WorldManager.instance.regionManager.currentRegion?.name,
            Weather = WeatherManager.instance.GetCurrentWeather()?.weatherData?.name,
            Weathers = PossibleWeathers().Select(found => found.weather.name).ToList(),
        };
    }

    /// <summary>The first thing between two points that a player sees. Invisible walls keep only the player out.</summary>
    private static RaycastHit? Hit(Vector3 from, Vector3 to, int solid)
    {
        var way = to - from;
        if (!Physics.Raycast(from, way, out var first, way.magnitude, solid, QueryTriggerInteraction.Ignore)) return null;
        if (IsSeen(first.collider)) return first;
        RaycastHit? nearest = null;
        foreach (var hit in Physics.RaycastAll(from, way, way.magnitude, solid, QueryTriggerInteraction.Ignore))
            if (IsSeen(hit.collider) && (nearest is not { } known || hit.distance < known.distance)) nearest = hit;
        return nearest;
    }

    /// <summary>A ray only meets the outside of the ground and the rocks, so a camera below them needs the way back.</summary>
    private static bool IsFree(Vector3 one, Vector3 other, int solid) =>
        Hit(one, other, solid) == null && Hit(other, one, solid) == null;

    private static bool IsSeen(Collider collider) => !collider.name.Contains("invisible-wall", StringComparison.Ordinal);

    /// <summary>Whether the face and the crown are in the picture and nothing solid stands before them.</summary>
    private static bool ShowsHead(Camera camera, CharacterBase who, Vector3 eye, int solid)
    {
        var face = who.GetEyeBone()!.position;
        var scale = Scale(who);
        return new[] { face, face + (Vector3.up * (0.2f * scale)), face + (Vector3.down * (0.15f * scale)) }
            .All(point => Shows(camera, point) && IsFree(eye, point, solid));
    }

    /// <summary>The share of the picture that a person takes, as a box from the feet to above the eyes.</summary>
    private static float ShareOf(Camera camera, CharacterBase person)
    {
        var side = camera.transform.right * (0.3f * Scale(person));
        var feet = camera.WorldToViewportPoint(person.Transform.position - side);
        var crown = camera.WorldToViewportPoint(person.GetEyeBone() is { } eyes && eyes != null
            ? eyes.position + side + (Vector3.up * 0.2f)
            : person.EyePosition + side);
        return feet.z <= 0 || crown.z <= 0 ? 0 : PhotoView.Share(feet.x, feet.y, crown.x, crown.y);
    }

    /// <summary>One for a person of common height.</summary>
    private static float Scale(CharacterBase who) =>
        who.characterData.Race.eyeHeight.Get() * who.characterData.Race.avatarScale.Get().y / 1.6f;

    private static bool Shows(Camera camera, Vector3 point)
    {
        var seen = camera.WorldToViewportPoint(point);
        return seen.z > camera.nearClipPlane && seen.x is > 0 and < 1 && seen.y is > 0 and < 1;
    }

    /// <summary>The person of the id wherever they are, or the nearest one of the name at the place, or null.</summary>
    private static CharacterBase? Near(PhotoSubject subject) => ByDistance(subject)
        .FirstOrDefault(person => subject.Id != null
            ? person.Record != null && person.Record.id.id == subject.Id
            : IsCalled(person, subject.Character!) && Vector3.Distance(person.Transform.position, At(subject.Point)) <= subject.Radius);

    private static bool IsCalled(CharacterBase person, string name) =>
        // The game puts words in front of a name, such as for a creature that burns.
        // Some have a space behind it.
        person.GetVisualName().Trim() is var called && (called == name || called.EndsWith(" " + name, StringComparison.Ordinal));

    private static IEnumerable<CharacterBase> People() => WorldSingleton<CharacterManager>.Instance.GetAllNPCs();

    private static List<CharacterBase> ByDistance(PhotoSubject subject) => People()
        .Where(person => person != null && person.avatar != null && !person.Dead)
        .OrderBy(person => Vector3.Distance(person.Transform.position, At(subject.Point))).ToList();

    /// <summary>Null for a place.</summary>
    private static CharacterBase? Find(PhotoSubject subject)
    {
        if (subject.Character is not { } name) return null;
        if (Near(subject) is { } who) return who;
        var place = At(subject.Point);
        var near = ByDistance(subject);
        var found = near.FirstOrDefault(person => IsCalled(person, name));
        var others = string.Join(", ", near.Take(12).Select(person =>
            $"{person.GetVisualName()} ({person.characterData.name}) at {person.Transform.position}"));
        throw new ExportRefusal(
            "subjectMissing",
            found == null
                ? $"Nobody called '{name}' is loaded near {place}. "
                    + $"{People().Count(person => person != null && person.Dead && IsCalled(person, name))} of the name are dead. "
                    + $"{WhereIs(subject)}Nearest: {others}"
                : $"'{name}' is at {found.Transform.position}, more than {subject.Radius} m from {place}.");
    }

    private static string WhereIs(PhotoSubject subject) =>
        subject.Id != null && GameWorld.Data.masterRecordTable.GetRecords<NPCRecord>().FirstOrDefault(found => found.id.id == subject.Id) is { } record
            ? $"The game has them at {record.GetPosition()}, {(record.IsDead ? "dead" : record.WaitingToSpawn ? "waiting to be created" : "not waiting")}. "
            : "";

    private static (Vector3 Middle, Vector3 Extents) Size(CharacterBase? who, PhotoSubject subject)
    {
        if (who == null) return (At(subject.Point), Vector3.one * subject.Radius);
        if (subject.Head)
        {
            if (who.GetEyeBone() is not { } eyes || eyes == null)
                throw new ExportRefusal("noHead", $"'{subject.Character}' has no eyes to find the head by.");
            var scale = Scale(who);
            return (eyes.position + (Vector3.down * (0.12f * scale)), new Vector3(0.27f, 0.42f, 0.27f) * scale);
        }

        // The bounds of a skinned mesh are those of an older pose, so the corners of the pose itself count.
        var low = Vector3.positiveInfinity;
        var high = Vector3.negativeInfinity;
        var pose = new Mesh();
        var corners = new List<Vector3>();
        try
        {
            foreach (var renderer in who.avatar.GetComponentsInChildren<Renderer>())
            {
                if (!renderer.enabled || renderer is ParticleSystemRenderer) continue;
                corners.Clear();
                if (renderer is SkinnedMeshRenderer skinned)
                {
                    skinned.BakeMesh(pose, true);
                    pose.GetVertices(corners);
                }

                if (corners.Count == 0)
                {
                    low = Vector3.Min(low, renderer.bounds.min);
                    high = Vector3.Max(high, renderer.bounds.max);
                }

                foreach (var corner in corners)
                {
                    var at = renderer.transform.TransformPoint(corner);
                    low = Vector3.Min(low, at);
                    high = Vector3.Max(high, at);
                }
            }
        }
        finally
        {
            Object.Destroy(pose);
        }

        return low.x <= high.x
            ? ((low + high) / 2, (high - low) / 2)
            : throw new ExportRefusal(
                "subjectInvisible",
                $"'{subject.Character}' at {who.Transform.position} has nothing to draw. The avatar is "
                + $"{(who.avatar.gameObject.activeInHierarchy ? "active" : "inactive")} and has "
                + $"{who.avatar.GetComponentsInChildren<Renderer>(true).Length} renderers in all.");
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

    /// <summary>In a shot, stands for the clear weather of the place.</summary>
    private const string Clear = "clear";

    /// <summary>Sets a weather that a player can have where the camera is.</summary>
    private static void SetWeather(string name)
    {
        var possible = PossibleWeathers();
        var weather = name == Clear
            ? possible.OrderByDescending(found => found.weather.name.EndsWith("_clear", StringComparison.Ordinal))
                .ThenByDescending(found => found.weight).FirstOrDefault()?.weather
            : possible.FirstOrDefault(found => found.weather.name == name)?.weather;
        if (weather == null)
            throw new ExportRefusal(
                "impossibleWeather",
                $"A player never has the weather '{name}' there, but {string.Join(", ", possible.Select(found => found.weather.name))}.");
        StartWeather(weather);
    }

    /// <summary>The camera has the weather at once, as after a loading screen.</summary>
    private static void StartWeather(Weather weather)
    {
        var manager = WeatherManager.instance;
        manager.weatherBasedOnRegion = false;
        if (manager.GetCurrentWeather()?.weatherData != weather || manager.WeatherTransitionEnabled)
            manager.StartWeather(weather, 0, true);
    }

    /// <summary>
    /// `WeatherManager.RandomWeather`: the weathers of the region at the camera, which an area inside of it can replace.
    /// Some forests have a weather of their own and never a clear sky.
    /// </summary>
    private static IReadOnlyList<Region.WeatherContainer> PossibleWeathers()
    {
        var possible = WorldManager.instance.regionManager.currentRegion?.weathers.Get()?.ToList() ?? new List<Region.WeatherContainer>();
        if (WeatherVolume.GetVolume(CameraManager.CurrentCameraPosition) is { } area && area != null)
        {
            if (area.EnableOverrideWeathers) possible = area.OverrideWeathers.ToList();
            else area.ModifyWeatherList(possible);
        }

        return possible.Where(found => found.weather != null && found.weight > 0).ToList();
    }

    /// <summary>Waits until the haze and the light of the camera's place have replaced those of the last one.</summary>
    /// <remarks>The slowest area fades within two seconds, and a region within the time that `WorldManager` names.</remarks>
    private static IEnumerable<object?> Blended(CancellationToken cancellation)
    {
        const float areas = 2;
        return Settled(Math.Max(areas, 1 / WorldManager.instance.postProcessTransitionSpeed) + 0.5f, cancellation);
    }

    private static List<Weather> Weathers() =>
        BuiltLookupTable.GetAssetsOfType<Weather>().Where(weather => weather != null).ToList();

    private static void SetHour(float hour)
    {
        var time = WorldSingleton<TimeManager>.Instance;
        time.timeMultiplier = 0;
        time.SetTime((long)(hour * 3600));
        if (ArdenfallSkybox.instance != null) ArdenfallSkybox.instance.ForceUpdate();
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

    /// <summary>The same for everyone, whatever the person at this computer has set.</summary>
    private void SetQuality(bool best)
    {
        if (_bestQuality == best) return;
        _bestQuality = best;
        var defaults = DefaultGameSettingsAsset.Instance;
        var game = Object.Instantiate(defaults).defaultGameSettings;
        // Neither changes what the game draws.
        game.enableAutoSave = false;
        game.enableVsync = false;
        // What the game starts with is its highest level.
        var graphics = defaults.InstantiateGraphicsSettingsLevel(0);
        if (best)
        {
            game.gamma = 1;
            game.retroEffect = GameSettings.PixelizeEffect.None;
            graphics.shadowQuality = GraphicSettings.ShadowQuality.Ultra;
            graphics.ambientOcclusion = GraphicSettings.AmbientOcclusion.Ultra;
            graphics.shadowDistance = 160;
            graphics.foliageDistanceMultiplier = 2;
            graphics.terrainGrassDistanceMultiplier = 2;
            graphics.terrainGrassShadows = true;
            graphics.lodBias = 3;
            graphics.lightDistance = 4;
            graphics.cloudQuality = GraphicSettings.CloudQuality.High;
            graphics.FsrLevel = GraphicSettings.FSRLevel.Off;
            graphics.enableFoliageShadows = true;
        }

        ArdenfallSettings.UpdateSettings(game, graphics, 0);
        // In batch mode nothing else limits the frames, and the game sets this back to no limit.
        Application.targetFrameRate = FramesPerSecond;
        // Each frame that waits for the graphics card holds its own copy of what the frame needs.
        QualitySettings.maxQueuedFrames = 1;
    }

    private static Vector3 At(float[] point) =>
        point.Length == 3
            ? new Vector3(point[0], point[1], point[2])
            : throw new ExportRefusal("badPoint", "A point has three numbers.");

    private static float[] Of(Vector3 point) => new[] { point.x, point.y, point.z };

    private sealed class Result
    {
        public Moving? Moving { get; set; }

        public int Parts { get; set; }

        public float Share { get; set; }

        public View? Best { get; set; }

        /// <summary>The two small pictures of the last comparison.</summary>
        public byte[] Before { get; set; } = Array.Empty<byte>();

        public byte[] After { get; set; } = Array.Empty<byte>();
    }

    /// <summary>A camera and what it was set up for.</summary>
    private sealed class View
    {
        public Vector3 Eye { get; init; }

        public Vector3 Look { get; init; }

        public Vector3 Middle { get; init; }

        public Vector3 Extents { get; init; }

        public float? Angle { get; init; }

        public float? Height { get; init; }

        public float? Open { get; init; }

        public float Worth { get; init; }
    }
}

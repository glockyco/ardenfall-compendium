using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall;
using Ardenfall.Sky;
using ArdenfallCompendium.Export;
using UnityEngine;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Photos;

/// <summary>
/// What the screen shows a player at a place, to compare the pictures with. The player really stands there, the game goes
/// on, and the engine copies its own screen. Nothing here uses <see cref="PhotoCamera"/>.
/// </summary>
public sealed partial class PhotoSession
{
    /// <summary>Of game time, until eyes have got used even to the darkest picture.</summary>
    private const float SeenSeconds = 6;

    public async Task<PhotoSeen> See(PhotoStand stand, Action<string> report, CancellationToken cancellation)
    {
        PhotoSeen? seen = null;
        await FrameSlices.Run(_startCoroutine, Alone(Work())).ConfigureAwait(false);
        return seen!;

        IEnumerable<object?> Work()
        {
            var camera = _camera ?? throw new ExportRefusal("notEntered", "Call photos.enter first.");
            if (Application.isBatchMode)
                throw new ExportRefusal("noScreen", "The game has no screen in batch mode. Start it with a window.");
            var player = PlayerCharacter.instance;
            var displays = new List<Canvas>();
            Freeze(false);
            camera.LeaveToPlayer();
            try
            {
                SetQuality(best: false);
                Haze.Share = 1;
                SetHour(stand.Hour);
                var place = At(stand.Above);
                report("loading");
                foreach (var step in OnMap(stand.Map, place, cancellation)) yield return step;
                if (Vector3.Distance(place, player.Transform.position) > 5)
                {
                    _stand = place;
                    player.TeleportFar(place);
                    foreach (var step in UntilInPlay(EnterSeconds, cancellation)) yield return step;
                    if (!Physics.Raycast(place, Vector3.down, out var ground, 100, LayerUtility.GetStaticLayerMask(), QueryTriggerInteraction.Ignore))
                        throw new ExportRefusal("noGround", $"There is no ground below {place}.");
                    _stand = ground.point;
                }

                HidePlayer();
                Turn(player, stand);
                foreach (var step in Loaded(cancellation, report)) yield return step;
                // The areas around the player decide which weather they can have.
                SetWeather(stand.Weather);
                SetHour(stand.Hour);
                HideSigns();
                displays.AddRange(Object.FindObjectsOfType<Canvas>().Where(canvas => canvas.enabled && canvas.isRootCanvas));
                foreach (var display in displays) display.enabled = false;
                report("looking");
                foreach (var step in Settled(SeenSeconds, cancellation)) yield return step;

                File.Delete(stand.File);
                var eyes = CameraManager.CurrentCamera;
                ScreenCapture.CaptureScreenshot(stand.File);
                // The engine writes the file after the frame and says nothing about it.
                var clock = Stopwatch.StartNew();
                for (long size = 0, before = -1; size == 0 || size != before;)
                {
                    if (clock.Elapsed.TotalSeconds > 20) throw new ExportRefusal("noScreenshot", $"The engine wrote no picture to {stand.File}.");
                    yield return NextFrame;
                    yield return NextFrame;
                    before = size;
                    size = File.Exists(stand.File) ? new FileInfo(stand.File).Length : 0;
                }

                seen = new PhotoSeen
                {
                    Camera = eyes.name,
                    Position = Of(eyes.transform.position),
                    Look = Of(eyes.transform.position + (eyes.transform.forward * 10)),
                    Fov = eyes.fieldOfView,
                    Width = Screen.width,
                    Height = Screen.height,
                    Region = WorldManager.instance.regionManager.currentRegion?.name,
                    Weather = WeatherManager.instance.GetCurrentWeather().weatherData.name,
                    Weathers = PossibleWeathers().Select(found => found.weather.name).ToList(),
                };
            }
            finally
            {
                foreach (var display in displays.Where(display => display != null)) display.enabled = true;
            }
        }
    }

    /// <summary>The body turns to the side, and the head up and down.</summary>
    private static void Turn(PlayerCharacter player, PhotoStand stand)
    {
        var body = Quaternion.Euler(0, stand.Towards, 0);
        var head = Quaternion.Euler(-stand.Up, 0, 0);
        player.Transform.rotation = body;
        player.cameraController.FirstPersonCameraPivot.localRotation = head;
        // Otherwise the next look at the mouse would turn both back.
        player.inputManager.mouseLook.SetRotation(head, body);
    }
}

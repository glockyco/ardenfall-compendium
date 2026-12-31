using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using OccaSoftware.AutoExposure.Runtime;
using UnityEngine;
using UnityEngine.LowLevel;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Photos;

/// <summary>A copy of the player's own camera that stands where a shot wants it and draws into a texture.</summary>
/// <remarks>
/// The copy keeps the game's settings for the camera, such as how far it sees and how it smooths edges, and takes over
/// the changes to them. The player's camera itself stays in their head, because people look for the player there.
///
/// Batch mode draws no camera by itself, and `Camera.Render` from a coroutine comes too early: the game queues
/// its trees and grass in `LateUpdate`. So the camera draws right after that, from a step of its own in the
/// engine's loop. Screen interfaces belong to other cameras and never get here.
/// </remarks>
public sealed class PhotoCamera
{
    private const int SmallSide = 128;

    private readonly GameObject _rig;
    private readonly CameraSettings _settings;
    private readonly Volume _exposure;
    private readonly Volume _adapting;
    private readonly Camera _player;
    private int _left;

    public PhotoCamera(PlayerCameraController player)
    {
        _player = player.FirstPersonCamera;
        Name = _player.name;
        _rig = new GameObject("compendium_photo_camera");
        Object.DontDestroyOnLoad(_rig);
        Camera = Object.Instantiate(_player, _rig.transform);
        Camera.transform.localPosition = Vector3.zero;
        Camera.transform.localRotation = Quaternion.identity;
        _settings = Camera.GetComponent<CameraSettings>();

        _exposure = OwnVolume("exposure");
        _exposure.profile.Add<ColorAdjustments>();
        // On only during `Adapted`.
        _adapting = OwnVolume("adapting");
        // The game's eyes get used to a picture over some seconds, and here at once.
        _adapting.profile.Add<AutoExposureOverride>().adaptationMode.Override(AutoExposureAdaptationMode.Instant);
        DrawAfterLateUpdate();
    }

    public Camera Camera { get; }

    /// <summary>The name of the camera that this one copies.</summary>
    public string Name { get; }

    /// <summary>The game loads the world, and mixes haze and light, for the place of its current camera.</summary>
    public void Use()
    {
        if (CameraManager.CurrentCamera != Camera) CameraManager.SetCurrentCamera(Camera);
        foreach (var listener in _rig.GetComponentsInChildren<AudioListener>()) listener.enabled = false;
    }

    public void LeaveToPlayer()
    {
        if (CameraManager.CurrentCamera != _player) CameraManager.SetCurrentCamera(_player);
    }

    public void Aim(Vector3 position, Vector3 look, float fov)
    {
        _rig.transform.SetPositionAndRotation(position, Quaternion.LookRotation(look - position));
        // The camera sets its angle in each frame, so the game has to know it.
        _settings.EnableOverrideFOV(fov);
        Camera.fieldOfView = fov;
    }

    /// <summary>Looks straight down at a point, with north on top.</summary>
    /// <remarks>The camera is for the map alone afterwards.</remarks>
    /// <param name="reach">How far above and below the point the picture goes.</param>
    public void AimDown(Vector3 point, float fov, float distance, float reach)
    {
        _rig.transform.SetPositionAndRotation(
            point + (Vector3.up * distance), Quaternion.LookRotation(Vector3.down, Vector3.forward));
        _settings.EnableOverrideFOV(fov);
        Camera.fieldOfView = fov;
        // Never above the far one, whatever the camera did before.
        Camera.farClipPlane = distance + reach;
        Camera.nearClipPlane = distance - reach;
        Camera.layerCullDistances = new float[32];
    }

    public void Expose(float stops)
    {
        _exposure.enabled = stops != 0;
        _exposure.profile.TryGet<ColorAdjustments>(out var colours);
        colours.active = true;
        colours.postExposure.Override(stops);
    }

    /// <summary>
    /// Runs the steps as for a player whose eyes have got used to the picture. The game measures how bright a picture is
    /// and follows within a few seconds of its time, but its time stands still while a picture is taken. So the light
    /// would stay the one of an earlier picture.
    /// </summary>
    public IEnumerable<object?> Adapted(IEnumerable<object?> steps)
    {
        _adapting.enabled = true;
        try
        {
            foreach (var step in steps) yield return step;
        }
        finally
        {
            _adapting.enabled = false;
        }
    }

    public RenderTexture Open(int width, int height)
    {
        var target = new RenderTexture(width, height, 32, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        Camera.targetTexture = target;
        Camera.aspect = (float)width / height;
        return target;
    }

    public void Close(RenderTexture target)
    {
        Shift(0, 0);
        Camera.targetTexture = null;
        target.Release();
        Object.Destroy(target);
    }

    /// <summary>Draws the next frames into the open texture.</summary>
    public IEnumerable<object?> Draw(int frames, object nextFrame)
    {
        _left = frames;
        while (_left > 0) yield return nextFrame;
    }

    /// <summary>Moves the picture by parts of a pixel, for the mean of several.</summary>
    public void Shift(float x, float y)
    {
        Camera.ResetProjectionMatrix();
        if (x == 0 && y == 0) return;
        var projection = Camera.projectionMatrix;
        projection.m02 += 2 * x / Camera.targetTexture.width;
        projection.m12 += 2 * y / Camera.targetTexture.height;
        Camera.projectionMatrix = projection;
    }

    /// <summary>A small copy, to see whether anything still changes. Each of its pixels is the mean of its part.</summary>
    public static byte[] Small(RenderTexture target, out int width)
    {
        var small = Half(target);
        while (Math.Max(small.width, small.height) > SmallSide)
        {
            var smaller = Half(small);
            RenderTexture.ReleaseTemporary(small);
            small = smaller;
        }

        width = small.width;
        var pixels = new Texture2D(small.width, small.height, TextureFormat.RGB24, false);
        try
        {
            Read(small, pixels);
            return pixels.GetRawTextureData();
        }
        finally
        {
            RenderTexture.ReleaseTemporary(small);
            Object.Destroy(pixels);
        }
    }

    /// <summary>Copies what the target shows.</summary>
    public static void Read(RenderTexture target, Texture2D pixels)
    {
        var active = RenderTexture.active;
        try
        {
            RenderTexture.active = target;
            pixels.ReadPixels(new Rect(0, 0, target.width, target.height), 0, 0, false);
        }
        finally
        {
            RenderTexture.active = active;
        }
    }

    /// <summary>Copies a part of the target, halved so many times, to a place in a larger picture.</summary>
    public static void Copy(RenderTexture target, int halvings, RectInt from, Texture2D pixels, int left, int bottom)
    {
        var small = target;
        for (var halving = 0; halving < halvings; halving++)
        {
            var smaller = Half(small);
            if (small != target) RenderTexture.ReleaseTemporary(small);
            small = smaller;
        }

        var active = RenderTexture.active;
        try
        {
            RenderTexture.active = small;
            pixels.ReadPixels(new Rect(from.x, from.y, from.width, from.height), left, bottom, false);
        }
        finally
        {
            RenderTexture.active = active;
            if (small != target) RenderTexture.ReleaseTemporary(small);
        }
    }

    /// <summary>A volume for the whole world that wins over those of the game, and that is off.</summary>
    private static Volume OwnVolume(string name)
    {
        var volume = new GameObject($"compendium_photo_{name}") { layer = LayerUtility.postProcessLayer }.AddComponent<Volume>();
        Object.DontDestroyOnLoad(volume.gameObject);
        volume.isGlobal = true;
        volume.priority = 1000;
        volume.profile = ScriptableObject.CreateInstance<VolumeProfile>();
        volume.enabled = false;
        return volume;
    }

    private static RenderTexture Half(RenderTexture target)
    {
        var half = RenderTexture.GetTemporary(target.width / 2, target.height / 2, 0, target.format, RenderTextureReadWrite.sRGB);
        Graphics.Blit(target, half);
        return half;
    }

    private void DrawAfterLateUpdate()
    {
        var loop = PlayerLoop.GetCurrentPlayerLoop();
        var index = Array.FindIndex(loop.subSystemList, step => step.type == typeof(UnityEngine.PlayerLoop.PostLateUpdate));
        if (index < 0) throw new InvalidOperationException("The engine's loop has no step after LateUpdate.");
        loop.subSystemList[index].subSystemList = loop.subSystemList[index].subSystemList
            .Prepend(new PlayerLoopSystem { type = typeof(PhotoCamera), updateDelegate = DrawOne }).ToArray();
        PlayerLoop.SetPlayerLoop(loop);
    }

    private void DrawOne()
    {
        if (_left <= 0) return;
        _left--;
        Camera.Render();
    }
}

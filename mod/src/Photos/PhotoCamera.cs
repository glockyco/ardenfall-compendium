using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Export;
using UnityEngine;
using UnityEngine.LowLevel;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Photos;

/// <summary>The game's own free camera, which draws into a texture instead of a screen.</summary>
/// <remarks>
/// Batch mode draws no camera by itself, and `Camera.Render` from a coroutine comes too early: the game queues
/// its trees and grass in `LateUpdate`. So the camera draws right after that, from a step of its own in the
/// engine's loop. Screen interfaces and the first-person hands belong to other cameras and never get here.
/// </remarks>
public sealed class PhotoCamera
{
    private const int SmallSide = 128;

    private readonly GameObject _rig;
    private readonly Volume _exposure;
    private readonly float _far;
    private readonly float[] _layerDistances;
    private int _left;

    public PhotoCamera()
    {
        _rig = Object.Instantiate(ArdenfallGame.instance.freeCameraPrefab);
        _rig.name = "compendium_photo_camera";
        Object.DontDestroyOnLoad(_rig);
        Off(_rig.GetComponentInChildren<Ardenfall.FreeCamera>());
        Off(_rig.GetComponentInChildren<DOFFocus>());
        Off(_rig.GetComponentInChildren<CameraSettings>());
        foreach (var kicker in _rig.GetComponentsInChildren<CameraRotateKicker>()) kicker.enabled = false;
        foreach (var listener in _rig.GetComponentsInChildren<AudioListener>()) listener.enabled = false;

        Camera = _rig.GetComponentInChildren<Camera>();
        Camera.transform.localPosition = Vector3.zero;
        Camera.transform.localRotation = Quaternion.identity;
        var more = Camera.GetComponent<UniversalAdditionalCameraData>();
        more.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
        more.antialiasingQuality = AntialiasingQuality.High;
        CameraManager.SetCurrentCamera(Camera);
        _far = Camera.farClipPlane;
        _layerDistances = Camera.layerCullDistances;

        _exposure = new GameObject("compendium_photo_exposure") { layer = LayerUtility.postProcessLayer }
            .AddComponent<Volume>();
        Object.DontDestroyOnLoad(_exposure.gameObject);
        _exposure.isGlobal = true;
        _exposure.priority = 1000;
        _exposure.profile = ScriptableObject.CreateInstance<VolumeProfile>();
        _exposure.profile.Add<ColorAdjustments>();
        _exposure.enabled = false;
        DrawAfterLateUpdate();
    }

    public Camera Camera { get; }

    public void Aim(Vector3 position, Vector3 look, float fov)
    {
        _rig.transform.SetPositionAndRotation(position, Quaternion.LookRotation(look - position));
        Camera.fieldOfView = fov;
        Camera.nearClipPlane = 0.05f;
        Camera.farClipPlane = _far;
        Camera.layerCullDistances = _layerDistances;
    }

    /// <summary>Looks straight down at a point, with north on top.</summary>
    /// <param name="reach">How far above and below the point the picture goes.</param>
    public void AimDown(Vector3 point, float fov, float distance, float reach)
    {
        _rig.transform.SetPositionAndRotation(
            point + (Vector3.up * distance), Quaternion.LookRotation(Vector3.down, Vector3.forward));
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

    private static void Off(Behaviour? part)
    {
        if (part != null) part.enabled = false;
    }
}

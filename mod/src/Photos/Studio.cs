using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using Ardenfall;
using Ardenfall.Avatar;
using Ardenfall.Item;
using Ardenfall.RecordSystem;
using Ardenfall.UI;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Reading;
using HarmonyLib;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;
using Random = UnityEngine.Random;

namespace ArdenfallCompendium.Photos;

/// <summary>Draws models alone, in the main menu and without a world.</summary>
/// <remarks>
/// It builds only the avatar, as the game's own character screen does, so nobody thinks, moves or needs a place in
/// the world. One model stands on the stage at a time. The picture is drawn on black and on white, and the
/// controller gets its transparency from the difference, because the game's shaders don't write a usable one.
/// </remarks>
public sealed class Studio
{
    /// <summary>A layer without a name.</summary>
    private const int Layer = 30;

    /// <summary>A narrow view keeps the proportions close to those of a drawing.</summary>
    private const float Fov = 22;

    private const float PoseSeconds = 0.5f;

    private static readonly Vector3 Stage = new(0, -5000, 0);

    // `LateUpdate` calls both, and asks a manager of the loaded world before.
    private static readonly MethodInfo RefreshClothing = Hidden("RefreshClothing");
    private static readonly MethodInfo RefreshMeshes = Hidden("RefreshSkinnedMeshes");

    private static readonly MethodInfo AttachRest =
        AccessTools.Method(typeof(AvatarComponent), "UpdateAttachements")
        ?? throw new MissingMethodException(nameof(AvatarComponent), "UpdateAttachements");

    private readonly Action<IEnumerator> _startCoroutine;
    private bool _busy;

    public Studio(Action<IEnumerator> startCoroutine) => _startCoroutine = startCoroutine;

    public async Task<ModelRendered> Render(ModelRequest request, CancellationToken cancellation)
    {
        ModelRendered? rendered = null;
        await FrameSlices.Run(_startCoroutine, Work()).ConfigureAwait(false);
        return rendered!;

        IEnumerable<object?> Work()
        {
            if (!ReferenceEquals(ArdenfallGame.instance, null))
                throw new ExportRefusal("worldLoaded", "The studio needs the main menu. Restart the game.");
            if (_busy) throw new ExportRefusal("photosBusy", "Another model is still being drawn.");
            _busy = true;
            var clock = Stopwatch.StartNew();
            var root = new GameObject("compendium_studio");
            Object.DontDestroyOnLoad(root);
            root.transform.position = Stage;
            // A fresh preset has all movements off. The game shares its own ones.
            var still = ScriptableObject.CreateInstance<EyeMovementPreset>();
            try
            {
                var item = request.Kind == "item" ? Item(request) : null;
                var model = item == null ? Someone(request, root.transform, still)
                    : Prefab(item) is { } prefab ? Thing(item, prefab, root.transform)
                    : Worn(item, request, root.transform, still);
                // The rig comes with meshes of its own that go at the end of the frame.
                for (var frame = 0; frame < 2; frame++) yield return FrameSlices.NextFrame;
                cancellation.ThrowIfCancellationRequested();
                var clip = model.Avatar == null ? null : Pose(model.Avatar);
                yield return FrameSlices.NextFrame;

                var renderers = Shown(root);
                if (model.HeldInHand && CornersOf(renderers) is { Count: > 0 } lying && ModelStance.HasToBeStoodUp(SizeOf(lying), true))
                {
                    root.transform.localRotation = Quaternion.Euler(-90, 0, 0);
                    yield return FrameSlices.NextFrame;
                }

                foreach (var part in root.GetComponentsInChildren<Transform>(true)) part.gameObject.layer = Layer;
                var (view, eyes) = Draw(request, model, renderers);
                rendered = new ModelRendered
                {
                    Model = string.Join(" ", renderers.Select(NameOf).OrderBy(name => name, StringComparer.Ordinal)),
                    Asset = model.Asset,
                    View = view,
                    Clip = clip,
                    Worn = item == null ? model.Clothes : Array.Empty<string>(),
                    Eyes = item == null ? eyes : null,
                    Milliseconds = clock.ElapsedMilliseconds,
                };
            }
            finally
            {
                Object.Destroy(root);
                Object.Destroy(still);
                _busy = false;
            }
        }
    }

    private static Model Someone(ModelRequest request, Transform root, EyeMovementPreset still)
    {
        var (data, instance) = Subject(request);
        var owner = new Wearer(data, instance);
        owner.PutOnOwnClothes(request.Level, instance);
        var avatar = Build(data, owner, root, still);
        // Smoke above a head runs out of the picture.
        if (request.Bust)
            foreach (var particles in avatar.GetComponentsInChildren<ParticleSystemRenderer>(true)) particles.enabled = false;
        return new Model(data.name, request.Bust ? "bust" : null, avatar)
        {
            Clothes = owner.EquippedSlots.GetAllItems().Select(item => item.itemData.name).ToArray(),
        };
    }

    private static ItemData Item(ModelRequest request)
    {
        foreach (var (id, asset) in GameAssets.All<ItemData>())
            if (id.Id == request.Id) return asset;
        throw new ExportRefusal("unknownSubject", $"There is no item '{request.Id}' in this build.");
    }

    /// <summary>What lies in the world, and otherwise what the inventory shows.</summary>
    private static GameObject? Prefab(ItemData item)
    {
        var found = item.GetPickupPrefab();
        if (found == null) found = item.GetInventoryPrefab();
        if (found == null && item is EquipItemData equipment) found = equipment.additionalBodyObject.Get();
        return found == null ? null : found;
    }

    private static Model Thing(ItemData item, GameObject prefab, Transform root)
    {
        var thing = Object.Instantiate(prefab, root);
        thing.transform.localPosition = Vector3.zero;
        foreach (var body in thing.GetComponentsInChildren<Rigidbody>(true)) body.isKinematic = true;
        // The largest of the models for several distances.
        foreach (var levels in thing.GetComponentsInChildren<LODGroup>())
        {
            var near = new HashSet<Renderer>(levels.GetLODs()[0].renderers);
            foreach (var renderer in levels.GetLODs().SelectMany(level => level.renderers))
                if (renderer != null && !near.Contains(renderer)) renderer.enabled = false;
            levels.enabled = false;
        }

        foreach (var particles in thing.GetComponentsInChildren<ParticleSystemRenderer>()) particles.enabled = false;
        return new Model(item.name, null, null) { HeldInHand = item is HandItemData };
    }

    /// <summary>Clothes and armor have no model of their own in the world, so an invisible person wears them.</summary>
    private static Model Worn(ItemData item, ModelRequest request, Transform root, EyeMovementPreset still)
    {
        if (item is not ArmorItemData armor || armor.clothingAsset.Get() is not { } clothes || clothes == null)
            throw new ExportRefusal("noModel", $"The item '{request.Id}' has no model.");

        // The first ready-made character of the character creation who has the shape for it.
        var body = CreationScreen.Layer().bodyTab.RacePresets.Select(preset => preset.characterData)
            .FirstOrDefault(data => data != null && data.IsValid() && clothes.GetClothingAssetType(data.Race.bodySkin.Get().bodyType) != null);
        if (body == null) throw new ExportRefusal("noModel", $"Nobody has the shape to wear the item '{request.Id}'.");

        var owner = new Wearer(body, null);
        if (ItemData.CreateItemInstance(item) is not EquipItem piece || !owner.PutOn(piece))
            throw new ExportRefusal("noModel", $"Nobody can put on the item '{request.Id}'.");
        var avatar = Build(body, owner, root, still);
        avatar.visibleBodySlots.Clear();
        foreach (var slot in avatar.visibleClothingSlots.Where(slot => slot.Value.clothingAsset != clothes).ToList())
            avatar.visibleClothingSlots.Remove(slot.Key);
        avatar.DestroySkinnedMeshes();
        AttachRest.Invoke(avatar, new object[] { avatar.GenerateSkinnedMeshes() });
        return new Model(item.name, "worn", avatar);
    }

    private static List<Renderer> Shown(GameObject root) =>
        root.GetComponentsInChildren<Renderer>().Where(renderer => renderer.enabled).ToList();

    private static (CharacterData Data, CharacterInstanceData? Instance) Subject(ModelRequest request)
    {
        if (request.Kind == "character")
        {
            foreach (var (id, asset) in GameAssets.All<CharacterData>())
                if (id.Id == request.Id) return (Valid(asset, request), new CharacterInstanceData());
        }
        else if (request.Kind == "person" && GameWorld.Data.masterRecordTable.GetStoredRecord(request.Id) is NPCRecord { StoredCharacterData: { } data } person)
        {
            return (Valid(data, request), person.CharacterInstanceData);
        }
        else if (request.Kind == "race" && CreatedLook.Parse(request.Id) is { } look)
        {
            foreach (var preset in CreationScreen.Layer().bodyTab.RacePresets)
                if (preset != null && AssetIdentity.Of(preset)?.Id == look.Preset) return Created(preset, look);
        }

        throw new ExportRefusal("unknownSubject", $"There is no {request.Kind} '{request.Id}' in this build.");
    }

    /// <summary>`CharacterCreator` without its screen. The game's own dice pick the face and the colours.</summary>
    private static (CharacterData Data, CharacterInstanceData Instance) Created(RacePreset preset, CreatedLook look)
    {
        // The looks go into a copy, because the preset is the game's own.
        var data = (CharacterData)ParameterizedObject.CreateChildInstance(preset.characterData);
        var instance = new CharacterInstanceData();
        var state = new CharacterCreationState
        {
            racePreset = preset,
            gender = look.Female ? CharacterGender.Female : CharacterGender.Male,
            age = CharacterAge.Adult,
        };
        var dice = Random.state;
        try
        {
            Random.InitState(look.Number);
            state.GenerateRandomFaceValues();
            state.GenerateLimitedRandomColors();
            state.GenerateRandomFacePreset();
        }
        finally
        {
            Random.state = dice;
        }

        state.OnStateUpdate();
        state.ApplyToCharacter(new CharacterLooksInstance(data, instance), data);
        return (data, instance);
    }

    private static CharacterData Valid(CharacterData data, ModelRequest request) =>
        data.IsValid() ? data : throw new ExportRefusal("noModel", $"The {request.Kind} '{request.Id}' has no race and so no body.");

    private static CharacterAvatar Build(CharacterData data, Wearer owner, Transform root, EyeMovementPreset still)
    {
        var race = data.Race;
        // Under an inactive parent nothing wakes up, so the character around the avatar never starts.
        var holder = new GameObject("compendium_studio_holder");
        holder.SetActive(false);
        try
        {
            var body = Object.Instantiate(race.characterPrefab.Get(), holder.transform);
            var avatar = body.GetComponentInChildren<CharacterAvatar>(true);
            if (avatar == null || avatar.gameObject == body)
                throw new ExportRefusal("noModel", $"The body of '{race.name}' has no avatar of its own.");
            avatar.unscaledTime = true;
            avatar.cullAnimator = false;
            avatar.customRenderLayer = true;
            avatar.renderLayer = Layer;
            avatar.bodySkin = race.bodySkin.Get();
            avatar.SetSimpleAnimatorController(race.animator.Get());
            avatar.SetAvatarOwner(owner);
            avatar.SetForm(race.avatarForm.Get());
            avatar.transform.SetParent(root, false);
            avatar.transform.localPosition = Vector3.zero;
            avatar.transform.localRotation = Quaternion.identity;
            avatar.gameObject.SetActive(true);
            avatar.Initiate();
            Gaze.HoldStill(avatar, still);
            RefreshClothing.Invoke(avatar, null);
            RefreshMeshes.Invoke(avatar, null);
            avatar.enabled = false;
            return avatar;
        }
        finally
        {
            Object.DestroyImmediate(holder);
        }
    }

    /// <summary>Holds a moment of what the character does when it does nothing.</summary>
    private static string? Pose(CharacterAvatar avatar)
    {
        var animator = avatar.animator;
        if (animator == null || animator.runtimeAnimatorController == null) return null;
        animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
        animator.Play(0, 0, 0);
        animator.Update(0);
        animator.Update(PoseSeconds);
        var clips = animator.GetCurrentAnimatorClipInfo(0);
        animator.speed = 0;
        return clips.OrderByDescending(clip => clip.weight).Select(clip => clip.clip.name).FirstOrDefault();
    }

    /// <summary>Gives the name of the view that shows the model, and where its eyes look.</summary>
    private static (string View, ModelEyes? Eyes) Draw(ModelRequest request, Model model, IReadOnlyList<Renderer> renderers)
    {
        var points = CornersOf(renderers);
        if (points.Count == 0) throw new ExportRefusal("noModel", $"The {request.Kind} '{request.Id}' draws nothing.");
        if (request.Bust) points = BustOf(model.Avatar!, points, request);
        var (name, sideways) = model.View is { } fixedView ? (fixedView, false)
            : model.Avatar != null ? (ModelStance.OfBody(SizeOf(points)), false)
            : ModelStance.Of(SizeOf(points), model.HeldInHand);
        var view = request.Views.Named(name);

        var turn = Quaternion.Euler(view.Above, view.Angle + (sideways ? 270 : 180), 0);
        var back = Quaternion.Inverse(turn);
        var place = PhotoView.Fit(points.Select(point => back * (point - Stage)), Fov);

        var lights = Object.FindObjectsOfType<Light>().Where(light => light.enabled).ToList();
        var (fog, mode, ambient, sun) = (RenderSettings.fog, RenderSettings.ambientMode, RenderSettings.ambientLight, RenderSettings.sun);
        var rig = new GameObject("compendium_studio_camera");
        var target = new RenderTexture(request.Size, request.Size, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) { antiAliasing = 4 };
        var flat = RenderTexture.GetTemporary(request.Size, request.Size, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        var pixels = new Texture2D(request.Size, request.Size, TextureFormat.RGB24, false);
        ModelEyes? eyes;
        try
        {
            foreach (var light in lights) light.enabled = false;
            RenderSettings.fog = false;
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = Color.white * request.Light.Ambient;
            rig.transform.SetPositionAndRotation(Stage + (turn * place), turn);
            eyes = model.Avatar == null ? null : Gaze.LookAt(model.Avatar, rig.transform, request.Gaze);
            RenderSettings.sun = Lamp(rig, Quaternion.Euler(35, 35, 0), request.Light.Key);
            Lamp(rig, Quaternion.Euler(10, -50, 0), request.Light.Fill);
            foreach (var side in new[] { 140, -140 }) Lamp(rig, Quaternion.Euler(25, side, 0), request.Light.Rim);

            var camera = rig.AddComponent<Camera>();
            camera.enabled = false;
            camera.fieldOfView = Fov;
            camera.aspect = 1;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.cullingMask = 1 << Layer;
            camera.targetTexture = target;
            var depths = points.Select(point => (back * (point - Stage)).z - place.z).ToList();
            camera.nearClipPlane = Mathf.Max(0.01f, depths.Min() * 0.5f);
            // A bust leaves out points that are still drawn.
            camera.farClipPlane = (depths.Max() * 1.5f) + 10;
            foreach (var (part, ground) in new[] { ("black", Color.black), ("white", Color.white) })
            {
                camera.backgroundColor = ground;
                camera.Render();
                Graphics.Blit(target, flat);
                PhotoCamera.Read(flat, pixels);
                AtomicFile.WriteAllBytes($"{request.File}-{part}.png", ImageConversion.EncodeToPNG(pixels));
            }
        }
        finally
        {
            foreach (var light in lights.Where(light => light != null)) light.enabled = true;
            (RenderSettings.fog, RenderSettings.ambientMode, RenderSettings.ambientLight, RenderSettings.sun) = (fog, mode, ambient, sun);
            Object.DestroyImmediate(rig);
            target.Release();
            Object.Destroy(target);
            RenderTexture.ReleaseTemporary(flat);
            Object.Destroy(pixels);
        }

        return (name, eyes);
    }

    private static Vector3 SizeOf(IReadOnlyList<Vector3> points)
    {
        var bounds = new Bounds(points[0], Vector3.zero);
        foreach (var point in points) bounds.Encapsulate(point);
        return bounds.size;
    }

    private static Light Lamp(GameObject rig, Quaternion turn, float strength)
    {
        var lamp = new GameObject("lamp") { layer = Layer }.AddComponent<Light>();
        lamp.transform.SetParent(rig.transform, false);
        lamp.transform.localRotation = turn;
        lamp.type = LightType.Directional;
        lamp.intensity = strength;
        lamp.shadows = LightShadows.None;
        return lamp;
    }

    /// <summary>The corners of the pose itself, because the bounds of a skinned mesh are those of an older one.</summary>
    private static List<Vector3> CornersOf(IEnumerable<Renderer> renderers)
    {
        var points = new List<Vector3>();
        var pose = new Mesh();
        var corners = new List<Vector3>();
        try
        {
            foreach (var renderer in renderers)
            {
                if (renderer is ParticleSystemRenderer) continue;
                corners.Clear();
                if (renderer is SkinnedMeshRenderer skinned)
                {
                    skinned.BakeMesh(pose, true);
                    pose.GetVertices(corners);
                    points.AddRange(corners.Select(renderer.transform.TransformPoint));
                }
                else
                {
                    var (low, high) = (renderer.bounds.min, renderer.bounds.max);
                    for (var corner = 0; corner < 8; corner++)
                        points.Add(new Vector3(
                            (corner & 1) == 0 ? low.x : high.x, (corner & 2) == 0 ? low.y : high.y, (corner & 4) == 0 ? low.z : high.z));
                }
            }
        }
        finally
        {
            Object.Destroy(pose);
        }

        return points;
    }

    /// <summary>The points from the chest up, which the picture then fills. What hangs below runs out of it.</summary>
    private static List<Vector3> BustOf(CharacterAvatar avatar, List<Vector3> points, ModelRequest request)
    {
        var rig = avatar.characterRig;
        var eyes = rig == null ? null : rig.eyeTransform;
        if (eyes == null) throw new ExportRefusal("noHead", $"The {request.Kind} '{request.Id}' has no eyes to find the head by.");
        var race = avatar.AvatarOwner.CharacterData.Race;
        var chest = eyes.position.y - (0.5f * race.eyeHeight.Get() * race.avatarScale.Get().y / 1.6f);
        return points.Where(point => point.y >= chest).ToList();
    }

    private static string NameOf(Renderer renderer)
    {
        var mesh = renderer switch
        {
            SkinnedMeshRenderer skinned => skinned.sharedMesh,
            _ => renderer.TryGetComponent<MeshFilter>(out var filter) ? filter.sharedMesh : null,
        };
        return $"{(mesh == null ? renderer.name : mesh.name)}/{string.Join("+", renderer.sharedMaterials.Where(material => material != null).Select(material => material.name))}";
    }

    private static MethodInfo Hidden(string name) =>
        AccessTools.Method(typeof(CharacterAvatar), name) ?? throw new MissingMethodException(nameof(CharacterAvatar), name);

    /// <summary>What stands on the stage. Without a view, its size decides.</summary>
    private sealed record Model(string Asset, string? View, CharacterAvatar? Avatar)
    {
        public string[] Clothes { get; init; } = Array.Empty<string>();

        public bool HeldInHand { get; init; }
    }

    /// <summary>Someone with the face and the clothes that the game gives them, and without a body in the world.</summary>
    private sealed class Wearer : ICharacterAvatarOwner
    {
        public Wearer(CharacterData data, CharacterInstanceData? instance)
        {
            CharacterData = data;
            CharacterLooks = new CharacterLooksInstance(data, instance);
            EquippedSlots = new CharacterEquippedSlots();
            EquippedSlots.BuildSlots();
        }

        /// <summary>`CharacterBase.AutoEquipInventory`. Only what lies on the body shows, so the weapon doesn't matter.</summary>
        public void PutOnOwnClothes(int level, CharacterInstanceData? instance)
        {
            var items = CharacterData.GenerateItemList(level, instance).list
                .Where(counted => counted?.item != null && counted.count > 0)
                .Select(counted => ItemData.CreateItemInstance(counted.item)).OfType<ArmorItem>()
                .OrderByDescending(item => item.GetEquipValue());
            foreach (var item in items) PutOn(item);
        }

        public bool PutOn(EquipItem item)
        {
            if (item.GetEmptySlotList(force: false, EquippedSlots) is not { } slots) return false;
            EquippedSlots.SetItem(slots, item);
            return true;
        }

        public BlackboardWrapper Blackboard { get; } = new();

        public CharacterData CharacterData { get; }

        public CharacterLooksInstance CharacterLooks { get; }

        public CharacterEquippedSlots EquippedSlots { get; }
    }
}

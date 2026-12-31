using Ardenfall.Avatar;
using ArdenfallCompendium.Reading;
using UnityEngine;

namespace ArdenfallCompendium.Photos;

/// <summary>Lets someone on the stage look at the camera with open eyes.</summary>
/// <remarks>
/// `EyeMovement` begins with the forward axes of the eye bones, which point to the two sides, and comes closer to its
/// focus with each frame. In the world nobody sees that. A picture after a few short frames shows eyes that look apart.
/// </remarks>
internal static class Gaze
{
    /// <summary>Takes away the small random movements, so that two pictures are the same. Call it before the first frame.</summary>
    public static void HoldStill(CharacterAvatar avatar, EyeMovementPreset still)
    {
        if (EyesOf(avatar) is not { } eyes) return;
        eyes.defaultEyeMovement = still;
        eyes.targetEyeMovement = still;
        // They reach their focus with the first frame. They turn by at most this many degrees in a second.
        eyes.saccadeSpeed = float.MaxValue;
    }

    /// <summary>The game's own steps in their order, with the eyes at their focus afterwards.</summary>
    /// <returns>Null for a body without such eyes, such as most creatures.</returns>
    public static ModelEyes? LookAt(CharacterAvatar avatar, Transform camera, ModelGaze gaze)
    {
        if (avatar.characterRig is { } rig && rig.avatarBlinking != null) rig.avatarBlinking.SetEyesOpen(true, true);
        if (EyesOf(avatar) is not { } eyes) return null;

        // The corners of the pose are already read in this frame, and the bones move once more.
        foreach (var skin in avatar.GetComponentsInChildren<SkinnedMeshRenderer>()) skin.forceMatrixRecalculationPerRender = true;
        foreach (var position in avatar.GetComponentsInChildren<AvatarEyePosition>()) position.AnimationUpdate();
        var (left, right) = (eyes.leftEye, eyes.rightEye);
        var distance = Vector3.Distance(camera.position, (left.position + right.position) / 2);
        var focus = camera.position
            + (camera.right * (distance * Mathf.Tan(gaze.Right * Mathf.Deg2Rad)))
            + (camera.up * (distance * Mathf.Tan(gaze.Up * Mathf.Deg2Rad)));
        eyes.SetFocusPoint(focus);
        eyes.AnimationUpdate();

        // Read from the bones and not from what `EyeMovement` wanted.
        var (leftLook, rightLook) = (LookOf(left, eyes.focusOffsetLeft), LookOf(right, eyes.focusOffsetRight));
        return new ModelEyes
        {
            Off = Mathf.Max(Vector3.Angle(leftLook, focus - left.position), Vector3.Angle(rightLook, focus - right.position)),
            Apart = Vector3.Angle(leftLook, rightLook),
        };
    }

    private static EyeMovement? EyesOf(CharacterAvatar avatar) =>
        avatar.characterRig != null && avatar.characterRig.eyeMovement != null ? avatar.characterRig.eyeMovement : null;

    /// <summary>`EyeMovement` turns the bone by the offset after it has pointed it at the focus.</summary>
    private static Vector3 LookOf(Transform eye, Vector3 offset) =>
        eye.rotation * Quaternion.Inverse(Quaternion.Euler(offset)) * Vector3.forward;
}

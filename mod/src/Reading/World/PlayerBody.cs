using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using Ardenfall.FoliageV2;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>The capsule of the player and how a new character moves it, in metres and seconds.</summary>
/// <param name="StepOffset">What the controller climbs without a jump.</param>
/// <param name="SlopeLimit">In degrees. Anyone slides down a steeper slope.</param>
/// <param name="Layers">The layers that stop the player, as a mask.</param>
/// <param name="SwimHeights">The heights above the feet at which water makes the player swim. Lower water doesn't.</param>
/// <param name="RunSpeed">The speed without a key for another one.</param>
public sealed record PlayerBody(
    float Radius,
    float Height,
    float StepOffset,
    float SlopeLimit,
    int Layers,
    float RunSpeed,
    float SprintSpeed,
    float JumpSpeed,
    float Gravity,
    IReadOnlyList<float> SwimHeights)
{
    // The character that the jumps were measured with in the released Demo. Any other new one is hardly slower.
    private const int Agility = 4;
    private const int Athletics = 7;

    /// <summary>How high the feet rise in a jump. In the released Demo it was measured as 1.63.</summary>
    public float JumpHeight => JumpSpeed * JumpSpeed / (2 * Gravity);

    /// <summary>The highest ledge that a jump gets onto, where the controller climbs the last bit.</summary>
    public float HighestLedge => JumpHeight + StepOffset;

    public static PlayerBody Of(GameObject prefab)
    {
        var controller = prefab.GetComponent<CharacterController>();
        var player = prefab.GetComponent<PlayerCharacter>();
        // `CharControllerNavigator.Init` overrides the numbers of the controller.
        var navigator = Members.Field<CharControllerNavigator>(player, "navigatorAsset");
        var layers = 0;
        for (var layer = 0; layer < 32; layer++)
        {
            if (!Physics.GetIgnoreLayerCollision(LayerUtility.PlayerLayer, layer)) layers |= 1 << layer;
        }

        var slowest = CreationScreen.Layer().bodyTab.RacePresets
            .Min(preset => preset.characterData.StartingAttributes.speedMultiploer);
        var speed = StatCalculations.CalculateBaseSpeed(Agility, Athletics, slowest);
        return new PlayerBody(
            controller.radius,
            controller.height,
            navigator.controllerStepOffset,
            Math.Min(navigator.controllerSlopeLimit, navigator.minSlideAngle),
            layers,
            speed * RPGBalance.Instance.runSpeedMultiplier,
            speed * RPGBalance.Instance.sprintSpeedMultiplier,
            StatCalculations.CalculateBaseJumpSpeed(Agility, Athletics),
            // `LoadScreenUI` sets this gravity when the world is loaded. In the menu, `Physics.gravity` is another one.
            -ArdenfallGame.gravity.y * Members.Field<PlayerController>(player, "walkControllerFP").gravityMultiplier,
            SwimHeightsOf(prefab));
    }

    /// <summary>`WaterInteractor.FixedUpdate` asks the water for these points and for nothing else.</summary>
    private static IReadOnlyList<float> SwimHeightsOf(GameObject prefab)
    {
        var interactor = prefab.GetComponentInChildren<WaterInteractor>(includeInactive: true);
        return Members.Field<List<Vector3>>(interactor, "interactionPoints")
            .Select(point => interactor.transform.TransformPoint(point).y - prefab.transform.position.y).ToList();
    }
}

/// <summary>What only the scenes around the cells know about solid things.</summary>
/// <param name="Trees">
/// By the id of a map, its trees by the number that `FoliageInstance.AssetID` holds. A map without trees is missing.
/// </param>
public sealed record SolidWorld(PlayerBody Player, IReadOnlyDictionary<string, IReadOnlyList<TreeAsset?>> Trees);

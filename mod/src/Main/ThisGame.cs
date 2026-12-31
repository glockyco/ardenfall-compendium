using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using Ardenfall.Crime;
using Ardenfall.Dialog;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Effects;
using Ardenfall.FoliageV2;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using Ardenfall.RecordSystem;
using Ardenfall.Shop;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using FlowCanvas.Macros;
using OccaSoftware.AutoExposure.Runtime;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// The single members in which the current game differs from the released Demo. The Demo's project brings its
/// own class of this name. A larger difference has a file of its own in this folder.
/// </summary>
internal static class ThisGame
{
    /// <summary>Whether the weights of a character's lists depend on its level.</summary>
    public static readonly bool ItemsChangeWithLevel = false;

    /// <summary>What the player settings call the game. The export refuses any other.</summary>
    public const string Product = "Ardenfall Alpha";

    /// <summary>The build that this project describes, or null when each new build of the game counts.</summary>
    public static readonly string? Version = null;

    /// <summary>The members of the contract that this game cannot fill.</summary>
    public static readonly IReadOnlyList<Gap> Gaps = Array.Empty<Gap>();

    /// <summary>The input of a node that names whom the player owes a bounty.</summary>
    public const string BountyPort = "Crime Region";

    /// <summary>`GraphRef.GetGraphType` takes the flag `quest` away from a plain macro.</summary>
    public const bool PlainMacroKnowsQuest = false;

    public static readonly (Type Type, Kind Kind)[] Kinds =
    {
        (typeof(ShopDataAsset), Kind.Shop),
        (typeof(CrimeRegionAsset), Kind.CrimeRegion),
        (typeof(KnowledgeAsset), Kind.Knowledge),
        (typeof(RumorData), Kind.Rumour),
    };

    private static readonly HiddenField<DialogLock, DialogFlowGraph?> LockConversation = new("dialog");

    public static Record? Record(RecordID id) => GameWorld.Data.masterRecordTable.GetRecord(id.id);

    public static Record? StoredRecord(string id) => GameWorld.Data.masterRecordTable.GetStoredRecord(id);

    public static double? StackFactor(StatusEffectData.StackMode mode) => mode.stackFactor;

    public static double? StackLevel(StatusEffectData.StackMode mode) => null;

    public static string? ShortName(StatType stat) => Values.Text(stat.shortStatName);

    public static string? TagType(Ardenfall.Item.ItemTag tag) => tag.tagType.ToString();

    public static string? ItemNamePattern(Ardenfall.Item.EnchantmentData enchantment) => Values.Text(enchantment.customItemName);

    public static string? PlaceType(LocationAsset place) => place.locationType.ToString();

    public static Ref? CrimeRegion(ReadingRun run, CellData cell, Ref owner) =>
        run.Ref(cell.cellSettings.crimeRegion, owner, "CellSettings.crimeRegion");

    public static DialogueLock? DialogueLock(UnityEngine.Component component) =>
        component.GetComponent<DialogLock>() is { } found && found != null ? new DialogueLock(LockConversation.Of(found)) : null;

    /// <summary>The conversations that doors, containers, spawners and encounters of an area bring along.</summary>
    public static IEnumerable<DialogFlowGraph?> DialoguesOf(CellScene cell) =>
        cell.All<DialogLock>().Select(LockConversation.Of)
            .Concat(cell.All<LocalNPCSpawner>().SelectMany(spawner => Dialogues(spawner.npcSpawnerOverride?.characterGraphs)))
            .Concat(cell.All<RandomEncounterPoint>().SelectMany(point => point.scenes)
                .SelectMany(scene => scene.characters).SelectMany(character => Dialogues(character.characterGraphs)));

    public static RelationshipModAmountContainer? ChangeOfRelationship(TopicFlowNode node) =>
        node.modifyRelationship ? node.modifyRelationshipAmount : null;

    public static RelationshipModAmountContainer? ChangeOfRelationship(Choice choice) =>
        choice.modifyRelationship ? choice.modifyRelationshipAmount : null;

    public static bool IsMacroCall(FlowNode node) => node is IMacroNodeWrapper;

    public static Macro? MacroOf(FlowNode call) => ((IMacroNodeWrapper)call).macro;

    public static double? PiercePercent(SimpleDamageAttack attack) => attack.pierceArmorPercent;

    public static bool ExactHours(ObjectInteractionPackage.ObjectInteractionInstanceData settings) => settings.exactTime;

    public static bool ExactHours(WanderPackage.WanderInstanceData settings) => settings.exactTime;

    public static double? Spread(WaypointPackage.WaypointInstanceData settings) =>
        settings.enableRandomArea ? settings.randomAreaRadius : null;

    /// <summary>Whether the object is the only point.</summary>
    public static bool IsPoint(WaypointComponent waypoints) => waypoints.singlePointSelf;

    /// <summary>The numbers that the contract names besides those of the balance assets.</summary>
    public static IEnumerable<BalanceValue> MoreBalance()
    {
        var delay = AIBalance.Instance.scheduleFuzzyRange;
        yield return new BalanceValue { Name = "AIBalance.scheduleFuzzyRange", Values = new double[] { delay.x, delay.y } };
    }

    /// <summary>Whether code decides what the quest does. The graph then tells only a part of it.</summary>
    public static bool HasScript(QuestData quest) => QuestScript.GetScriptType(quest.questID) != null;

    /// <summary>The mods that the game's own mod menu has switched on. The game loads them when the main menu opens.</summary>
    public static IEnumerable<string> ActiveMods() =>
        MonoBehaviourSingleton<ModManager>.Instance.Mods.Select(mod => mod.metadata.modId);

    public static double? StaggerSeconds(CharacterRace race) => race.staggerTime.Get();

    /// <summary>What each difficulty makes of the damage that a player does and takes and of the experience they get.</summary>
    public static IEnumerable<BalanceValue> Difficulties(UnityEngine.GameObject player) =>
        DifficultiesOf(player.GetComponent<PlayerDifficultyController>());

    public static IReadOnlyList<BalanceValue> DifficultiesOf(PlayerDifficultyController controller) => BalanceNumbers.Of(
        controller,
        from difficulty in Enum.GetNames(typeof(GameDifficulty))
        from what in new[] { "DamageOut", "DamageIn", "XP" }
        select $"{difficulty.ToLowerInvariant()}{what}Multiplier");

    /// <summary>The parts of the window for a new level, and whether each is for attributes.</summary>
    public static IEnumerable<(bool IsAttribute, ModifyStatsUI Window)> LevelEditors(LevelUpUILayer layer)
    {
        yield return (false, Members.Field<ModifyStatsUI>(layer, "skillsUpgrader"));
        yield return (true, Members.Field<ModifyStatsUI>(layer, "attributeUpgrader"));
    }

    /// <summary>The slot of the level that decides what a contact does.</summary>
    public static int SlotOf(DamageTrigger trigger) => Members.Field<int>(trigger, "levelSlot");

    /// <summary>What the effect gives its things in place of their own damage. Null when it leaves them as they are.</summary>
    public static (LeveledFloat Damage, IReadOnlyList<LeveledLeveledStatusEffect> Effects)? OwnDamage(SpawnPrefabOnSelfEffect effect) =>
        Members.Field<bool>(effect, "damageTrigger")
            ? (Members.Field<LeveledFloat>(effect, "triggerDamage"), Members.Field<List<LeveledLeveledStatusEffect>>(effect, "triggerStatusEffects"))
            : null;

    public static bool IsCallForHelp(CharacterAttack attack) => attack is AlarmBellAttack;

    public static Check Objective(GraphReader reader, string gameClass, CheckQuestObjective task) => reader.Objective(
        gameClass, task.objectiveReference, task.state.ToString(), task.useStateEvenIfNotCurrentPhase, task.useStateEvenIfHidden);

    /// <summary>The steepest ground on which the player doesn't slide, and the step that needs no jump.</summary>
    public static (float SlopeLimit, float StepOffset) Walking(PlayerCharacter player, UnityEngine.CharacterController controller)
    {
        // `CharControllerNavigator.Init` overrides the numbers of the controller.
        var navigator = Members.Field<CharControllerNavigator>(player, "navigatorAsset");
        return (Math.Min(navigator.controllerSlopeLimit, navigator.minSlideAngle), navigator.controllerStepOffset);
    }

    /// <summary>What the contract leaves out of a discount, because no build has set it.</summary>
    public static void WatchDiscount(ReadingRun run, Ardenfall.TradeDiscount discount, Ref self)
    {
        run.LeftOut(discount.alwaysActive, self, "TradeDiscount.alwaysActive");
        run.LeftOut(discount.expires, self, "TradeDiscount.expires");
        run.LeftOut(
            discount.npcConditions.Concat(discount.playerConditions).Any() || discount.globalConditions.Any(),
            self, "TradeDiscount.conditions");
        run.LeftOut(discount.selfTriggerEvents.Count > 0, self, "TradeDiscount.selfTriggerEvents");
    }

    public static IEnumerable<CharacterBase> People() => WorldSingleton<CharacterManager>.Instance.GetAllNPCs();

    /// <summary>What this game has beyond the settings that both games share.</summary>
    public static void PictureSettings(GameSettings game, GraphicSettings graphics)
    {
        graphics.cloudQuality = GraphicSettings.CloudQuality.High;
        graphics.FsrLevel = GraphicSettings.FSRLevel.Off;
        graphics.enableFoliageShadows = true;
    }

    /// <summary>Lets the eyes reach their focus with the first frame. They turn by at most this many degrees in a second.</summary>
    public static void LetEyesArrive(Ardenfall.Avatar.EyeMovement eyes) => eyes.saccadeSpeed = float.MaxValue;

    /// <summary>The game's eyes get used to a picture at once instead of over some seconds.</summary>
    public static void AdaptAtOnce(UnityEngine.Rendering.VolumeProfile profile) =>
        profile.Add<AutoExposureOverride>().adaptationMode.Override(AutoExposureAdaptationMode.Instant);

    /// <summary>Takes away the clouds below a camera high above the world.</summary>
    public static void HideClouds()
    {
        if (VolumetricCloudRenderer.Instance is { } clouds && clouds != null) clouds.enabled = false;
    }

    /// <summary>
    /// Whether taking the thing is theft although nobody is named as its owner. No object is like that. The one
    /// area with the mark also names a faction.
    /// </summary>
    public static bool HasNamelessOwner(OwnedObject owned) =>
        owned.isOwnedGeneric && owned.factionOwners.Count == 0 && owned.characterOwners.Count == 0;

    private static IEnumerable<DialogFlowGraph?> Dialogues(IEnumerable<CharacterGraphContainer?>? graphs) =>
        graphs?.Select(container => container?.graph).OfType<DialogFlowGraph>() ?? Enumerable.Empty<DialogFlowGraph?>();
}

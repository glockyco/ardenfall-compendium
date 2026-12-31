using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using Ardenfall.Dialog;
using Ardenfall.Dialog.Nodes;
using Ardenfall.FoliageV2;
using Ardenfall.Nodes;
using Ardenfall.Questing.Nodes;
using Ardenfall.RecordSystem;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using FlowCanvas.Macros;

namespace ArdenfallCompendium.Reading;

/// <summary>The Demo's side of the class of the same name in `mod/src/Main`.</summary>
internal static partial class ThisGame
{
    public static readonly bool ItemsChangeWithLevel = true;

    public const string Product = "Ardenfall Demo 2025";

    public static readonly string? Version = "0.0.10.91";

    public const string BountyPort = "Faction";

    public const bool PlainMacroKnowsQuest = true;

    public static readonly (Type Type, Kind Kind)[] Kinds = Array.Empty<(Type, Kind)>();

    public static Record? Record(RecordID id) => GameWorld.Data.masterRecordTable.GetRecord(id.id, id.table, id.subtable);

    /// <summary>The Demo asks for the part of the table too, which an id alone does not tell.</summary>
    public static Record? StoredRecord(string id) =>
        GameWorld.Data.maps.SelectMany(GameWorld.Cells)
            .Where(cell => cell.recordTable != null)
            .SelectMany(cell => cell.recordTable.GetStoredRecordTable()?.GetAllSubTables() ?? Enumerable.Empty<SubRecordTable<InstanceRecord>>())
            .Select(table => table.GetRecord(id))
            .FirstOrDefault(record => record != null);

    public static double? StackFactor(StatusEffectData.StackMode mode) => null;

    public static double? StackLevel(StatusEffectData.StackMode mode) => mode.addLevel;

    public static string? ShortName(StatType stat) => null;

    public static string? TagType(Ardenfall.Item.ItemTag tag) => null;

    public static string? ItemNamePattern(Ardenfall.Item.EnchantmentData enchantment) => null;

    public static string? PlaceType(LocationAsset place) => null;

    public static Ref? CrimeRegion(ReadingRun run, CellData cell, Ref owner) => null;

    public static DialogueLock? DialogueLock(UnityEngine.Component component) => null;

    public static IEnumerable<DialogFlowGraph?> DialoguesOf(CellScene cell) => Enumerable.Empty<DialogFlowGraph?>();

    public static RelationshipModAmountContainer? ChangeOfRelationship(TopicFlowNode node) => null;

    public static RelationshipModAmountContainer? ChangeOfRelationship(Choice choice) => null;

    public static bool IsMacroCall(FlowNode node) => node is MacroNodeWrapper;

    public static Macro? MacroOf(FlowNode call) =>
        // The quest macro hides the member of its base class and leaves that one empty.
        call is InvokeQuestMacro quest ? quest.macro : ((MacroNodeWrapper)call).macro;

    public static double? PiercePercent(SimpleDamageAttack attack) => null;

    public static bool ExactHours(ObjectInteractionPackage.ObjectInteractionInstanceData settings) => true;

    public static bool ExactHours(WanderPackage.WanderInstanceData settings) => true;

    public static double? Spread(WaypointPackage.WaypointInstanceData settings) => null;

    public static bool IsPoint(WaypointComponent waypoints) => false;

    public static IEnumerable<BalanceValue> MoreBalance() => Enumerable.Empty<BalanceValue>();

    public static bool HasScript(Ardenfall.Questing.QuestData quest) => false;

    /// <summary>The Demo has no mod menu.</summary>
    public static IEnumerable<string> ActiveMods() => Enumerable.Empty<string>();

    public static double? StaggerSeconds(CharacterRace race) => null;

    /// <summary>The Demo has one difficulty.</summary>
    public static IEnumerable<BalanceValue> Difficulties(UnityEngine.GameObject player) => Enumerable.Empty<BalanceValue>();

    /// <summary>The window is for skills, in spite of the name of its field.</summary>
    public static IEnumerable<(bool IsAttribute, ModifyStatsUI Window)> LevelEditors(LevelUpUILayer layer)
    {
        yield return (false, Members.Field<ModifyStatsUI>(layer, "attributesModifier"));
    }

    public static int SlotOf(DamageTrigger trigger) => 0;

    public static (LeveledFloat Damage, IReadOnlyList<LeveledLeveledStatusEffect> Effects)? OwnDamage(SpawnPrefabOnSelfEffect effect) => null;

    public static bool IsCallForHelp(CharacterAttack attack) => false;

    /// <summary>`CheckQuestObjective.OnCheck` never asks for the phase or whether the objective is hidden.</summary>
    public static Check Objective(GraphReader reader, string gameClass, CheckQuestObjective task) =>
        reader.Objective(gameClass, task.objectiveReference, task.state.ToString(), inAnyPhase: true, evenHidden: true);

    public static (float SlopeLimit, float StepOffset) Walking(PlayerCharacter player, UnityEngine.CharacterController controller) =>
        (controller.slopeLimit, controller.stepOffset);

    public static void WatchDiscount(ReadingRun run, Ardenfall.TradeDiscount discount, Ref self) =>
        run.LeftOut(discount.isFactionBased, self, "TradeDiscount.isFactionBased");

    public static IEnumerable<CharacterBase> People() =>
        WorldSingleton<CharacterManager>.Instance.GetCharacters(playerIncluded: false);

    public static void PictureSettings(GameSettings game, GraphicSettings graphics)
    {
        game.brightness = 1;
        graphics.lightingQuality = GraphicSettings.LightingQuality.Fancy;
        graphics.foliageShadows = GraphicSettings.FoliageShadows.Fancy;
        graphics.superDistantShadows = true;
        graphics.renderDistance = 2000;
        graphics.distantTerrainObjectDistance = 400;
    }

    /// <summary>The step of a frame ends at the whole way, so the eyes arrive with the first one.</summary>
    public static void LetEyesArrive(Ardenfall.Avatar.EyeMovement eyes) => eyes.responsiveness = float.MaxValue;

    /// <summary>The Demo draws every picture with the same exposure.</summary>
    public static void AdaptAtOnce(UnityEngine.Rendering.VolumeProfile profile) { }

    /// <summary>In the Demo a thing without a named owner is free to take.</summary>
    public static bool HasNamelessOwner(OwnedObject owned) => false;

    /// <summary>The Demo has no clouds between a high camera and the ground.</summary>
    public static void HideClouds() { }
}

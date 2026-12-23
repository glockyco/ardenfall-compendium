using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Nodes;
using Ardenfall.Quest;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using ArdenfallCompendium.Contract;
using FlowCanvas.Macros;
using FlowCanvas.Nodes;
using Game.Scripts.Internal.Dialog.Nodes;
using NodeCanvas.Framework;
using ParadoxNotion;
using GameNode = NodeCanvas.Framework.Node;

// The authors kept using nodes that the game has marked as obsolete.
#pragma warning disable CS0612, CS0618

namespace ArdenfallCompendium.Reading;

/// <summary>The nodes that answer a question, and the nodes that read a value.</summary>
internal static partial class NodeTypes
{
    public delegate Check ReadValue(GraphReader reader, GraphScope scope, GameNode node, string port);

    /// <summary>Nodes with a value output, by class.</summary>
    public static readonly Dictionary<string, ReadValue> Values = new();

    private static void Value<TNode>(Func<GraphReader, GraphScope, TNode, string, Check> read)
        where TNode : GameNode =>
        Values.Add(GraphReader.ClassName(typeof(TNode)), (reader, scope, node, port) => read(reader, scope, (TNode)node, port));

    private static void AddValues()
    {
        const string task = "FlowCanvas.Nodes.TaskCondition";
        // Assembly-CSharp-firstpass holds this node, which the mod does not reference.
        Values.Add(task, (g, s, n, _) => g.Always(g.Task(s, (ConditionTask?)((ITaskAssignable)n).task), task));

        Value<MultiANDNode>((g, s, n, _) => g.Always(Logic.All(g.Numbered(s, n, n.count), Name<MultiANDNode>()), Name<MultiANDNode>()));
        Value<MultiORNode>((g, s, n, _) => g.Always(Logic.Any(g.Numbered(s, n, n.count), Name<MultiORNode>()), Name<MultiORNode>()));
        Simplex<AND>((g, s, n, c) => g.Always(Logic.All(new[] { g.Truth(s, n, "a"), g.Truth(s, n, "b") }, c), c));
        Simplex<OR>((g, s, n, c) => g.Always(Logic.Any(new[] { g.Truth(s, n, "a"), g.Truth(s, n, "b") }, c), c));
        Simplex<NOT>((g, s, n, c) => g.Always(Logic.Not(g.Truth(g.ReadFirst(s, n), c), c), c));
        Comparison<IntegerEqual>("EqualTo");
        Comparison<IntegerGreaterThan>("GreaterThan");
        Comparison<IntegerGreaterEqualThan>("GreaterOrEqualTo");
        Comparison<IntegerLessThan>("LessThan");
        Comparison<IntegerLessEqualThan>("LessOrEqualTo");
        Comparison<FloatEqual>("EqualTo");
        Comparison<FloatGreaterThan>("GreaterThan");
        Comparison<FloatGreaterEqualThan>("GreaterOrEqualTo");
        Comparison<FloatLessThan>("LessThan");
        Comparison<FloatLessEqualThan>("LessOrEqualTo");
        Comparison<BooleanEqual>("EqualTo");
        Comparison<AnyEqual>("EqualTo");
        Comparison<IntegerNotEqual>("EqualTo", negated: true);
        Comparison<FloatNotEqual>("EqualTo", negated: true);
        Comparison<BooleanNotEqual>("EqualTo", negated: true);
        Comparison<AnyNotEqual>("EqualTo", negated: true);
        Values.Add(GraphReader.ClassName(typeof(ReflectedMethodNodeWrapper)), (g, s, n, p) => g.Method(s, n, p));

        Value<FactionCheck>((g, s, n, _) => GraphReader.Unless(
            n.factionGroups.Count == 0,
            g.OfList(CheckKind.Faction, Name<FactionCheck>(), g.Who(s, n.character, Name<FactionCheck>()), n.compareMethod) with
            {
                Subjects = g.References(n.factionGroups, Name<FactionCheck>()),
            }));
        Value<RaceCheck>((g, s, n, _) => GraphReader.Unless(
            n.raceGroups.Count == 0,
            g.OfList(CheckKind.Race, Name<RaceCheck>(), g.Who(s, n.character, Name<RaceCheck>()), n.compareMethod) with
            {
                Names = GraphReader.Races(n.raceGroups),
            }));
        Value<TraitCheck>((g, s, n, _) => GraphReader.Unless(n.traits.Count == 0, Of(CheckKind.Trait, n) with
        {
            Who = g.Who(s, n.character, Name<TraitCheck>()),
            Comparison = "containsAny",
            Subjects = g.References(n.traits, Name<TraitCheck>()),
        }));
        Value<StatCheck>((g, s, n, _) => g.Stats(s, n));
        Value<DumbCheck>((_, _, n, _) => Of(CheckKind.Stat, n) with
        {
            Who = Blank.Player,
            Names = new[] { CoreStats.intelligence },
            Comparison = "LessOrEqualTo",
            Amount = n.maxIntelligence,
        });
        Value<WeatherCheck>((_, _, n, _) => GraphReader.Weathers(Name<WeatherCheck>(), n.weathers, n.compareMethod));
        Value<TimeCheck>((_, _, n, _) => GraphReader.Clock(n));
        Value<CheckTimePeriod>((g, _, n, _) => Of(CheckKind.Time, n) with
        {
            QuestPart = g.Part(n.timePeriodRef, Name<CheckTimePeriod>()),
            During = g.QuestObject<TimePeriodQuestObject>(n.timePeriodRef) is { } period
                ? GraphReader.Hours(period.startTime, period.endTime)
                : null,
        });
        Value<CheckTimeSinceCurrentDateTime>((g, _, n, _) => g.Compare(
            GraphValue.From(g.Operand(GraphReader.Read(n.compareTime), "compareTime")),
            n.operation.ToString(),
            GraphReader.Read(n.checkValue),
            Name<CheckTimeSinceCurrentDateTime>()) with
        { Name = "SecondsSince" });
        Value<CompareWorldDate>((_, _, n, _) => Of(CheckKind.Time, n) with
        {
            Name = "SecondsUntil",
            Comparison = n.operation.ToString(),
            Value = n.compareValue.ToString(),
        });
        Value<CheckPackageDialogFlagNode>((g, s, n, _) => Of(CheckKind.PackageFlag, n) with
        {
            Who = g.Who(s, n.character, Name<CheckPackageDialogFlagNode>()),
            Comparison = "EqualTo",
            Value = n.currentPackageIsFlag.ToString(),
            Negated = n.invert,
        });
        Value<InHomeCheck>((g, s, n, _) => Of(CheckKind.AtHome, n) with
        {
            Who = n.checkIfPlayerIsInHome ? Blank.Player : g.Who(s, n.character, Name<InHomeCheck>()),
            Towards = g.Who(s, n.character, Name<InHomeCheck>()),
        });
        Value<HasDialogRumor>((_, _, n, _) => GraphReader.SpeakableRumour(n));
        Value<CheckRumorNode>((g, _, n, _) => Of(CheckKind.Rumour, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.rumor, "CheckRumorNode.rumor")),
        });
        Value<DialogFocusCheckNode>((g, s, n, _) => Of(CheckKind.WithinDistance, n) with
        {
            Who = Blank.Player,
            Towards = g.Who(s, n.character, Name<DialogFocusCheckNode>()),
            Comparison = "LessOrEqualTo",
            Name = "AIBalance.autoDialogDistance",
            Amount = AIBalance.Instance.autoDialogDistance,
        });

        // The answers of a shipped game. `Application.isEditor` is false in every player.
        Value<DemoModeCheck>((_, _, n, _) => Of(CheckKind.Never, n));
        Value<EditorCheck>((_, _, n, _) => Of(CheckKind.Never, n));
        Value<DebugToolCheck>((_, _, n, _) => Of(CheckKind.Program, n) with { Name = "enableDebugTools" });
        Value<CheckBuildProfileNode>((_, _, n, _) => Of(CheckKind.Program, n) with
        {
            Name = "buildProfile",
            Comparison = "EqualTo",
            Value = n.profileName,
            Negated = n.invert,
        });
        Value<CheckInputDeviceNode>((_, _, n, _) => Of(CheckKind.Program, n) with { Name = "KeyboardMouse" });
        Value<CheckLoadingScreenOpen>((_, _, n, _) => Of(CheckKind.Program, n) with { Name = "LoadingScreen" });
        Value<GetConfigNode>((_, _, n, _) => Of(CheckKind.Program, n) with
        {
            Name = GraphReader.Read(n.key).Word,
            Value = Reading.Values.Text(n.defaultValue),
        });

        Value<ContainsItemNode>((g, s, n, _) => g.Items(s, n));
        Value<GetItemCountNode>((g, s, n, _) => Of(CheckKind.Item, n) with
        {
            Who = g.Who(s, n.character, Name<GetItemCountNode>()),
            Subjects = GraphReader.One(g.Reference(n.item, "GetItemCountNode.item")),
        });
        Value<MoneyCheckNode>((g, s, n, _) => g.Money(
            Name<MoneyCheckNode>(), g.Who(s, n.character, Name<MoneyCheckNode>()), n.checkType, GraphReader.Read(n.comparedValue)));
        Value<PresetHasGoldNode>((g, s, n, p) =>
        {
            var cost = n.presetType switch
            {
                PresetHasGoldNode.GoldPreset.Inn => GraphValue.Of(ArdenfallMasterData.Instance.innCost),
                PresetHasGoldNode.GoldPreset.Heal => GraphValue.Of(ArdenfallMasterData.Instance.healingCost),
                _ => GraphReader.Read(n.customValue),
            };
            return p == "Cost"
                ? g.Operand(cost, "Cost") with { GameClass = Name<PresetHasGoldNode>() }
                : g.Money(Name<PresetHasGoldNode>(), g.Who(s, n.character, Name<PresetHasGoldNode>()), CompareMethod.GreaterOrEqualTo, cost);
        });
        Value<CheckRecipeUnlockedNode>((g, _, n, _) => Of(CheckKind.RecipeLearned, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.recipe, "CheckRecipeUnlockedNode.recipe")),
        });
        Value<GetRecipeUnlockedCountNode>((_, _, n, _) => Of(CheckKind.RecipeLearned, n) with
        {
            Names = new[] { n.includePotions ? "Potions" : null, n.includeFood ? "Food" : null }.OfType<string>().ToList(),
        });
        Value<CheckStatusEffectSimpleNode>((g, s, n, _) => g.HasEffect(s, n, n.characterReference, n.checkLevelMin, n.checkLevelMax));
        Value<CheckStatusEffectNode>((g, s, n, _) => g.HasEffect(s, n, n.characterReference, n.checkLevelMin, n.checkLevelMax));

        Value<RelationshipCheck>((g, s, n, _) => g.Relationship(
            CheckKind.Relationship, Name<RelationshipCheck>(), g.Who(s, n.targetCharacter, Name<RelationshipCheck>()),
            n.compareMethod, n.comparedRelationshipAmount, n.comparedValue) with
        {
            Towards = g.Who(s, n.sourceCharacter, Name<RelationshipCheck>()),
        });
        Value<FactionRelationshipCheck>((g, s, n, _) => g.Relationship(
            CheckKind.FactionStanding, Name<FactionRelationshipCheck>(), g.Who(s, n.targetCharacter, Name<FactionRelationshipCheck>()),
            n.compareMethod, n.comparedRelationshipAmount, n.comparedValue) with
        {
            Subjects = GraphReader.One(g.Reference(n.faction, "FactionRelationshipCheck.faction")),
        });
        Value<IsEnemyCheckNode>((g, s, n, _) => Of(CheckKind.Enemy, n) with
        {
            Who = g.Who(s, n.targetCharacter, Name<IsEnemyCheckNode>()),
            Towards = g.Who(s, n.sourceCharacter, Name<IsEnemyCheckNode>()),
            Negated = !n.isEnemy,
        });
        Value<GetRelationshipWith>((g, s, n, _) => Of(CheckKind.Relationship, n) with
        {
            Who = g.Who(s, n.targetCharacter, Name<GetRelationshipWith>()),
            Towards = g.Who(s, n.sourceCharacter, Name<GetRelationshipWith>()),
        });
        Value<GetAttackRelationshipNode>((g, s, n, _) => Of(CheckKind.Hostility, n) with
        {
            Who = g.Who(s, n.targetCharacter, Name<GetAttackRelationshipNode>()),
            Towards = g.Who(s, n.sourceCharacter, Name<GetAttackRelationshipNode>()),
        });
        Value<GetFactionRelationshipWith>((g, s, n, _) => Of(CheckKind.FactionStanding, n) with
        {
            Who = g.Who(s, n.targetCharacter, Name<GetFactionRelationshipWith>()),
            Subjects = GraphReader.One(g.Reference(n.faction, "GetFactionRelationshipWith.faction")),
        });
        Value<GetInterFactionRelationshipWith>((g, _, n, _) => Of(CheckKind.FactionStance, n) with
        {
            Subjects = g.References(new[] { n.factionA, n.factionB }, Name<GetInterFactionRelationshipWith>()),
        });

        Value<HasInteractedWithNode>((g, s, n, _) => Of(CheckKind.AlreadySpoken, n) with
        {
            Who = g.Who(s, n.characterReference, Name<HasInteractedWithNode>()),
            Negated = n.invert,
        });
        Value<IsDeadNode>((g, s, n, _) => Of(CheckKind.Dead, n) with
        {
            Who = g.Who(s, n.characterReference, Name<IsDeadNode>()),
            Negated = n.invert,
        });
        Value<IsNullNode>((g, s, n, _) => g.IsNull(s, n) with { Negated = n.invert });
        Value<CharacterDataCheck>((g, s, n, _) => Of(CheckKind.Character, n) with
        {
            Who = g.Person(s, GraphReader.FirstOf(n)),
            Subjects = g.References(n.filter.whitelistCharacterDatas, Name<CharacterDataCheck>()),
            Names = g.References(n.filter.blacklistCharacterDatas, Name<CharacterDataCheck>()).Select(r => "!" + r.Id).ToList(),
        });
        Value<CheckIsDetected>((g, s, n, _) => Of(CheckKind.Detected, n) with
        {
            Who = Blank.Player,
            Towards = n.enableDetectedFilter ? g.Who(s, n.detectedFilter, Name<CheckIsDetected>()) : null,
        });
        Value<CharacterIsOnScreenNode>((g, s, n, _) => Of(CheckKind.Other, n) with
        {
            Name = "OnScreen",
            Who = g.Who(s, n.character, Name<CharacterIsOnScreenNode>()),
        });
        Value<CharacterGroupDialogSwitchNode>((g, _, n, p) => g.Member(n.characterGroup, Name<CharacterGroupDialogSwitchNode>(), p));
        Value<GetCharacterGroupCharacterCount>((g, _, n, p) => Of(CheckKind.CharacterGroup, n) with
        {
            QuestPart = g.Part(n.characterGroupObject, Name<GetCharacterGroupCharacterCount>()),
            Name = p,
        });
        Value<GetCharacterGroupCharacters>((g, _, n, p) => Of(CheckKind.CharacterGroup, n) with
        {
            QuestPart = g.Part(n.characterGroupObject, Name<GetCharacterGroupCharacters>()),
            Name = p,
        });
        Value<GetCharacterNode>((g, s, n, p) => Of(CheckKind.Other, n) with { Name = p, Who = g.Who(s, n.character, Name<GetCharacterNode>()) });
        Value<GetCharacterObject>((g, s, n, p) => Of(CheckKind.Other, n) with { Name = p, Who = g.Who(s, n.character, Name<GetCharacterObject>()) });

        Value<DiscoveredLocationCheck>((g, _, n, _) => Of(CheckKind.PlaceDiscovered, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.location, "DiscoveredLocationCheck.location")),
            Value = n.includeIfMarkerVisible ? "OrMarked" : null,
        });
        Value<InsideLocationCheck>((g, _, n, _) => Of(CheckKind.AtPlace, n) with
        {
            Who = Blank.Player,
            Subjects = GraphReader.One(g.Reference(n.location, "InsideLocationCheck.location")),
            Negated = n.invert,
        });
        Value<InsideCellCheck>((g, _, n, _) => Of(CheckKind.InCell, n) with
        {
            Who = Blank.Player,
            Subjects = g.References(n.cells, Name<InsideCellCheck>()),
            Negated = n.invert,
        });
        Value<QuestLocationCheck>((g, s, n, p) => Of(CheckKind.AtQuestLocation, n) with
        {
            Who = g.Who(s, n.character, Name<QuestLocationCheck>()),
            QuestPart = g.Part(n.locationObject, Name<QuestLocationCheck>()),
            Value = p == "Has Discovered" ? "Discovered" : "Inside",
        });
        Value<WithinQuestLocationNode>((g, s, n, _) => Of(CheckKind.AtQuestLocation, n) with
        {
            QuestPart = g.Part(n.locationRef, Name<WithinQuestLocationNode>()),
            Value = "Inside",
            ComparedWith = g.Read(s, n, "Position").Source,
        });
        Value<WithinDistanceOfQuestObject>((g, s, n, p) => g.Distance(s, n, p));
        Value<WithinDistance>((g, s, n, _) => Of(CheckKind.WithinDistance, n) with
        {
            Comparison = n.operation.ToString(),
            Amount = GraphReader.Read(n.compareValue).Number,
            // The game measures from A to A here, so B plays no part.
            Checks = new[] { g.Operand(g.Read(s, n, "Value A"), "Value A") },
            ComparedWith = GraphReader.Read(n.compareValue).Source,
        });
        Value<GetQuestLocationNode>((g, _, n, p) => Of(CheckKind.AtQuestLocation, n) with
        {
            QuestPart = g.Part(n.locationRef, Name<GetQuestLocationNode>()),
            Name = p,
        });
        Value<CheckLockedNode>((g, _, n, _) => g.Locked(n, n.staticReference, "Locked"));
        Value<CheckDoorState>((g, _, n, p) => g.Locked(n, n.staticReference, p));
        Value<CheckContainerState>((g, _, n, p) => g.Locked(n, n.staticReference, p));
        Value<GetStaticReferenceQuestObjectNode>((g, _, n, p) => Of(CheckKind.Other, n) with
        {
            QuestPart = g.Part(n.staticReference, Name<GetStaticReferenceQuestObjectNode>()),
            Name = p,
        });

        Value<CheckQuestStateNode>((g, s, n, _) => g.QuestIs(
            Name<CheckQuestStateNode>(), g.Part(s, n.quest, Name<CheckQuestStateNode>()), n.questState.ToString()) with
        { Negated = n.inverse });
        Value<CheckQuestPhaseNode>((g, s, n, _) => g.Phases(
            s, Name<CheckQuestPhaseNode>(), new[] { n.questPhaseRef }.Concat(n.otherPhases), n.checkQuestState ? n.questState.ToString() : null,
            n.inverse));
        Value<CheckQuestObjectiveStateNode>((g, _, n, _) => g.Objective(
            Name<CheckQuestObjectiveStateNode>(), n.objectiveReference, n.state, n.useStateEvenIfNotCurrentPhase, n.useStateEvenIfHidden));
        Value<CheckQuestVariable>((g, s, n, _) => g.QuestVariable(
            Name<CheckQuestVariable>(),
            g.Variable(s, n.customVariable, n.customVariableQuest, n.customVariableName, n.customVariableType, n.variableRef, Name<CheckQuestVariable>()),
            n.compareMethod, n.compareValue, n.invert));
        Value<GetQuestVariable>((g, s, n, _) =>
        {
            var variable = g.Variable(
                s, n.customVariable, n.customVariableQuest, n.customVariableName, n.customVariableType, n.variableRef, Name<GetQuestVariable>());
            return Variable(n, variable) with { Negated = n.invert && variable.Type == typeof(bool) };
        });
        // Both of these also give out the value of the variable that they set or watch.
        Value<SetQuestVariable>((g, s, n, _) => Variable(n, g.Variable(
            s, n.customVariable, n.customVariableQuest, n.customVariableName, n.customVariableType, n.variableRef, Name<SetQuestVariable>())));
        Value<OnQuestVariableChangeNode>((g, s, n, _) => Variable(n, g.Variable(
            s, n.customVariable, n.customVariableQuest, n.customVariableName, n.customVariableType, n.variableRef,
            Name<OnQuestVariableChangeNode>())));
        Value<GetQuestPhaseNode>((g, s, n, _) => Of(CheckKind.QuestPhase, n) with { QuestPart = g.Part(s, n.quest, Name<GetQuestPhaseNode>()) });
        Value<GetQuestStateNode>((g, s, n, _) => Of(CheckKind.QuestState, n) with { QuestPart = g.Part(s, n.quest, Name<GetQuestStateNode>()) });
        Value<GetRewardSetEnabledNode>((g, s, n, _) => Of(CheckKind.RewardsEnabled, n) with
        {
            QuestPart = g.Part(s, n.rewardSet, Name<GetRewardSetEnabledNode>()),
        });

        Value<ReadNoteCheck>((g, _, n, _) => Of(CheckKind.BookRead, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.note, "ReadNoteCheck.note")),
        });
        Value<HasSeenTutorialNode>((_, _, n, _) => Of(CheckKind.TutorialSeen, n) with { Name = Reading.Values.Text(n.id) });
        Value<GetSteamAchievementCountNodes>((_, _, n, _) => Of(CheckKind.Achievement, n) with { Names = n.steamAchievementNames.ToList() });
        Value<GetGlobalValueNode>((g, s, n, _) => Of(CheckKind.GlobalVariable, n) with
        {
            Name = n.inputKey ? g.KeyOf(s, n) : Reading.Values.Text(n.valueId),
        });
        Value<GetBountyNode>((g, s, n, p) => Of(CheckKind.Bounty, n) with
        {
            Name = p,
            ComparedWith = g.Read(s, n, "Crime Region").Source,
            Subjects = GraphReader.One(g.Reference(g.Read(s, n, "Crime Region").Fixed as UnityEngine.Object, "GetBountyNode")),
        });
        Value<GetBountyTowardsNode>((g, s, n, p) =>
            Of(p is "Attack" or "Apprehend" or "Speak" ? CheckKind.GuardReaction : CheckKind.Bounty, n) with
            {
                Who = g.Who(s, n.referenceCharacter, Name<GetBountyTowardsNode>()),
                Name = p,
            });
        Value<GetCrimeRegionNode>((g, s, n, p) => Of(CheckKind.Other, n) with
        {
            Name = p,
            Who = g.Who(s, n.referenceCharacter, Name<GetCrimeRegionNode>()),
        });
        Value<GetEquipmentNode>((g, s, n, p) => Of(CheckKind.Equipped, n) with
        {
            Name = p,
            Who = g.Who(s, n.targetCharacter, Name<GetEquipmentNode>()),
            Subjects = g.References(n.filter?.itemWhitelist, Name<GetEquipmentNode>()),
        });
        Value<GetTeleportPointsCharacterNode>((g, s, n, p) => Of(CheckKind.Other, n) with
        {
            Name = p,
            Who = g.Who(s, n.character, Name<GetTeleportPointsCharacterNode>()),
        });
        Value<GetDialogArgumentNode>((_, _, n, _) => Of(CheckKind.Other, n) with { Name = $"[{n.argumentIndex}]" });
        Value<FlowScriptNode>((g, s, n, p) => g.Computed(s, n, p) with { Kind = CheckKind.Script, Value = n.Code });
    }

    /// <summary>Nodes that compute a value from their inputs or from the running game.</summary>
    public static readonly HashSet<string> Computed = new(new[]
    {
        typeof(GetDateTime), typeof(RealTimeToWorldTimeSpan), typeof(WorldTimeRangeToRealTime), typeof(ConstructWorldPositionNode),
        typeof(ConstructWorldTime), typeof(ConstructWorldTimeFromAsset), typeof(ConstructWorldTimeSpan), typeof(CurrentMapNode),
        typeof(GetObjectsInVolumeNode), typeof(GetAllCharactersInAreaNode), typeof(GetAllCharactersNode),
        typeof(GetCharacterFromReferenceNode), typeof(GetRecordFromReferenceNode), typeof(PackageAreaNode), typeof(SetFieldsNode<>),
        typeof(GetCameraPositionNode), typeof(GenerateSeedNode), typeof(GetPlayerPrefFloatNode), typeof(GetPlayerPrefIntNode),
        typeof(GetPlayerPrefStringNode), typeof(GetSteamCloudStoreFloatNode), typeof(GetSteamCloudStoreIntNode),
        typeof(GetSteamCloudStoreStringNode), typeof(ReflectedFieldNodeWrapper), typeof(ReflectedExtractorNodeWrapper<>),
        typeof(ReflectedConstructorNodeWrapper), typeof(GetComponent<>), typeof(IsOfType), typeof(IsNotNull), typeof(IntegerAdd),
        typeof(IntegerSubtract), typeof(IntegerMultiply), typeof(IntegerDivide), typeof(IntegerModulo), typeof(IntegerInvert),
        typeof(FloatAdd), typeof(FloatSubtract), typeof(FloatMultiply), typeof(FloatDivide), typeof(FloatModulo), typeof(FloatInvert),
        typeof(SelectOnBool<>), typeof(SelectOnInt<>), typeof(OwnerVariable), typeof(GetOtherVariable<>), typeof(CustomFunctionEvent),
        typeof(CustomFunctionCall), typeof(MacroInputNode), typeof(Reroute<>), typeof(GetRerouteValueNode<>),
        typeof(SetRerouteValue<>), typeof(GetValueFunction<>), typeof(ValueFunctionDefinition<>), typeof(RelayValueOutput<>),
    }.Select(GraphReader.ClassName));

    public static string Name<TNode>() => GraphReader.ClassName(typeof(TNode));

    public static Check Of(CheckKind kind, GameNode node) => Blank.Check(kind, GraphReader.ClassName(node.GetType()));

    private static Check Variable(GameNode node, (QuestPart Part, string? Name, Type? Type) variable) =>
        Of(CheckKind.QuestVariable, node) with { QuestPart = variable.Part, Name = variable.Name };

    private static void Simplex<TNode>(Func<GraphReader, GraphScope, GameNode, string, Check> read)
        where TNode : SimplexNode =>
        Values.Add(Name<TNode>(), (reader, scope, node, _) => read(reader, scope, node, Name<TNode>()));

    private static void Comparison<TNode>(string comparison, bool negated = false)
        where TNode : SimplexNode =>
        Simplex<TNode>((reader, scope, node, name) =>
        {
            var (left, right) = reader.ReadBoth(scope, node);
            var check = reader.Compare(left, comparison, right, name);
            return negated ? check with { Negated = !check.Negated } : check;
        });
}

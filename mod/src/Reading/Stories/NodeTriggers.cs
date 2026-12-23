using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using ArdenfallCompendium.Contract;
using FlowCanvas.Nodes;
using GameNode = NodeCanvas.Framework.Node;
using Method = Ardenfall.Dialog.Nodes.ListCompareMethodUtility.SingleListCompareMethod;
using Object = UnityEngine.Object;

// The authors kept using nodes that the game has marked as obsolete.
#pragma warning disable CS0612, CS0618

namespace ArdenfallCompendium.Reading;

/// <summary>The nodes that wait for something to happen. Their outputs name the event itself.</summary>
internal static partial class NodeTypes
{
    private static void On<TNode>(Func<GraphReader, GraphScope, TNode, Check?> trigger)
        where TNode : GameNode =>
        Add<TNode>(
            (g, s, n, node) => node with { Role = NodeRole.Trigger, Trigger = trigger(g, s, n) },
            starts: true);

    /// <summary>`ListCompareMethodUtility.Check` with one value, after the switch that turns the filter on.</summary>
    private static Check Listed(GraphReader g, Check check, bool filtered, IEnumerable<Object?> only, Method method)
    {
        var subjects = filtered ? g.References(only, check.GameClass) : Array.Empty<Ref>();
        return subjects.Count == 0
            ? check with { Value = "Any" }
            : check with { Subjects = subjects, Comparison = "containsAny", Negated = method == Method.notContains };
    }

    /// <summary>`Ardenfall.ItemFilter.PassesItemCheck`. An item also matches through its parents.</summary>
    private static Check Filtered(GraphReader g, Check check, global::Ardenfall.ItemFilter? filter)
    {
        var only = g.References(filter?.whitelistItemData, check.GameClass);
        var except = g.References(filter?.blacklistItemDatas, check.GameClass);
        if (only.Count == 0 && except.Count == 0) return check with { Value = "Any" };
        return Logic.All(
            new[]
            {
                only.Count == 0 ? null : check with { Subjects = only, Comparison = "containsAny" },
                except.Count == 0 ? null : check with { Subjects = except, Comparison = "containsAny", Negated = true },
            },
            check.GameClass)!;
    }

    private static void AddTriggers()
    {
        On<StartEvent>((_, _, n) => Of(CheckKind.Started, n) with { Name = "Graph" });
        On<EnableEvent>((_, _, n) => Of(CheckKind.Started, n) with { Name = "Graph" });
        On<OnGraphStartNode>((_, _, n) => Of(CheckKind.Started, n) with { Name = "Graph" });
        On<OnGraphStopNode>((_, _, n) => Of(CheckKind.Started, n) with { Name = "Graph", Negated = true });
        On<OnDialogAddToNPC>((_, _, n) => Of(CheckKind.Started, n) with { Name = "Dialogue", Who = Blank.Speaker });
        On<OnDialogRemoveToNPC>((_, _, n) =>
            Of(CheckKind.Started, n) with { Name = "Dialogue", Who = Blank.Speaker, Negated = true });
        On<DialogUpdateLoop>((_, _, n) => Of(CheckKind.Conversation, n) with { Name = "Open" });
        On<OnDialogStartNode>((_, _, n) => Of(CheckKind.Conversation, n) with
        {
            Name = "Start",
            Who = n.targetSelf ? Blank.Speaker : null,
        });
        On<OnDialogStopNode>((_, _, n) => Of(CheckKind.Conversation, n) with
        {
            Name = "Stop",
            Who = n.targetSelf ? Blank.Speaker : null,
        });
        On<ConditionalUpdateEvent>((g, s, n) => Always(g.Truth(s, n, "Condition"), Name<ConditionalUpdateEvent>()));

        On<OnCharacterDeath>((g, s, n) => Of(CheckKind.Dead, n) with
        {
            Who = n.enableCharacterFilter ? g.Who(s, n.character, Name<OnCharacterDeath>()) : Anyone(n, "Character"),
            Towards = n.enableKillerFilter ? g.Who(s, n.killerFilterCharacter, Name<OnCharacterDeath>()) : null,
        });
        On<OnCharacterDamage>((g, s, n) => Of(CheckKind.Damaged, n) with
        {
            Who = n.enableCharacterFilter ? g.Who(s, n.character, Name<OnCharacterDamage>()) : Anyone(n, "Character"),
            // `OnCharacterDamage.OnDamage` compares this filter with the victim, not with the attacker.
            Checks = n.enableAttackerFilter
                ? new[] { Of(CheckKind.Damaged, n) with { Who = g.Who(s, n.attackFilterCharacter, Name<OnCharacterDamage>()) } }
                : Array.Empty<Check>(),
        });
        On<OnCountedCharacterGroupDeath>((g, _, n) =>
        {
            var count = GraphReader.Read(n.targetCount);
            return Of(CheckKind.Dead, n) with
            {
                Who = Group(g, n.characterGroupObject, n),
                Comparison = "GreaterOrEqualTo",
                Amount = n.countAll
                    ? g.QuestObject<CharacterGroupQuestObject>(n.characterGroupObject)?.characterRecords.Count
                    : count.Number,
                ComparedWith = n.countAll ? null : count.Source,
            };
        });
        On<OnCharacterGroupSpawn>((g, _, n) => Of(CheckKind.Spawned, n) with { Who = Group(g, n.characterGroupObject, n) });
        On<OnCharacterSpawn>((g, s, n) => Of(CheckKind.Spawned, n) with
        {
            Who = g.Who(s, n.character, Name<OnCharacterSpawn>()),
        });
        On<OnClearCellNode>((g, _, n) => Of(CheckKind.AreaCleared, n) with
        {
            Subjects = g.References(n.checkCells.Cast<Object?>().Append(n.checkFaction), Name<OnClearCellNode>()),
        });
        On<OnCharacterAttackRelationshipChange>((g, s, n) => Of(CheckKind.Hostility, n) with
        {
            Who = n.enableCharacterFilter ? g.Who(s, n.characterFilter, Name<OnCharacterAttackRelationshipChange>())
                : n.enableCharacterGroupFilter ? Group(g, n.characterGroupFilter, n)
                : Anyone(n, "Character"),
            Towards = g.Who(s, n.source, Name<OnCharacterAttackRelationshipChange>()),
            Name = n.relationshipCategory.ToString(),
        });
        // The class has no fields and no listener, so it never starts anything.
        On<OnFactionIsEnemyChanged>((_, _, n) => Of(CheckKind.Never, n));
        On<OnDetectNode>((g, s, n) => Of(CheckKind.Detected, n) with
        {
            Who = Blank.Player,
            Towards = n.enableDetectedFilter ? g.Who(s, n.detectedFilter, Name<OnDetectNode>()) : null,
        });

        On<OnStatusEffect>((g, s, n) => Listed(
            g,
            Of(CheckKind.Effect, n) with
            {
                Who = n.enableCharacterTargetFilter
                    ? g.Who(s, n.characterTargetFilter, Name<OnStatusEffect>())
                    : Anyone(n, "Target Character"),
                Towards = n.enableCharacterApplierFilter ? g.Who(s, n.characterApplierFilter, Name<OnStatusEffect>()) : null,
            },
            n.enableEffectFilter, n.effectFilter, n.compareMethod));
        On<OnCharacterEffect>((g, s, n) => Listed(
            g,
            Of(CheckKind.Effect, n) with
            {
                Who = g.Who(s, n.character, Name<OnCharacterEffect>()),
                Towards = n.enableCharacterFilter ? g.Who(s, n.characterFilter, Name<OnCharacterEffect>()) : null,
            },
            n.enableEffectFilter, n.effectFilter, n.compareMethod));

        On<OnGetItemNode>((g, s, n) =>
        {
            var check = Of(CheckKind.Item, n) with
            {
                Who = n.enableCharacterTargetFilter ? g.Who(s, n.targetCharacter, Name<OnGetItemNode>()) : Anyone(n, "Target"),
                Name = n.onlyTriggerIfItemNew ? "New" : null,
            };
            return n.enableItemFilter ? g.Filtered(check, n.itemFilterList) : check with { Value = "Any" };
        });
        On<OnItemDrop>((g, _, n) => Filtered(g, Of(CheckKind.Item, n) with { Who = Blank.Player, Name = "Dropped" }, n.itemFilter));
        On<OnItemPickup>((g, _, n) => Filtered(g, Of(CheckKind.Item, n) with { Who = Blank.Player, Name = "PickedUp" }, n.itemFilter));
        On<OnItemQuestObjectPickup>((g, _, n) => Of(CheckKind.Item, n) with
        {
            Who = Blank.Player,
            Name = "PickedUp",
            QuestPart = g.Part(n.itemObject, Name<OnItemQuestObjectPickup>()),
        });
        On<OnContainerItemNode>((g, _, n) => Listed(
            g,
            Of(CheckKind.Item, n) with
            {
                Who = Blank.Player,
                Name = "Container",
                QuestPart = n.enableContainerFilter ? g.Part(n.containerFilter, Name<OnContainerItemNode>()) : null,
            },
            n.enableItemFilter, n.itemFilter, n.compareMethod));
        On<OnPickpocketCharacterNode>((g, s, n) => Listed(
            g,
            Of(CheckKind.Pickpocketed, n) with
            {
                Who = n.enableTargetFilter ? g.Who(s, n.targetFilter, Name<OnPickpocketCharacterNode>()) : Anyone(n, "Target"),
            },
            n.enableItemFilter, n.itemFilter, n.compareMethod));
        On<OnEquipItemNode>((g, s, n) => Equipment(
            g, Of(CheckKind.Equipped, n) with { Who = g.Who(s, n.targetCharacter, Name<OnEquipItemNode>()) },
            n.enableItemFilter, n.itemFilter));
        On<OnSheathItemNode>((g, s, n) => Equipment(
            g, Of(CheckKind.WeaponDrawn, n) with { Who = g.Who(s, n.targetCharacter, Name<OnSheathItemNode>()) },
            n.enableItemFilter, n.itemFilter));
        On<OnReadNoteNode>((g, _, n) => Of(CheckKind.BookRead, n) with
        {
            Subjects = n.enableFilter
                ? GraphReader.One(g.Reference(n.itemFilter, "OnReadNoteNode.itemFilter"))
                : Array.Empty<Ref>(),
            Value = n.enableFilter ? null : "Any",
        });

        On<OnEnterQuestLocation>((g, s, n) => Of(CheckKind.AtQuestLocation, n) with
        {
            Who = g.Who(s, n.character, Name<OnEnterQuestLocation>()),
            QuestPart = g.Part(n.locationObject, Name<OnEnterQuestLocation>()),
        });
        On<OnUnlockNode>((g, _, n) => Of(CheckKind.Lock, n) with
        {
            QuestPart = g.Part(n.staticReference, Name<OnUnlockNode>()),
            Value = "Unlocked",
        });
        On<OnTimePeriodEvent>((g, _, n) => Of(CheckKind.Time, n) with
        {
            QuestPart = g.Part(n.timePeriodRef, Name<OnTimePeriodEvent>()),
            During = g.QuestObject<TimePeriodQuestObject>(n.timePeriodRef) is { } period
                ? GraphReader.Hours(period.startTime, period.endTime)
                : null,
        });
        On<EventAtTimeNode>((g, s, n) =>
        {
            var time = g.Read(s, n, "Time");
            return Of(CheckKind.Time, n) with
            {
                Comparison = "EqualTo",
                Value = time.Word,
                ComparedWith = time.Source,
            };
        });
        On<OnScheduledQuestEventNode>((g, _, n) => Of(CheckKind.Time, n) with
        {
            Name = "Scheduled",
            QuestPart = g.Part(n.scheduledQuestObject, Name<OnScheduledQuestEventNode>()),
        });
        On<OnLevelUpNode>((_, _, n) => Of(CheckKind.Level, n) with { Who = Blank.Player });
        On<OnGetAchievementNode>((_, _, n) => Of(CheckKind.Achievement, n));
        On<OnMenuOpenNode>((_, _, n) => Of(CheckKind.Program, n) with { Name = "Menu", Value = n.menuName });
        On<OnLoadingScreenShow>((_, _, n) => Of(CheckKind.Program, n) with { Name = "LoadingScreen" });
        On<MessageSubscriptionNode>((_, _, n) => Of(CheckKind.Message, n) with { Name = MessageName(n.message) });
        On<CharacterMessageSubscriptionNode>((g, s, n) => Of(CheckKind.Message, n) with
        {
            Name = MessageName(n.message),
            // `OnTrigger` applies this filter even when `enableCharacterFilter` is off.
            Who = g.Who(s, n.characterFilter, Name<CharacterMessageSubscriptionNode>()),
            Negated = n.invertCharacterFilter,
        });

        On<QuestStartFlowNode>((g, s, n) => g.QuestIs(
            Name<QuestStartFlowNode>(), g.Part(s, n.quest, Name<QuestStartFlowNode>()), nameof(QuestState.started)));
        On<OnQuestStateChange>((g, s, n) => Of(CheckKind.QuestState, n) with
        {
            QuestPart = g.Part(s, n.quest, Name<OnQuestStateChange>()),
        });
        On<OnQuestLoadState>((g, s, n) => Of(CheckKind.Started, n) with
        {
            Name = "Quest",
            QuestPart = g.Part(s, n.quest, Name<OnQuestLoadState>()),
        });
        On<OnQuestPhaseChange>((g, s, n) => Of(CheckKind.QuestPhase, n) with
        {
            QuestPart = g.Part(s, n.quest, Name<OnQuestPhaseChange>()),
        });
        On<OnQuestEventNode>((g, s, n) => Of(CheckKind.QuestEvent, n) with
        {
            QuestPart = g.Event(s, n.questEvent, Name<OnQuestEventNode>()).Part,
        });
        On<OnQuestVariableChangeNode>((g, s, n) =>
        {
            var (part, name, _) = g.Variable(
                s, n.customVariable, n.customVariableQuest, n.customVariableName, n.customVariableType, n.variableRef,
                Name<OnQuestVariableChangeNode>());
            return Of(CheckKind.QuestVariable, n) with { QuestPart = part, Name = name };
        });
        On<QuestObjectiveNode>((g, _, n) => Of(CheckKind.QuestObjective, n) with
        {
            QuestPart = g.Part(n.objectiveReference, Name<QuestObjectiveNode>()),
        });
        // The phase can be reached from the graph, which sets it, and by any other way to set it.
        Add<PhaseStateFlowNode>(
            (g, s, n, node) =>
            {
                var part = g.Part(s, n.phase, node.GameClass);
                return node with
                {
                    Role = NodeRole.Trigger,
                    Trigger = Of(CheckKind.QuestPhase, n) with { QuestPart = part },
                    Actions = GraphReader.IsEntered(n)
                        ? new[] { Do(ActionKind.SetQuestPhase, n) with { QuestPart = part } }
                        : Array.Empty<Contract.Action>(),
                };
            },
            starts: true);
        // This node has no ports. It completes an objective once the player carries its item.
        Add<QuestItemObjectiveNode>(
            (g, s, n, node) =>
            {
                var part = g.Part(s, n.questPhase, node.GameClass);
                if (n.itemListAsset.items.Count != n.itemObjectives.Count)
                    throw new InvalidOperationException("The node has not one objective for each item, so the game skips it.");
                return node with
                {
                    Role = NodeRole.Action,
                    Actions = n.itemListAsset.items.Select((item, index) => Do(ActionKind.SetObjective, n) with
                    {
                        QuestPart = part with { Objective = n.itemObjectives[index] },
                        Value = nameof(QuestState.succeeded),
                        From = g.Holds(node.GameClass, Blank.Player, item.item, item.count),
                    }).ToList(),
                };
            },
            starts: true);
    }

    private static Check Equipment(GraphReader g, Check check, bool filtered, Ardenfall.Questing.Nodes.ItemFilter? filter) =>
        filtered ? g.Filtered(check, filter) : check with { Value = "Any" };

    private static Participant Anyone(GameNode node, string port) =>
        Blank.Participant(ParticipantRole.Computed) with { Name = $"{GraphReader.ClassName(node.GetType())}.{port}" };

    private static Participant Group(GraphReader g, QuestObjectGraphRef group, GameNode node)
    {
        var part = g.Part(group, GraphReader.ClassName(node.GetType()));
        return Blank.Participant(ParticipantRole.QuestObject) with { Quest = part.Quest, QuestObject = part.QuestObject };
    }

    /// <summary>The message's class without the assembly behind the comma.</summary>
    private static string MessageName(MessageReference message) =>
        Reading.Values.Text(message.messageName?.Split(',')[0])
        ?? throw new InvalidOperationException("The node names no message.");
}

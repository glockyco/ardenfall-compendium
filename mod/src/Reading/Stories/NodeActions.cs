using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Item;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using ArdenfallCompendium.Contract;
using FlowCanvas.Nodes;
using Game.Scripts.Internal.Dialog.Nodes;
using ParadoxNotion;
using Action = ArdenfallCompendium.Contract.Action;
using GameNode = NodeCanvas.Framework.Node;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>The nodes that change something.</summary>
internal static partial class NodeTypes
{
    public static Action Do(ActionKind kind, GameNode node) => Blank.Action(kind, GraphReader.ClassName(node.GetType()));

    private static void Act<TNode>(Func<GraphReader, GraphScope, TNode, Action> action)
        where TNode : GameNode => Acts<TNode>((g, s, n) => new[] { action(g, s, n) });

    private static void Acts<TNode>(
        Func<GraphReader, GraphScope, TNode, IEnumerable<Action>> actions, Func<TNode, bool>? applies = null)
        where TNode : GameNode =>
        Add<TNode>(
            (g, s, n, node) => node with { Role = NodeRole.Action, Actions = actions(g, s, n).ToList() },
            applies: applies);

    private static void AddActions()
    {
        Acts<AddItemListNode>((g, s, n) => Given(g, s, n));
        Acts<AddItemsToContainerNode>((g, _, n) =>
        {
            var part = g.Part(n.staticReference, Name<AddItemsToContainerNode>());
            if (n.isListAsset)
                return new[]
                {
                    // The game draws from the list when the node runs.
                    Do(ActionKind.ChangeContainer, n) with
                    {
                        QuestPart = part,
                        Subjects = GraphReader.One(g.Reference(n.itemList, "AddItemsToContainerNode.itemList")),
                        Value = n.removeItems ? "Remove" : "Add",
                    },
                };
            return n.items.Where(item => item.item != null).Select(item => Do(ActionKind.ChangeContainer, n) with
            {
                QuestPart = part,
                Subjects = GraphReader.One(g.Reference(item.item, "AddItemsToContainerNode.items")),
                Value = n.removeItems ? "Remove" : "Add",
                Amount = n.removeItems ? -item.count : item.count,
            });
        });
        Act<RemoveStolenGoods>((g, s, n) => g.Region(s, n, Do(ActionKind.TakeItem, n) with { Who = Blank.Player, Value = "StolenGoods" }));
        Act<ModifyMoneyNode>((g, s, n) =>
        {
            var amount = n.moneyInput ? g.Read(s, n, "Add Money") : GraphReader.Read(n.addAmount);
            var action = Do(ActionKind.ChangeMoney, n) with { Who = g.Who(s, n.character, Name<ModifyMoneyNode>()) };
            return n.invertCost
                ? action with { Amount = -amount.Number, From = amount.Source, Operation = amount.Source == null ? null : "Subtract" }
                : action with { Amount = amount.Number, From = amount.Source };
        });
        Act<XPNode>((_, _, n) =>
        {
            var custom = n.amount == XPNode.XPAmount.Custom ? GraphReader.Read(n.addAmount) : default;
            return Do(ActionKind.GiveExperience, n) with
            {
                Who = Blank.Player,
                // `XPNode.GetXPAmount`.
                Amount = n.amount switch
                {
                    XPNode.XPAmount.High => RPGBalanceLegacy.Instance.xpNodeHigh,
                    XPNode.XPAmount.Medium => RPGBalanceLegacy.Instance.xpNodeMedium,
                    XPNode.XPAmount.Low => RPGBalanceLegacy.Instance.xpNodeLow,
                    _ => custom.Number,
                },
                Value = n.amount.ToString(),
                From = custom.Source,
            };
        });

        Act<ModifyRelationshipWith>((g, s, n) => GraphReader.Reputation(
            Do(ActionKind.ChangeRelationship, n) with
            {
                Who = g.Who(s, n.targetCharacter, Name<ModifyRelationshipWith>()),
                Towards = g.Who(s, n.sourceCharacter, Name<ModifyRelationshipWith>()),
            },
            n.relationshipAmount, () => g.Read(s, n, "By Value")));
        Acts<ModifyFactionRelationshipWith>(
            (g, s, n) => new[]
            {
                GraphReader.Reputation(
                    Do(ActionKind.ChangeFactionStanding, n) with
                    {
                        Who = g.Who(s, n.targetCharacter, Name<ModifyFactionRelationshipWith>()),
                        Subjects = GraphReader.One(g.Reference(n.faction, "ModifyFactionRelationshipWith.faction")),
                    },
                    n.relationshipAmount, () => g.Read(s, n, "By Value")),
            },
            node => HasReputation(node.faction));
        Acts<ModifyInterfactionFactionRelationship>(
            (g, s, n) => new[]
            {
                GraphReader.Reputation(
                    Do(ActionKind.ChangeFactionStance, n) with
                    {
                        Subjects = g.References(new[] { n.factionA, n.factionB }, Name<ModifyInterfactionFactionRelationship>()),
                    },
                    n.relationshipAmount, () => g.Read(s, n, "byvalue")),
            },
            node => HasReputation(node.factionA) && HasReputation(node.factionB));
        Act<SetAttackRelationshipNode>((g, s, n) => g.Fill(
            Do(ActionKind.ChangeHostility, n) with
            {
                Who = g.Who(s, n.targetCharacter, Name<SetAttackRelationshipNode>()),
                Towards = g.Who(s, n.sourceCharacter, Name<SetAttackRelationshipNode>()),
                Operation = "Set",
            },
            g.Read(s, n, "Attack")));
        Act<SetFactionEnemyNode>((g, s, n) => Do(ActionKind.ChangeFactionEnemy, n) with
        {
            Who = g.Who(s, n.sourceCharacter, Name<SetFactionEnemyNode>()),
            Subjects = GraphReader.One(g.Reference(n.targetFaction, "SetFactionEnemyNode.targetFaction")),
            Value = n.isEnemy.ToString(),
        });
        Act<SetFactionIsEnemyNode>((g, s, n) => Do(ActionKind.ChangeFactionEnemy, n) with
        {
            Who = g.Who(s, n.sourceCharacter, Name<SetFactionIsEnemyNode>()),
            Subjects = GraphReader.One(g.Reference(GraphReader.Read(n.faction).Fixed as Object, "SetFactionIsEnemyNode.faction")),
            From = GraphReader.Read(n.faction).Source,
            Value = n.isEnemy.ToString(),
        });
        Act<SetInFactionNode>((g, s, n) =>
        {
            var state = g.Read(s, n, "Value");
            return Do(state.Fixed is false && state.Source == null ? ActionKind.LeaveFaction : ActionKind.JoinFaction, n) with
            {
                Who = g.Who(s, n.character, Name<SetInFactionNode>()),
                Subjects = GraphReader.One(g.Reference(n.faction, "SetInFactionNode.faction")),
                From = state.Source,
            };
        });

        Acts<AddStatusEffectNode>((g, s, n) => g.Effect(s, n));
        Act<RemoveStatusEffectNode>((g, s, n) => g.Fill(
            Do(ActionKind.RemoveEffect, n) with { Who = g.Who(s, n.characterReference, Name<RemoveStatusEffectNode>()) },
            g.Read(s, n, "Status Effect")));
        Act<KillCharacterNode>((g, s, n) => Do(ActionKind.Kill, n) with
        {
            Who = g.Who(s, n.target, Name<KillCharacterNode>()),
            Towards = n.applyKiller ? g.Who(s, n.killer, Name<KillCharacterNode>()) : null,
        });
        Act<DespawnNPCNode>((g, s, n) => Do(ActionKind.Despawn, n) with
        {
            Who = g.Who(s, n.character, Name<DespawnNPCNode>()),
            Name = "Despawn",
        });
        Act<DeleteCharacterNode>((g, s, n) => Do(ActionKind.Despawn, n) with
        {
            Who = g.Who(s, n.character, Name<DeleteCharacterNode>()),
            Name = "Delete",
        });
        Act<SpawnCharacterNode>((g, s, n) =>
        {
            var character = g.Read(s, n, "Character Data");
            var count = n.spawnInRadius ? g.Read(s, n, "Spawn Count") : GraphValue.Of(1);
            return Do(ActionKind.Spawn, n) with
            {
                Subjects = GraphReader.One(g.Reference(character.Fixed as Object, "SpawnCharacterNode.Character Data")),
                Amount = count.Number,
                Value = count.Source == null ? null : "Several",
                From = character.Source ?? g.Read(s, n, "Position").Source,
            };
        });
        Act<SpawnItemNode>((g, s, n) => n.createInstance
            ? Do(ActionKind.Spawn, n) with
            {
                Subjects = GraphReader.One(g.Reference(n.itemData, "SpawnItemNode.itemData")),
                Amount = 1,
                From = g.Read(s, n, "Position").Source,
            }
            : Do(ActionKind.Spawn, n) with { Amount = 1, From = g.Read(s, n, "Item Instance").Source });
        Act<KnockbackNode>((g, s, n) => Do(ActionKind.Other, n) with
        {
            Name = "Knockback",
            Who = g.Who(s, GraphReader.Reflected<CharacterGraphRef>(n, "character")!, Name<KnockbackNode>()),
            Amount = GraphValue.NumberOf(n.force),
        });

        Act<TeleportCharacterNode>((g, s, n) => g.Place(
            Do(ActionKind.Teleport, n) with { Who = g.Who(s, n.character, Name<TeleportCharacterNode>()) },
            g.Read(s, n, "World Position")));
        Act<TeleportCharacterToLocationNode>((g, s, n) => Do(ActionKind.Teleport, n) with
        {
            Who = g.Who(s, n.character, Name<TeleportCharacterToLocationNode>()),
            QuestPart = g.Part(n.location, Name<TeleportCharacterToLocationNode>()),
        });
        Act<TeleportToPreviousPointCharacterNode>((g, s, n) => Do(ActionKind.Teleport, n) with
        {
            Who = g.Who(s, n.character, Name<TeleportToPreviousPointCharacterNode>()),
            Value = "PreviousPoint",
        });
        Act<TeleportOffscreenNode>((g, s, n) => Do(ActionKind.Teleport, n) with
        {
            Who = g.Who(s, n.character, Name<TeleportOffscreenNode>()),
            Value = "BehindPlayer",
        });
        Act<MultiTeleportNode>((g, _, n) => Do(ActionKind.Teleport, n) with
        {
            QuestPart = g.Part(n.multiTeleportObject, Name<MultiTeleportNode>()),
        });
        Act<TeleportMultiTeleportToPreviousPointNode>((g, _, n) => Do(ActionKind.Teleport, n) with
        {
            QuestPart = g.Part(n.multiTeleportObject, Name<TeleportMultiTeleportToPreviousPointNode>()),
            Value = "PreviousPoint",
        });
        Act<SetPreviousPointCharacterNode>((g, s, n) => g.Place(
            Do(ActionKind.StoreValue, n) with
            {
                Who = g.Who(s, n.character, Name<SetPreviousPointCharacterNode>()),
                Name = "PreviousPoint",
            },
            g.Read(s, n, "Saved Point")));
        Act<MultiTeleportRemovePackageNode>((g, _, n) => Do(ActionKind.ChangeRoutine, n) with
        {
            QuestPart = g.Part(n.multiTeleportObject, Name<MultiTeleportRemovePackageNode>()),
            Value = "Remove",
        });
        Act<AddPackageNode>((g, s, n) =>
        {
            var id = g.Read(s, n, "packageID");
            return Do(ActionKind.ChangeRoutine, n) with
            {
                Who = g.Who(s, n.addPackageTo, Name<AddPackageNode>()),
                Name = id.Word ?? (n.package == null ? null : n.package.name),
                Value = "Add",
                From = id.Source,
            };
        });
        Act<RemovePackageNode>((g, s, n) => Do(ActionKind.ChangeRoutine, n) with
        {
            Who = g.Who(s, n.removePackageFrom, Name<RemovePackageNode>()),
            Name = Reading.Values.Text(n.customID),
            Value = "Remove",
        });
        Act<SetEnabledPackageNode>((g, s, n) => Do(ActionKind.ChangeRoutine, n) with
        {
            Who = g.Who(s, n.targetCharacter, Name<SetEnabledPackageNode>()),
            Name = Reading.Values.Text(n.customID),
            Value = n.enabled ? "Enable" : "Disable",
        });
        Act<ModifyCharacterBodypart>((g, s, n) => Do(ActionKind.ChangeAppearance, n) with
        {
            Who = g.Who(s, n.character, Name<ModifyCharacterBodypart>()),
            Value = n.modification.ToString(),
        });

        Act<AlterOpenableNode>((g, _, n) => Do(ActionKind.ChangeLock, n) with
        {
            QuestPart = g.Part(n.staticReference, Name<AlterOpenableNode>()),
            Value = n.alterMode.ToString(),
        });
        Act<LockDoorNode>((g, _, n) => Do(ActionKind.ChangeLock, n) with
        {
            QuestPart = g.Part(n.staticReference, Name<LockDoorNode>()),
            Value = n.lockMode.ToString(),
        });
        Act<UnlockDialogLockNode>((_, _, n) => Do(ActionKind.ChangeLock, n) with { Who = Blank.Speaker, Value = "Unlock" });
        Act<SavedSceneObjectSwapperNode>((g, s, n) =>
        {
            var value = n.setValue ? g.Read(s, n, "Value") : default;
            return Do(ActionKind.ChangeScene, n) with
            {
                Value = n.setValue ? value.Word : "Toggle",
                From = value.Source,
                Name = g.Read(s, n, "Swapper Object").Source?.Name,
            };
        });
        Act<SetWeatherNode>((_, _, n) => Do(ActionKind.ChangeWeather, n) with
        {
            Value = n.weather == null
                ? throw new InvalidOperationException("The node names no weather.")
                : GraphReader.Names(new[] { n.weather })[0],
        });
        Act<WaitUntilTimeNode>((g, s, n) => g.Fill(Do(ActionKind.PassTime, n), g.Read(s, n, "time")));
        Act<WaitUntilDateTimeNode>((g, s, n) => g.Fill(Do(ActionKind.PassTime, n), g.Read(s, n, "dateTime")));

        Act<MerchantDialogFlowNode>((g, _, n) => Do(ActionKind.OpenShop, n) with
        {
            // Without a shop of its own the node opens the speaker's.
            Who = Blank.Speaker,
            Subjects = GraphReader.One(g.Reference(n.shop, "MerchantDialogFlowNode.shop")),
        });
        Act<TradeListEnabledNode>((g, _, n) => Do(ActionKind.SwitchShopStock, n) with
        {
            Who = n.customShopAsset == null ? Blank.Speaker : null,
            Subjects = GraphReader.One(g.Reference(n.customShopAsset, "TradeListEnabledNode.customShopAsset")),
            Name = Reading.Values.Text(n.tradeListId),
            Value = n.enableTradeList.ToString(),
        });
        Act<TradeDiscountNode>((g, _, n) => Do(ActionKind.SwitchDiscount, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.discount, "TradeDiscountNode.discount")),
            Value = n.add.ToString(),
        });
        Act<OpenTrainUINode>((_, _, n) => Do(ActionKind.OpenTraining, n) with { Who = Blank.Speaker });
        Act<OpenFastTravelNode>((_, _, n) => Do(ActionKind.OpenTravel, n) with { Who = Blank.Speaker });
        Act<NPCContainerDialogFlowNode>((_, _, n) => Do(ActionKind.OpenInventory, n) with { Who = Blank.Speaker });
        Act<NPCRepairMenuNode>((_, _, n) => Do(ActionKind.Repair, n) with { Who = Blank.Speaker });
        Add<FastTravelNode>((g, s, n, node) => node with
        {
            Role = NodeRole.Action,
            ClosesConversation = true,
            Actions = new[]
            {
                Do(ActionKind.Travel, n) with { Who = Blank.Player, From = g.Read(s, n, "Location").Source },
            },
        });
        Add<CloseAndStartCombat>((_, _, n, node) => node with
        {
            Role = NodeRole.Action,
            ClosesConversation = true,
            Actions = new[] { Do(ActionKind.StartFight, n) with { Who = Blank.Speaker, Towards = Blank.Player } },
        });
        Act<StartDialogNode>((_, _, n) => Do(ActionKind.StartConversation, n) with { Who = Blank.Speaker });
        Act<AddDialogMemberNode>((g, s, n) => Do(ActionKind.AddConversationMember, n) with
        {
            Who = g.Who(s, n.character, Name<AddDialogMemberNode>()),
        });
        Act<SetDialogArgumentNode>((g, s, n) => g.Fill(
            Do(ActionKind.StoreValue, n) with { Name = $"[{n.argumentIndex}]" }, g.Read(s, n, "Value")));

        Act<ClearBountyNode>((g, s, n) => g.Region(s, n, Do(ActionKind.ChangeBounty, n) with { Value = "Clear" }));
        Act<OnJailRefuse>((g, s, n) => g.Region(s, n, Do(ActionKind.ChangeBounty, n) with
        {
            Value = "RefuseJail",
            Who = Blank.Player,
            Towards = g.Person(s, GraphReader.Input(n, "Witness")),
        }));
        Act<SendToPrisonNode>((g, s, n) => g.Region(s, n, Do(ActionKind.Imprison, n) with { Who = Blank.Player }));

        Act<AddLocationMapMarker>((g, _, n) => Do(ActionKind.AddMapMarker, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.location, "AddLocationMapMarker.location")),
        });
        Act<TriggerSteamAchievementNode>((_, _, n) => Do(ActionKind.GiveAchievement, n) with
        {
            Name = Reading.Values.Text(n.steamAchievementName),
        });
        Act<ModifySteamStatNode>((_, _, n) => Do(ActionKind.Other, n) with
        {
            Name = Reading.Values.Text(n.steamStatName),
            Operation = n.add ? "Add" : "Set",
            Amount = GraphValue.NumberOf(n.value),
        });
        Act<UnlockRecipeNode>((g, _, n) => Do(ActionKind.LearnRecipe, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.recipe, "UnlockRecipeNode.recipe")),
        });
        Act<UnlockKnowledgeNode>((g, _, n) => Do(ActionKind.UnlockKnowledge, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.knowledge, "UnlockKnowledgeNode.knowledge")),
        });
        Act<SetRumorActiveNode>((g, _, n) => Do(ActionKind.SwitchRumour, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.rumor, "SetRumorActiveNode.rumor")),
            Value = n.active.ToString(),
        });
        Act<ShowMessageNode>((g, s, n) => Message(g, s, n, "Title", "Message"));
        Act<ShowCancelableMessageNode>((g, s, n) => Message(g, s, n, "Title", "Message"));
        Act<ShowGenericMessageNode>((g, s, n) => Message(g, s, n, null, "Message"));
        Act<ShowTutorialAlertNode>((g, _, n) => Do(ActionKind.ShowTutorial, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.tutorialAsset, "ShowTutorialAlertNode.tutorialAsset")),
        });
        Act<ShowTutorialSidebarNode>((g, _, n) => Do(ActionKind.ShowTutorial, n) with
        {
            Subjects = GraphReader.One(g.Reference(n.tutorialAsset, "ShowTutorialSidebarNode.tutorialAsset")),
        });
        Act<TutorialNode>((_, _, n) => Do(ActionKind.ShowTutorial, n) with
        {
            Name = Reading.Values.Text(n.title),
            Value = Reading.Values.Text(n.content),
        });

        Act<SetGlobalValueNode>((g, s, n) => g.Fill(
            Do(ActionKind.SetGlobalVariable, n) with
            {
                Name = n.inputKey ? g.KeyOf(s, n) : Reading.Values.Text(n.valueId),
                Operation = "Set",
            },
            g.Read(s, n, "value")));
        Steps.Add(GraphReader.ClassName(typeof(SetVariable<>)), new Step(false, _ => true, (g, s, n, node) => node with
        {
            Role = NodeRole.Action,
            Actions = new[]
            {
                g.Fill(
                    Do(ActionKind.SetGraphVariable, n) with
                    {
                        Name = GraphReader.Variable(((ParameterVariableNode)n).parameter).Name,
                        // `SetVariable.DoSet` calculates with numbers and positions and sets everything else.
                        Operation = ((ParameterVariableNode)n).parameter.varType == typeof(int)
                            || ((ParameterVariableNode)n).parameter.varType == typeof(float)
                                ? GraphReader.Reflected<OperationMethod>(n, "operation").ToString()
                                : nameof(OperationMethod.Set),
                    },
                    g.Read(s, n, "Value")),
            },
        }));
        Act<SendMessageNode>((_, _, n) => Do(ActionKind.Other, n) with { Name = MessageName(n.message) });
        Acts<FlowScriptNode>(
            (_, _, n) => new[] { Do(ActionKind.Script, n) with { Value = n.Code } }, GraphReader.HasFlow);
        Acts<ReflectedMethodNodeWrapper>(
            (g, s, n) => g.Call(s, n) is { } action ? new[] { action } : Array.Empty<Action>(),
            node => GraphReader.HasFlow(node) && !SilentCalls.Contains(GraphReader.ReflectedMember(node) ?? ""));
    }

    /// <summary>Methods that a graph calls without changing anything a player keeps.</summary>
    private static readonly HashSet<string> SilentCalls = new()
    {
        "PlaySound", "EnableCrouching", "DisableCrouching", "QuickSave", "SetTrigger", "ContainsItemData", "Concat",
    };

    /// <summary>Both nodes return early for a faction that keeps no reputation.</summary>
    private static bool HasReputation(global::Ardenfall.Faction? faction) => faction == null || faction.enableReputation;

    /// <summary>`AddItemListNode.AddItems`. The game passes over an entry without an item or a count.</summary>
    private static IEnumerable<Action> Given(GraphReader g, GraphScope s, AddItemListNode node)
    {
        var name = Name<AddItemListNode>();
        var who = g.Who(s, node.character, name);
        var items = node.isSingleItem
            ? new[] { (node.singleItem, node.singleItemCount) }
                .Concat((node.items ?? new List<CountedItemData>()).Select(item => (item.item, item.count)))
            : node.itemList == null
                ? Enumerable.Empty<(ItemData, int)>()
                : node.itemList.items.Select(item => (item.item, item.count));
        return items.Where(entry => entry.Item1 != null && entry.Item2 > 0).Select(entry =>
            Do(node.removeItems ? ActionKind.TakeItem : ActionKind.GiveItem, node) with
            {
                Who = who,
                Subjects = GraphReader.One(g.Reference(entry.Item1, name)),
                Amount = node.removeItems ? -entry.Item2 : entry.Item2,
                // The game stops at the first item of the list that the person carries.
                Value = node.removeItems && node.removeFirstItem ? "removeFirstItem" : null,
            });
    }

    private static Action Message(GraphReader g, GraphScope s, GameNode node, string? title, string text)
    {
        var message = g.Read(s, node, text);
        var heading = title == null ? default : g.Read(s, node, title);
        return Do(ActionKind.ShowMessage, node) with { Name = heading.Word, Value = message.Word, From = message.Source };
    }

    private static void AddQuestActions()
    {
        Acts<SetQuestStateNode>((g, s, n) =>
        {
            var set = Do(ActionKind.SetQuestState, n) with
            {
                QuestPart = g.Part(s, n.quest, Name<SetQuestStateNode>()),
                Value = n.state.ToString(),
            };
            // `SetQuestStateNode.SetStage` writes the entry only at the end of a quest.
            return n.enableJournalEntry && n.state is QuestState.succeeded or QuestState.failed
                && g.QuestObject<JournalQuestObject>(n.endQuestJournalEntry) != null
                    ? new[]
                    {
                        set,
                        Do(ActionKind.AddJournalEntry, n) with
                        {
                            QuestPart = g.Part(n.endQuestJournalEntry, Name<SetQuestStateNode>()),
                        },
                    }
                    : new[] { set };
        });
        Act<ResetQuestNode>((g, s, n) => Do(ActionKind.SetQuestState, n) with
        {
            QuestPart = g.Part(s, n.quest, Name<ResetQuestNode>()),
            Value = nameof(QuestState.unstarted),
        });
        Act<SetQuestPhaseNode>((g, s, n) => Do(ActionKind.SetQuestPhase, n) with
        {
            QuestPart = g.Part(s, n.phase, Name<SetQuestPhaseNode>()),
        });
        Act<SetQuestObjectiveStateNode>((g, _, n) => Do(ActionKind.SetObjective, n) with
        {
            QuestPart = g.Part(n.objectiveReference, Name<SetQuestObjectiveStateNode>()),
            Value = n.state.ToString(),
            From = n.onlySetIfPhaseActive
                ? Of(CheckKind.QuestPhase, n) with
                {
                    QuestPart = g.Part(n.objectiveReference, Name<SetQuestObjectiveStateNode>()) with { Objective = null },
                }
                : null,
        });
        Act<SetObjectiveHidden>((g, _, n) => Do(ActionKind.SetObjective, n) with
        {
            QuestPart = g.Part(n.objectiveReference, Name<SetObjectiveHidden>()),
            Value = n.setHidden ? "Hidden" : "Shown",
        });
        Act<SetQuestVariable>((g, s, n) =>
        {
            var (part, name, type) = g.Variable(
                s, n.customVariable, n.customVariableQuest, n.customVariableName, n.customVariableType, n.variableRef,
                Name<SetQuestVariable>());
            return g.Fill(
                Do(ActionKind.SetQuestVariable, n) with
                {
                    QuestPart = part,
                    Name = name,
                    // `SetQuestVariable.DoSet` calculates with numbers and sets everything else.
                    Operation = type == typeof(int) || type == typeof(float)
                        ? n.operation.ToString()
                        : nameof(OperationMethod.Set),
                },
                g.Read(s, n, "Value", type));
        });
        Act<TriggerQuestEventNode>((g, s, n) => Do(ActionKind.TriggerQuestEvent, n) with
        {
            QuestPart = g.Event(s, n.questEvent, Name<TriggerQuestEventNode>()).Part,
        });
        Act<ScheduleQuestEventNode>((g, s, n) =>
        {
            var time = g.QuestObject<ScheduledEventQuestObject>(n.scheduledQuestObject)?.isDateTime == true
                ? g.Read(s, n, "datetime")
                : g.Read(s, n, "time");
            return g.Fill(
                Do(ActionKind.ScheduleQuestEvent, n) with
                {
                    QuestPart = g.Part(n.scheduledQuestObject, Name<ScheduleQuestEventNode>()),
                },
                time);
        });
        Act<UnscheduleQuestEventNode>((g, _, n) => Do(ActionKind.ScheduleQuestEvent, n) with
        {
            QuestPart = g.Part(n.scheduledQuestObject, Name<UnscheduleQuestEventNode>()),
            Value = "Cancel",
        });
        Act<AddJournalEntryNode>((g, _, n) => Do(ActionKind.AddJournalEntry, n) with
        {
            QuestPart = g.Part(n.journalObject, Name<AddJournalEntryNode>()),
        });
        Act<SetRewardSetEnabledNode>((g, s, n) => Do(ActionKind.EnableRewards, n) with
        {
            QuestPart = g.Part(s, n.rewardSet, Name<SetRewardSetEnabledNode>()),
            Value = n.isEnabled.ToString(),
        });
        Act<GiveRewardSetNode>((g, s, n) => Do(ActionKind.GiveRewards, n) with
        {
            QuestPart = g.Part(s, n.rewardSet, Name<GiveRewardSetNode>()),
        });
        Act<AddGraphToCharacterNode>((g, s, n) =>
        {
            var graph = g.Read(s, n, "Graph");
            return Do(ActionKind.ChangeDialogue, n) with
            {
                Who = g.Who(s, n.character, Name<AddGraphToCharacterNode>()),
                Subjects = graph.Fixed is CharacterGraphContainer { graph: Ardenfall.Dialog.DialogFlowGraph dialogue }
                    ? GraphReader.One(g.Reference(dialogue, "AddGraphToCharacterNode.Graph"))
                    : Array.Empty<Ref>(),
                From = graph.Source,
                Name = g.Read(s, n, "Tag").Word,
                Value = "Add",
            };
        });
        Act<RemoveGraphsByTagFromCharacterNode>((g, s, n) => Do(ActionKind.ChangeDialogue, n) with
        {
            Who = g.Who(s, n.character, Name<RemoveGraphsByTagFromCharacterNode>()),
            Name = g.Read(s, n, "Tag").Word,
            From = g.Read(s, n, "Tag").Source,
            Value = "Remove",
        });
    }
}

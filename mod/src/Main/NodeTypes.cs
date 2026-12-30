using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Nodes;
using Ardenfall.Quest;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using ArdenfallCompendium.Contract;
using FlowCanvas.Nodes;
using Game.Scripts.Internal.Dialog.Nodes;
using GameNode = NodeCanvas.Framework.Node;
using Object = UnityEngine.Object;

// The authors kept using nodes that the game has marked as obsolete.
#pragma warning disable CS0612, CS0618

namespace ArdenfallCompendium.Reading;

/// <summary>The nodes that the released Demo does not have.</summary>
internal static partial class NodeTypes
{
    static partial void AddOwn()
    {
        AddOwnConversation();
        AddOwnValues();
        AddOwnTriggers();
        AddOwnActions();
        Passes.Add(GraphReader.ClassName(typeof(SetCharacterDialogLookAtPosition)), "gaze");
        Passes.Add(GraphReader.ClassName(typeof(PlayMusicNode)), "music");
        AddNotYetUsed();
    }

    /// <summary>
    /// The build 0.8.3.22 brought small tasks that people give again and again, and quests that are written as code
    /// instead of as a graph. Only a conversation for testing uses the first, and nothing uses the second.
    /// </summary>
    private static void AddNotYetUsed()
    {
        foreach (var type in new[]
                 {
                     typeof(RollMiniQuestNode), typeof(HasMiniQuestNode), typeof(MiniQuestReadyNode),
                     typeof(CompleteMiniQuestNode), typeof(MiniQuestsCompletedNode),
                 })
            NotYetUsed.Add(GraphReader.ClassName(type), "gives, checks or ends a mini quest");
        foreach (var type in new[] { typeof(QuestScriptNode), typeof(QuestScriptCondition), typeof(QuestScriptAction) })
            NotYetUsed.Add(GraphReader.ClassName(type), "calls the code of a quest");
    }

    private static void AddOwnConversation()
    {
        Add<RumorGreetingFlowNode>(
            (g, s, n, node) =>
            {
                var greeting = g.Greeting(s, n, node);
                return greeting with
                {
                    Condition = Logic.All(new[] { greeting.Condition, GraphReader.SpeakableRumour(n) }, node.GameClass),
                    Lines = Array.Empty<string>(),
                    Actions = new[] { TellRumour(n) },
                };
            },
            starts: true);
        Add<SpeakDialogRumor>((_, _, n, node) => node with { Role = NodeRole.Speech, Actions = new[] { TellRumour(n) } });
        Add<FinishDialogFlowNode>((_, _, n, node) => node with { Role = NodeRole.End, ClosesConversation = n.closeDialog });

        static Contract.Action TellRumour(GameNode node) => Do(ActionKind.TellRumour, node) with
        {
            Who = Blank.Speaker,
            From = GraphReader.SpeakableRumour(node),
        };
    }

    private static void AddOwnValues()
    {
        Value<DumbCheck>((_, _, n, _) => Of(CheckKind.Stat, n) with
        {
            Who = Blank.Player,
            Names = new[] { CoreStats.intelligence },
            Comparison = "LessOrEqualTo",
            Amount = n.maxIntelligence,
        });
        Value<HasDialogRumor>((_, _, n, _) => GraphReader.SpeakableRumour(n));
        Value<CheckRumorNode>((g, _, n, _) => Of(CheckKind.Rumour, n) with
        {
            Subjects = g.Needed(n.rumor, "CheckRumorNode.rumor"),
        });
        Value<GetBountyNode>((g, s, n, p) => Of(CheckKind.Bounty, n) with
        {
            Name = p,
            ComparedWith = g.Read(s, n, ThisGame.BountyPort).Source,
            Subjects = GraphReader.One(g.Reference(g.Read(s, n, ThisGame.BountyPort).Fixed as UnityEngine.Object, "GetBountyNode")),
        });
        Value<EditorCheck>((_, _, n, _) => Of(CheckKind.Never, n));
        Value<DebugToolCheck>((_, _, n, _) => Of(CheckKind.Program, n) with { Name = "enableDebugTools" });
        Value<CheckRecipeUnlockedNode>((g, _, n, _) => Of(CheckKind.RecipeLearned, n) with
        {
            Subjects = g.Needed(n.recipe, "CheckRecipeUnlockedNode.recipe"),
        });
        Value<GetRecipeUnlockedCountNode>((_, _, n, _) => Of(CheckKind.RecipeLearned, n) with
        {
            Names = new[] { n.includePotions ? "Potions" : null, n.includeFood ? "Food" : null }.OfType<string>().ToList(),
        });
        Value<CharacterDataCheck>((g, s, n, _) => Of(CheckKind.Character, n) with
        {
            Who = g.Person(s, GraphReader.FirstOf(n)),
            Subjects = g.References(n.filter.whitelistCharacterDatas, Name<CharacterDataCheck>()),
            Names = g.References(n.filter.blacklistCharacterDatas, Name<CharacterDataCheck>()).Select(r => "!" + r.Id).ToList(),
        });
        Value<GetCharacterGroupCharacterCount>((g, _, n, p) => Of(CheckKind.CharacterGroup, n) with
        {
            QuestPart = g.Part(n.characterGroupObject, Name<GetCharacterGroupCharacterCount>()),
            Name = p,
        });
        Value<CheckLockedNode>((g, _, n, _) => g.Locked(n, n.staticReference, "Locked"));
        Value<CheckDoorState>((g, _, n, p) => g.Locked(n, n.staticReference, p));
        Value<CheckContainerState>((g, _, n, p) => g.Locked(n, n.staticReference, p));
        Value<GetGlobalValueNode>((g, s, n, _) => Of(CheckKind.GlobalVariable, n) with
        {
            Name = n.inputKey ? g.KeyOf(s, n) : Reading.Values.Text(n.valueId),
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
        Value<FlowScriptNode>((g, s, n, p) => g.Computed(s, n, p) with { Kind = CheckKind.Script, Value = n.Code });
    }

    private static void AddOwnTriggers()
    {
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
        On<OnQuestLoadState>((g, s, n) => Of(CheckKind.QuestCreated, n) with
        {
            QuestPart = g.Part(s, n.quest, Name<OnQuestLoadState>()),
        });
    }

    private static void AddOwnActions()
    {
        Act<SetFactionEnemyNode>((g, s, n) => Do(ActionKind.ChangeFactionEnemy, n) with
        {
            Who = g.Who(s, n.sourceCharacter, Name<SetFactionEnemyNode>()),
            Subjects = g.Needed(n.targetFaction, "SetFactionEnemyNode.targetFaction"),
            Value = n.isEnemy.ToString(),
        });
        Act<SetFactionIsEnemyNode>((g, s, n) => Do(ActionKind.ChangeFactionEnemy, n) with
        {
            Who = g.Who(s, n.sourceCharacter, Name<SetFactionIsEnemyNode>()),
            Subjects = g.Needed(GraphReader.Read(n.faction).Fixed as Object, "SetFactionIsEnemyNode.faction"),
            From = GraphReader.Read(n.faction).Source,
            Value = n.isEnemy.ToString(),
        });
        Act<KnockbackNode>((g, s, n) => Do(ActionKind.Other, n) with
        {
            Name = "Knockback",
            Who = g.Who(s, GraphReader.Reflected<CharacterGraphRef>(n, "character")!, Name<KnockbackNode>()),
            Amount = GraphValue.NumberOf(n.force),
        });
        Act<LockDoorNode>((g, _, n) => Do(ActionKind.ChangeLock, n) with
        {
            QuestPart = g.Part(n.staticReference, Name<LockDoorNode>()),
            Value = n.lockMode.ToString(),
        });
        Act<UnlockDialogLockNode>((_, _, n) => Do(ActionKind.ChangeLock, n) with { Who = Blank.Speaker, Value = "Unlock" });
        Act<TradeListEnabledNode>((g, _, n) => Do(ActionKind.SwitchShopStock, n) with
        {
            Who = n.customShopAsset == null ? Blank.Speaker : null,
            Subjects = GraphReader.One(g.Reference(n.customShopAsset, "TradeListEnabledNode.customShopAsset")),
            Name = Reading.Values.Text(n.tradeListId),
            Value = n.enableTradeList.ToString(),
        });
        Act<ClearBountyNode>((g, s, n) => g.Region(s, n, Do(ActionKind.ChangeBounty, n) with { Value = "Clear" }));
        Act<OnJailRefuse>((g, s, n) => g.Region(s, n, Do(ActionKind.ChangeBounty, n) with
        {
            Value = "RefuseJail",
            Who = Blank.Player,
            Towards = g.Person(s, GraphReader.Input(n, "Witness")),
        }));
        Act<UnlockRecipeNode>((g, _, n) => Do(ActionKind.LearnRecipe, n) with
        {
            Subjects = g.Needed(n.recipe, "UnlockRecipeNode.recipe"),
        });
        Act<UnlockKnowledgeNode>((g, _, n) => Do(ActionKind.UnlockKnowledge, n) with
        {
            Subjects = g.Needed(n.knowledge, "UnlockKnowledgeNode.knowledge"),
        });
        Act<SetRumorActiveNode>((g, _, n) => Do(ActionKind.SwitchRumour, n) with
        {
            Subjects = g.Needed(n.rumor, "SetRumorActiveNode.rumor"),
            Value = n.active.ToString(),
        });
        Act<SetGlobalValueNode>((g, s, n) => g.Fill(
            Do(ActionKind.SetGlobalVariable, n) with
            {
                Name = n.inputKey ? g.KeyOf(s, n) : Reading.Values.Text(n.valueId),
                Operation = "Set",
            },
            g.Read(s, n, "value")));
        Act<RemoveStolenGoods>((g, s, n) => g.Region(s, n, Do(ActionKind.TakeItem, n) with { Who = Blank.Player, Value = "StolenGoods" }));
        Act<MerchantDialogFlowNode>((g, _, n) => Do(ActionKind.OpenShop, n) with
        {
            // Without a shop of its own the node opens the speaker's.
            Who = Blank.Speaker,
            Subjects = GraphReader.One(g.Reference(n.shop, "MerchantDialogFlowNode.shop")),
        });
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
                        Subjects = g.Needed(n.itemList, "AddItemsToContainerNode.itemList"),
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
        Acts<FlowScriptNode>(
            (_, _, n) => new[] { Do(ActionKind.Script, n) with { Value = n.Code } }, GraphReader.HasFlow);
    }
}

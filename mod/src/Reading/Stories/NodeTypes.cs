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
using FlowCanvas;
using FlowCanvas.Macros;
using FlowCanvas.Nodes;
using Game.Scripts.Internal.Dialog.Nodes;
using Game.Scripts.Internal.Nodes;
using GameNode = NodeCanvas.Framework.Node;
using Node = ArdenfallCompendium.Contract.Node;

// The authors kept using nodes that the game has marked as obsolete.
#pragma warning disable CS0612, CS0618

namespace ArdenfallCompendium.Reading;

/// <summary>
/// What each node class of the game does. A class that no table names becomes an unread node and a problem.
/// </summary>
internal static partial class NodeTypes
{
    /// <summary>A node that the export shows.</summary>
    /// <param name="Starts">The game can start here without coming from another node.</param>
    /// <param name="Applies">Some nodes of the class only pass control on.</param>
    public sealed record Step(
        bool Starts, Func<GameNode, bool> Applies, Func<GraphReader, GraphScope, GameNode, Node, Node> Read);

    public static readonly Dictionary<string, Step> Steps = new();

    static NodeTypes()
    {
        AddValues();
        AddConversation();
        AddBranches();
        AddTriggers();
        AddActions();
        AddQuestActions();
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

    private static void Add<TNode>(
        Func<GraphReader, GraphScope, TNode, Node, Node> read, bool starts = false, Func<TNode, bool>? applies = null)
        where TNode : GameNode =>
        Steps.Add(
            Name<TNode>(),
            new Step(
                starts,
                node => applies == null || applies((TNode)node),
                (reader, scope, node, blank) => read(reader, scope, (TNode)node, blank)));

    private static void AddConversation()
    {
        Add<GreetingFlowNode>((g, s, n, node) => g.Greeting(s, n, node), starts: true);
        Add<RefuseToSpeakFlowNode>(
            (g, s, n, node) => node with
            {
                Role = NodeRole.Speech,
                Priority = n.GetImportance(),
                Condition = g.Opening(s, n, "Show RefuseToSpeak"),
                Lines = GraphReader.Lines(GraphReader.Reflected<Statement>(n, "statement")),
                ClosesConversation = !GraphReader.IsFollowed(n),
            },
            starts: true);
        // The game shows a topic for testing only in the editor and in a debug build.
        Add<TopicFlowNode>((g, s, n, node) => g.Topic(s, n, node), starts: true, applies: IsForPlayers);
        Add<GoodbyeFlowNode>((g, s, n, node) => g.Topic(s, n, node), starts: true, applies: IsForPlayers);
        Add<MultiTopicFlowNode>(
            (g, s, n, node) => node with
            {
                Role = NodeRole.Choice,
                Priority = ((ITopicNode)n).Importance,
                Replies = GraphReader.Choices(n).Select(entry => g.Reply(s, n, entry.Choice, entry.Port)).ToList(),
            },
            starts: true);
        Add<MultipleChoiceFlowNode>((g, s, n, node) => node with
        {
            Role = NodeRole.Choice,
            Lines = GraphReader.Reflected<bool>(n, "enableNpcSpeak")
                ? GraphReader.Lines(GraphReader.Reflected<Statement>(n, "npcSpeakStatement"))
                : Array.Empty<string>(),
            Replies = GraphReader.Choices(n).Select(entry => g.Reply(s, n, entry.Choice, entry.Port)).ToList(),
        });
        Add<SpeakFlowNode>((_, _, n, node) => node with
        {
            Role = NodeRole.Speech,
            Lines = GraphReader.Lines(new[] { n.statement }.Concat(n.otherStatements).ToArray()),
        });
        Add<InteractableActionNode>(
            (g, s, n, node) => node with
            {
                Role = NodeRole.Choice,
                Priority = n.importance,
                Replies = new[]
                {
                    GraphReader.BlankReply("On Trigger", n.interactText) with
                    {
                        Condition = g.Truth(s, n, "Enable"),
                    },
                },
            },
            starts: true);
        Add<Finish>((_, _, _, node) => node with { Role = NodeRole.End });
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

        static bool IsForPlayers(TopicFlowNode node) => !GraphReader.Reflected<bool>(node, "isDebugNode");

        static Contract.Action TellRumour(GameNode node) => Do(ActionKind.TellRumour, node) with
        {
            Who = Blank.Speaker,
            From = GraphReader.SpeakableRumour(node),
        };
    }

    private static void Split<TNode>(
        Func<GraphReader, GraphScope, TNode, IEnumerable<Branch>> branches, Func<TNode, bool>? applies = null)
        where TNode : GameNode =>
        Add<TNode>(
            (g, s, n, node) => node with { Role = NodeRole.Branch, Branches = branches(g, s, n).ToList() },
            applies: applies);

    /// <summary>Two outputs, the second for a condition that does not hold.</summary>
    private static Branch[] Two(string yes, Check? condition, string no, string name) => new[]
    {
        new Branch { Port = yes, Condition = Always(condition, name) },
        new Branch { Port = no, Condition = null },
    };

    /// <summary>A branch without a condition stands for the rest, so one that always holds says so.</summary>
    private static Check Always(Check? condition, string name) =>
        condition ?? Blank.Check(CheckKind.Never, name) with { Negated = true };

    private static Branch Else(string port) => new() { Port = port, Condition = null };

    private static Branch Case(string port, Check condition) => new() { Port = port, Condition = condition };

    private static IEnumerable<Branch> Equal<TNode>(int count, string port, GraphReader g, GraphScope s, TNode n, Func<int, GraphValue> value)
        where TNode : GameNode =>
        Enumerable.Range(0, count)
            .Select(index => Case(index.ToString(), g.Compare(g.Read(s, n, port), "EqualTo", value(index), Name<TNode>())))
            .Append(Else("Default"));

    private static IEnumerable<Branch> Even(GameNode node)
    {
        var count = GraphReader.Reflected<int>(node, "_portCount");
        return Enumerable.Range(0, count).Select(index => Case(index.ToString(), Of(CheckKind.Chance, node) with
        {
            Name = "Weight",
            Amount = 1,
        }));
    }

    private static void AddBranches()
    {
        Split<MultiBranchNode>((g, s, n) => Enumerable.Range(0, n.count).Select(index => Case(
                index.ToString(),
                Always(
                    Logic.All(
                        new[]
                        {
                            // `MultiBranchNode.Begin` skips a branch while its connected input is true.
                            GraphReader.Connection(GraphReader.Input(n, index.ToString())) == null
                                ? null
                                : Logic.Not(g.Truth(s, n, index.ToString()), Name<MultiBranchNode>()),
                            g.Task(s, n.conditionTasks[index]),
                        },
                        Name<MultiBranchNode>()),
                    Name<MultiBranchNode>())))
            .Append(Else("Else")));
        Split<Ardenfall.Nodes.SwitchBool>((g, s, n) =>
            Two("True", g.Truth(s, n, "Condition"), "False", Name<Ardenfall.Nodes.SwitchBool>()));
        Split<FlowCanvas.Nodes.SwitchBool>((g, s, n) =>
            Two("True", g.Truth(s, n, "Condition"), "False", Name<FlowCanvas.Nodes.SwitchBool>()));
        Split<Ardenfall.Nodes.SwitchConditionTask>((g, s, n) =>
            Two("True", g.Task(s, (NodeCanvas.Framework.ConditionTask?)((NodeCanvas.Framework.ITaskAssignable)n).task), "False", Name<Ardenfall.Nodes.SwitchConditionTask>()));
        Split<BranchRelationshipNode>((g, s, n) =>
            // The port of the lowest range is called `Vilified`, the range `Despised`.
            new[] { "Honored", "Loved", "Accepted", "Neutral", "Disliked", "Hated", "Vilified" }.Select(port => Case(
                port,
                Of(CheckKind.Relationship, n) with
                {
                    Who = g.Who(s, n.targetCharacter, Name<BranchRelationshipNode>()),
                    Towards = g.Who(s, n.sourceCharacter, Name<BranchRelationshipNode>()),
                    Comparison = "EqualTo",
                    Value = port == "Vilified" ? nameof(RelationshipRange.Despised) : port,
                })));
        Split<SingleBranchQuestStateNode>((g, s, n) => Two(
            "true",
            g.QuestIs(Name<SingleBranchQuestStateNode>(), g.Part(s, n.quest, Name<SingleBranchQuestStateNode>()), n.state.ToString()) with
            {
                Negated = n.invert,
            },
            "false",
            Name<SingleBranchQuestStateNode>()));
        Split<SingleBranchQuestPhaseNode>((g, s, n) => Two(
            "true",
            g.Phases(
                s, Name<SingleBranchQuestPhaseNode>(), new[] { n.questPhaseRef }.Concat(n.otherPhases),
                n.checkQuestState ? n.questState.ToString() : null, n.invert),
            "false",
            Name<SingleBranchQuestPhaseNode>()));
        Split<BranchQuestStateNode>((g, s, n) => new[]
        {
            ("Unstarted", QuestState.unstarted), ("Failed", QuestState.failed), ("Success", QuestState.succeeded),
        }.Select(entry => Case(
            entry.Item1,
            g.QuestIs(Name<BranchQuestStateNode>(), g.Part(s, n.quest, Name<BranchQuestStateNode>()), entry.Item2.ToString())))
        .Append(Else("Started")));
        Split<BranchQuestPhaseNode>((g, s, n) => g.PhaseBranches(s, n));
        Split<SingleUseNode>((_, _, n) => Two("single", Of(CheckKind.Once, n), "otherwise", Name<SingleUseNode>()));
        Split<IsNullBranchNode>((g, s, n) => Two("True", g.IsNull(s, n), "False", Name<IsNullBranchNode>()));
        Split<CharacterGroupDialogBranchNode>((g, _, n) =>
            Enumerable.Range(0, g.QuestObject<CharacterGroupQuestObject>(n.characterGroup)?.characterRecords.Count ?? 0)
                .Select(index => Case($"value_{index}", g.Member(n.characterGroup, Name<CharacterGroupDialogBranchNode>(), $"value_{index}")))
                .Append(Else("else")));
        Split<FlowCanvas.Nodes.Random>((_, _, n) => Even(n));
        Split<SwitchSeededRandom>((_, _, n) => Even(n));
        Split<SwitchProbability>((g, s, n) => Enumerable.Range(0, GraphReader.Reflected<int>(n, "_portCount")).Select(index =>
        {
            var weight = g.Read(s, n, index.ToString());
            return Case(index.ToString(), g.Fill(Of(CheckKind.Chance, n) with { Name = "Weight" }, weight));
        }));
        Split<Chance>((g, s, n) => Two(
            "Out",
            Of(CheckKind.Chance, n) with
            {
                Name = "Percentage",
                Comparison = "LessOrEqualTo",
                Amount = g.Read(s, n, "Percentage").Number,
                ComparedWith = g.Read(s, n, "Percentage").Source,
                Checks = new[] { g.Operand(g.Read(s, n, "Min"), "Min"), g.Operand(g.Read(s, n, "Max"), "Max") },
            },
            "Failure",
            Name<Chance>()));
        Split<SwitchInt>((g, s, n) => Equal(GraphReader.Reflected<int>(n, "_portCount"), "Index", g, s, n, index => GraphValue.Of(index)));
        Split<SwitchString>((g, s, n) => Equal(n.comparisonOutputs.Count, "Value", g, s, n, index => GraphValue.Of(n.comparisonOutputs[index])));
        Steps.Add(GraphReader.ClassName(typeof(SwitchUnityObject<>)), new Step(false, _ => true, (g, s, n, node) =>
        {
            var cases = GraphReader.Reflected<System.Collections.IList>(n, "objectCases")!;
            return node with
            {
                Role = NodeRole.Branch,
                Branches = Equal(cases.Count, "Value", g, s, n, index => GraphValue.Of(cases[index])).ToList(),
            };
        }));

        // The focus also fails when something stands between the camera and the character.
        Split<OverrideDialogFocusNode>(
            (g, s, n) => Two(
                "Out",
                Of(CheckKind.WithinDistance, n) with
                {
                    Who = Blank.Player,
                    Towards = g.Who(s, n.character, Name<OverrideDialogFocusNode>()),
                    Name = "InView",
                    Comparison = n.teleport ? null : "LessOrEqualTo",
                    Amount = n.teleport ? null : GraphValue.NumberOf(AIBalance.Instance.dialogFocusFailDistance),
                },
                "Too Far",
                Name<OverrideDialogFocusNode>()),
            applies: node => GraphReader.IsFollowed(node, "Too Far"));
        Split<GetNearestNavmeshNode>((_, _, n) => Two(
            "Success",
            Of(CheckKind.WithinDistance, n) with
            {
                Name = "WalkableGround",
                Comparison = n.enableMaxDistance ? "LessOrEqualTo" : null,
                Amount = n.enableMaxDistance ? GraphValue.NumberOf(n.maxDistance) : null,
            },
            "Failure",
            Name<GetNearestNavmeshNode>()));
    }

    /// <summary>Nodes that only pass control on, each with what it does instead.</summary>
    public static readonly Dictionary<string, string> Passes = new()
    {
        [GraphReader.ClassName(typeof(RerouteFlow))] = "a bend in a line",
        [GraphReader.ClassName(typeof(Dummy))] = "a bend in a line",
        [GraphReader.ClassName(typeof(SetCharacterDialogLookAtPosition))] = "gaze",
        [GraphReader.ClassName(typeof(PlayMusicNode))] = "music",
        [GraphReader.ClassName(typeof(RelayValueInput<>))] =
            "remembers a value for later in the graph, where its readers are led to the value itself",
        [GraphReader.ClassName(typeof(Split))] = "continues on every output",
        [GraphReader.ClassName(typeof(ForLoop))] = "repeats what follows",
        [GraphReader.ClassName(typeof(ForEach))] = "repeats what follows",
        [GraphReader.ClassName(typeof(ForEach<>))] = "repeats what follows",
        [GraphReader.ClassName(typeof(Break))] = "ends a repetition",
        [GraphReader.ClassName(typeof(Wait))] = "waits",
        [GraphReader.ClassName(typeof(WaitForOneFrame))] = "waits",
        [GraphReader.ClassName(typeof(WaitForFrames))] = "waits",
        [GraphReader.ClassName(typeof(WaitTimeNode))] = "waits",
        [GraphReader.ClassName(typeof(WaitUnscaledTime))] = "waits",
        [GraphReader.ClassName(typeof(LogText))] = "writes to the log",
        [GraphReader.ClassName(typeof(AddJournalEntry))] = "does nothing in this build, `AddJournalEntryNode` replaced it",
        [GraphReader.ClassName(typeof(AddQuestMarker))] = "does nothing in this build",
        [GraphReader.ClassName(typeof(RemoveQuestMarker))] = "does nothing in this build",
        [GraphReader.ClassName(typeof(OverrideDialogFocusLocationNode))] = "moves the camera and hides the name",
        [GraphReader.ClassName(typeof(ClearDialogFocusNode))] = "returns the focus to the speaker",
        [GraphReader.ClassName(typeof(ClearSpeechNode))] = "empties the text box",
        [GraphReader.ClassName(typeof(HideDialogNode))] = "hides the text box",
        [GraphReader.ClassName(typeof(UpdateAutoDialogChecksNode))] = "looks for a greeting again",
        [GraphReader.ClassName(typeof(SetCameraLookatCharacter))] = "camera",
        [GraphReader.ClassName(typeof(SetCameraLookatPosition))] = "camera",
        [GraphReader.ClassName(typeof(SetCameraLookatRotation))] = "camera",
        [GraphReader.ClassName(typeof(SetCameraTransformQuestLocation))] = "camera",
        [GraphReader.ClassName(typeof(StopCameraLookat))] = "camera",
        [GraphReader.ClassName(typeof(PlayCameraKickNode))] = "camera",
        [GraphReader.ClassName(typeof(CancelCameraKickNode))] = "camera",
        [GraphReader.ClassName(typeof(SetCharacterDialogExpression))] = "face",
        [GraphReader.ClassName(typeof(ClearCharacterDialogExpression))] = "face",
        [GraphReader.ClassName(typeof(SetCharacterDialogLookAt))] = "gaze",
        [GraphReader.ClassName(typeof(SetCharacterDialogLookAtMultiple))] = "gaze",
        [GraphReader.ClassName(typeof(ClearCharacterDialogLookat))] = "gaze",
        [GraphReader.ClassName(typeof(SetEyesOpenNode))] = "face",
        [GraphReader.ClassName(typeof(PlayAnimationNode))] = "animation",
        [GraphReader.ClassName(typeof(PlayVFXNode))] = "visual effect",
        [GraphReader.ClassName(typeof(PlaySoundNode))] = "sound",
        [GraphReader.ClassName(typeof(FadeMusicNode))] = "music",
        [GraphReader.ClassName(typeof(FadeScreenNode))] = "screen fade",
        [GraphReader.ClassName(typeof(FadeScreenInAndOutNode))] = "screen fade",
        [GraphReader.ClassName(typeof(ConsequenceNode))] = "shows the sign for a consequence",
        [GraphReader.ClassName(typeof(SetHUDEnabledNode))] = "interface",
        [GraphReader.ClassName(typeof(LockInputNode))] = "input lock",
        [GraphReader.ClassName(typeof(SetTimescaleNode))] = "speed of time",
        [GraphReader.ClassName(typeof(AddTimeSlowdownNode))] = "speed of time",
        [GraphReader.ClassName(typeof(RemoveTimeSlowdownNode))] = "speed of time",
        [GraphReader.ClassName(typeof(AutoSaveNode))] = "saves the game",
        [GraphReader.ClassName(typeof(DisableCullingNode))] = "rendering",
        [GraphReader.ClassName(typeof(DisableWorldStreamingNode))] = "loading",
        [GraphReader.ClassName(typeof(TriggerAnalyticsEventNode))] = "analytics",
        [GraphReader.ClassName(typeof(ShowAdNode))] = "advertises the full game",
        [GraphReader.ClassName(typeof(TryShowConfigAdNode))] = "advertises the full game",
        [GraphReader.ClassName(typeof(MarkTutorialAsSeenNode))] = "keeps a tutorial from showing",
        [GraphReader.ClassName(typeof(MarkTutorialMessageAsSeen))] = "keeps a tutorial from showing",
        [GraphReader.ClassName(typeof(SetPlayerPrefFloatNode))] = "setting of the program",
        [GraphReader.ClassName(typeof(SetPlayerPrefIntNode))] = "setting of the program",
        [GraphReader.ClassName(typeof(SetPlayerPrefStringNode))] = "setting of the program",
        [GraphReader.ClassName(typeof(SetSteamCloudStoreValueNode))] = "setting of the program",
    };

    /// <summary>Classes that have no place in a graph that a player meets, with the reason.</summary>
    public static readonly Dictionary<string, string> Ignored = new()
    {
        [GraphReader.ClassName(typeof(DevNoteNode))] = "a developer's note without ports",
        [GraphReader.ClassName(typeof(ToDoNode))] = "a developer's note without ports",
        [GraphReader.ClassName(typeof(QuestMacroCreator))] = "an editor tool without ports",
        [GraphReader.ClassName(typeof(QuestDebugPointNode))] = "only the debug menu starts it",
        [GraphReader.ClassName(typeof(OnRewardSetGiveNode))] = "`RegisterPorts` throws, so no graph can hold one",
        [GraphReader.ClassName(typeof(SpellEffectTriggerNode))] = "belongs to the graphs of spells",
        [GraphReader.ClassName(typeof(OnStatusEffectStartNode))] = "belongs to the graphs of status effects",
        [GraphReader.ClassName(typeof(OnStatusEffectUpdateNode))] = "belongs to the graphs of status effects",
        [GraphReader.ClassName(typeof(OnStatusEffectEndNode))] = "belongs to the graphs of status effects",
        [GraphReader.ClassName(typeof(CanTriggerRandomEventNode))] = "belongs to the graphs of random events",
        [GraphReader.ClassName(typeof(TriggerRandomEventNode))] = "belongs to the graphs of random events",
        [GraphReader.ClassName(typeof(AttachedReturn<>))] = "belongs to the graphs of random events",
    };

    /// <summary>
    /// Classes of nodes and tasks that the game has and that no conversation or quest for players uses yet, with what
    /// they are for. A graph that holds one still gives an unread node and a problem.
    /// </summary>
    public static readonly Dictionary<string, string> NotYetUsed = new();

    /// <summary>Nodes that lead somewhere else, which `GraphReader` follows itself.</summary>
    public static readonly HashSet<string> Wiring = new(new[]
    {
        typeof(MacroNodeWrapper), typeof(InvokeQuestMacro), typeof(MacroInputNode), typeof(MacroOutputNode), typeof(GoToStatement),
        typeof(GoToLabel), typeof(GoToLastMultipleChoice), typeof(CustomFunctionCall), typeof(CustomFunctionEvent), typeof(Return),
    }.Select(GraphReader.ClassName));
}

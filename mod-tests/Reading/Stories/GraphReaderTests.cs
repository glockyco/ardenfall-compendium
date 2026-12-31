using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Item;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using FlowCanvas;
using FlowCanvas.Macros;
using FlowCanvas.Nodes;
using ParadoxNotion;
using NodeCanvas.Framework;
using NodeCanvas.Tasks.Conditions;
using Xunit;
using static ArdenfallCompendium.Tests.Reading.Stories.GameGraphs;

namespace ArdenfallCompendium.Tests.Reading.Stories;

public sealed class GraphReaderTests
{
    private static MultipleChoiceFlowNode Choice(params Choice[] choices)
    {
        var node = new MultipleChoiceFlowNode();
        Set(node, "availableChoices", choices.ToList());
        return node;
    }

    private static Choice Checked(string text, ChoiceCheck check) =>
        new(new Statement(text)) { enableCheck = true, choiceCheck = check };

    /// <summary>A greeting that leads to the given node, and the row of that node.</summary>
    private static (ArdenfallCompendium.Contract.Node Node, ReadingRun Run) After(FlowNode node, string input)
    {
        var greeting = new GreetingFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, node);
        Flow(greeting, "Out", node, input);
        var (read, run) = Read(graph);
        return (read.Nodes.Single(row => row.Id == 1), run);
    }

    [Fact]
    public void AReplyWithATraitCheckNamesTheTraitAndHidesOnFailure()
    {
        var trait = Asset<TraitType>(Kind.Trait, "trait-1");
        var (node, run) = After(
            Choice(Checked("I know this.", new ChoiceCheck { category = ChoiceCheck.ChoiceCheckCategory.TraitCheck, traitCheck = trait })),
            "input");

        var reply = Assert.Single(node.Replies);
        Assert.Equal(CheckKind.Trait, reply.Check!.Kind);
        Assert.Equal(new[] { new Ref { Kind = Kind.Trait, Id = "trait-1" } }, reply.Check.Subjects);
        Assert.Null(reply.FailurePort);
        Assert.Null(reply.ReputationOnFailure);
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void ACustomStatCheckGivesItsNumberAndItsFailure()
    {
        var stat = Asset<StatType>(Kind.Stat, "stat-1");
        var (node, run) = After(
            Choice(Checked("Listen to me.", new ChoiceCheck
            {
                category = ChoiceCheck.ChoiceCheckCategory.StatCheck,
                statCheck = stat,
                statCheckDifficulty = StatCheck.StatCheckDifficulty.Custom,
                customValue = 37,
                failStatement = new Statement("Um, listen?"),
            })),
            "input");

        var reply = Assert.Single(node.Replies);
        Assert.Equal((37.0, "Custom", "GreaterOrEqualTo"), (reply.Check!.Amount, reply.Check.Value, reply.Check.Comparison));
        Assert.Equal(("0", "0_Fail", "Um, listen?", -25), (reply.Port, reply.FailurePort, reply.FailureText, reply.ReputationOnFailure));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void AStatCheckByDifficultyGivesNoNumber()
    {
        var check = new ChoiceCheck
        {
            category = ChoiceCheck.ChoiceCheckCategory.StatCheck,
            statCheck = Asset<StatType>(Kind.Stat, "stat-2"),
            customValue = 12,
        };
        var (node, _) = After(Choice(Checked("Listen.", check)), "input");

        Assert.Equal((null, "Medium"), (node.Replies[0].Check!.Amount, node.Replies[0].Check!.Value));
    }

    [Theory]
    [InlineData(true, 30)]
    [InlineData(false, -30)]
    public void AReputationChangeKeepsItsSign(bool isPositive, int amount)
    {
        var (node, run) = After(
            new ModifyRelationshipWith
            {
                relationshipAmount = new RelationshipModAmountContainer { amount = RelationshipModAmount.Medium, isPositive = isPositive },
            },
            "input");

        var action = Assert.Single(node.Actions);
        Assert.Equal(ActionKind.ChangeRelationship, action.Kind);
        Assert.Equal((amount, "Medium"), (action.Amount, action.Value));
        Assert.Equal((ParticipantRole.Speaker, ParticipantRole.Player), (action.Who!.Role, action.Towards!.Role));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void ACustomAmountArrivesThroughAConnectedPort()
    {
        var change = new ModifyRelationshipWith
        {
            relationshipAmount = new RelationshipModAmountContainer { amount = RelationshipModAmount.Custom },
        };
        var variable = new GetVariable<int> { value = new BBParameter<int> { name = "favour" } };
        var greeting = new GreetingFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, change, variable);
        Flow(greeting, "Out", change, "input");
        Value<int>(variable, "Value", change, "By Value");

        var (read, run) = Read(graph);

        var action = Assert.Single(read.Nodes.Single(row => row.Id == 1).Actions);
        Assert.Null(action.Amount);
        Assert.Equal((CheckKind.GraphVariable, "favour"), (action.From!.Kind, action.From.Name));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void AJournalEntryNamesTheNumberedLineOfTheQuest()
    {
        var quest = Quest("quest-1");
        var journal = new AddJournalEntryNode();
        Point(journal.journalObject, quest, 4);

        var (node, run) = After(journal, "In");

        var action = Assert.Single(node.Actions);
        Assert.Equal(ActionKind.AddJournalEntry, action.Kind);
        Assert.Equal(("quest-1", 4), (action.QuestPart!.Quest.Id, action.QuestPart.QuestObject));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void AStepOnAPartThatTheQuestLacksDoesNothingAndIsAProblem()
    {
        var journal = new AddJournalEntryNode();
        Point(journal.journalObject, Quest("quest-2"), 9);

        var (node, run) = After(journal, "In");

        Assert.Equal(NodeRole.Action, node.Role);
        Assert.Empty(node.Actions);
        Assert.Equal(ProblemKind.UnresolvedReference, Assert.Single(run.Problems).Kind);
    }

    [Fact]
    public void AStandingWithoutAFactionNeitherChangesNorHolds()
    {
        var greeting = new GreetingFlowNode();
        Set(greeting, "condition", new FactionRelationshipCheckCondition { compareMethod = CompareMethod.LessThan });
        var change = new ModifyFactionRelationshipWith();
        var graph = Graph<DialogFlowGraph>(greeting, change);
        Flow(greeting, "Out", change, "input");

        var (read, run) = Read(graph);

        Assert.Equal(CheckKind.Never, read.Nodes.Single(node => node.Id == 0).Condition!.Kind);
        Assert.Empty(read.Nodes.Single(node => node.Id == 1).Actions);
        Assert.Equal(2, run.Problems.Count(problem => problem.Kind == ProblemKind.UnresolvedReference));
    }

    [Fact]
    public void ACheckForAMissingPhaseStillCountsTheOthers()
    {
        var quest = Quest("quest-4");
        quest.phases.Add(new Ardenfall.Questing.QuestPhase(7));
        var check = new CheckQuestPhaseNode();
        foreach (var (reference, phase) in new[] { (check.questPhaseRef, 3), (new QuestPhaseGraphRef(), 7) })
        {
            Set(reference, "questAsset", quest);
            Set(reference, "questPhaseID", phase);
            System.Enum custom = (System.Enum)System.Enum.Parse(
                typeof(QuestPhaseGraphRef).GetNestedType("QuestRefType", System.Reflection.BindingFlags.NonPublic)!, "Custom");
            Set(reference, "questSelectionType", custom);
            if (phase == 7) check.otherPhases.Add(reference);
        }

        var branch = new MultiBranchNode { count = 1 };
        var greeting = new GreetingFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, branch, check);
        Flow(greeting, "Out", branch, "input");
        Value<bool>(check, "Passes", branch, "0");

        var (read, run) = Read(graph);

        var condition = read.Nodes.Single(row => row.Id == 1).Branches[0].Condition!;
        Assert.Equal((CheckKind.QuestPhase, 7), (condition.Kind, condition.QuestPart!.Phase));
        Assert.Equal(ProblemKind.UnresolvedReference, Assert.Single(run.Problems).Kind);
    }

    [Theory]
    [InlineData(true, 1)]
    [InlineData(false, 0)]
    public void AJumpWithoutATargetIsAProblemOnlyWhereTheTalkReachesIt(bool reached, int problems)
    {
        var greeting = new GreetingFlowNode();
        var jump = new GoToStatement();
        var graph = Graph<DialogFlowGraph>(greeting, jump);
        if (reached) Flow(greeting, "Out", jump, " ");

        var (_, run) = Read(graph);

        Assert.Equal(problems, run.Problems.Count(problem => problem.Kind == ProblemKind.UnresolvedReference));
    }

    [Theory]
    [InlineData(ListCompareMethodUtility.SingleListCompareMethod.contains, false)]
    [InlineData(ListCompareMethodUtility.SingleListCompareMethod.notContains, true)]
    public void AListOfWeathersThatAreGoneHoldsNoWeather(ListCompareMethodUtility.SingleListCompareMethod method, bool holds)
    {
        var run = Run();

        var check = new GraphReader(run, new Ref { Kind = Kind.Dialogue, Id = "dialogue" })
            .Weathers("WeatherCheck", new Ardenfall.Sky.Weather?[] { null }, method);

        Assert.Equal((CheckKind.Never, holds), (check.Kind, check.Negated));
        Assert.Single(run.Problems);
    }

    [Fact]
    public void APersonWhoNoLongerExistsGivesNoReference()
    {
        var run = new ReadingRun(_ => "", _ => "") { IsPerson = id => id == "known" };
        var reader = new GraphReader(run, new Ref { Kind = Kind.Dialogue, Id = "dialogue" });

        var people = new[] { "known", "gone" }
            .Select(id => reader.Person(new Ardenfall.RecordSystem.RecordReference(new Ardenfall.RecordSystem.RecordID(id)), "who"));

        Assert.Equal(new[] { "known", null }, people.Select(person => person.Ref?.Id));
        Assert.Contains("gone", Assert.Single(run.Problems).Detail);
    }

    [Fact]
    public void ARewardSetReachesItsStepAndItsContents()
    {
        var quest = Quest("quest-3");
        var item = Asset<ItemData>(Kind.Item, "item-3");
        quest.rewardSets.Add(new QuestRewardSet(2)
        {
            rewardSetName = "Paid",
            rewardSetType = QuestRewardSet.RewardSetType.Manual,
            questRewards = new List<QuestReward>
            {
                new GoldQuestReward { customGoldAmount = 150 },
                new CharacterRepQuestReward { questObjectId = 4, amount = RelationshipModAmount.High, isPositive = false },
                new ItemsQuestReward { items = new List<CountedItemData> { new(item, 3) }, itemLists = new List<CountedItemListAsset>() },
            },
        });
        var give = new GiveRewardSetNode();
        Set(give.rewardSet, "questAsset", quest);
        Set(give.rewardSet, "questRewardSettID", 2);

        var (node, run) = After(give, "In");
        var read = new QuestReader(run, new Ref { Kind = Kind.Quest, Id = "quest-3" }, quest).Read();

        Assert.Equal(2, Assert.Single(node.Actions).QuestPart!.RewardSet);
        var set = Assert.Single(read.RewardSets);
        Assert.Equal((2, "Manual"), (set.Number, set.Given));
        Assert.Equal(new double?[] { 150, -50, null }, set.Rewards.Select(reward => reward.Amount));
        Assert.Equal(new CountedRef { Ref = new Ref { Kind = Kind.Item, Id = "item-3" }, Count = 3 }, Assert.Single(set.Rewards[2].Items));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void ATopicCombinesItsInputItsTaskAndItsSingleUse()
    {
        var topic = new TopicFlowNode();
        Set(topic, "statement", new Statement("About the mine"));
        Set(topic, "singleUse", true);
        var speak = new SpeakFlowNode();
        Set(topic, "condition", new CheckBoolean
        {
            valueA = new BBParameter<bool> { name = "metBefore" },
            valueB = new BBParameter<bool>(false),
            invert = true,
        });
        var once = new HasInteractedWithNode();
        var graph = Graph<DialogFlowGraph>(topic, speak, once);
        Flow(topic, "output", speak, "input");
        Value<bool>(once, once.GetOutputValuePorts().Single().ID, topic, "Show Topic");

        var (read, run) = Read(graph);

        var node = read.Nodes.Single(row => row.Id == 0);
        var condition = Assert.Single(node.Replies).Condition!;
        Assert.Equal(new[] { CheckKind.All, CheckKind.Once }, condition.Checks.Select(check => check.Kind));
        Assert.Equal(
            new[] { (CheckKind.AlreadySpoken, false), (CheckKind.GraphVariable, true) },
            condition.Checks[0].Checks.Select(check => (check.Kind, check.Negated)));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void ABranchHoldsWhileItsConnectedInputIsFalse()
    {
        var branch = new MultiBranchNode { count = 1 };
        var dead = new IsDeadNode();
        var greeting = new GreetingFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, branch, dead);
        Flow(greeting, "Out", branch, "input");
        Value<bool>(dead, dead.GetOutputValuePorts().Single().ID, branch, "0");

        var (read, _) = Read(graph);

        var branches = read.Nodes.Single(row => row.Id == 1).Branches;
        Assert.Equal((CheckKind.Dead, true), (branches[0].Condition!.Kind, branches[0].Condition!.Negated));
        Assert.Equal(("Else", null), (branches[1].Port, branches[1].Condition));
    }

    [Fact]
    public void TheNameAboveALineFollowsTheFocus()
    {
        var greeting = new GreetingFlowNode();
        var player = new SpeakFlowNode { enableOverrideDialogFocus = true };
        var still = new SpeakFlowNode();
        var back = new SpeakFlowNode { enableOverrideDialogFocus = true, clearOverrideDialogFocus = true };
        var graph = Graph<DialogFlowGraph>(greeting, player, still, back);
        Flow(greeting, "Out", player, "input");
        Flow(player, "output", still, "input");
        Flow(still, "output", back, "input");

        var (read, _) = Read(graph);

        Assert.Equal(
            new[] { ParticipantRole.Speaker, ParticipantRole.Player, ParticipantRole.Player, ParticipantRole.Speaker },
            read.Nodes.OrderBy(node => node.Id).Select(node => Assert.Single(node.Speakers).Role));
    }

    [Fact]
    public void AFunctionReturnsOnlyToTheCallThatEnteredIt()
    {
        var function = new CustomFunctionEvent();
        Set(function, "_UID", "function");
        var inside = new SpeakFlowNode();
        var end = new Return { useReturnValue = false };
        var greeting = new GreetingFlowNode();
        var call = new CustomFunctionCall();
        Set(call, "_sourceOutputUID", "function");
        Set(call, "_sourceFunctionRef", new System.WeakReference<CustomFunctionEvent>(function));
        var after = new SpeakFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, call, after, function, inside, end);
        Flow(greeting, "Out", call, " ");
        Flow(call, " ", after, "input");
        Flow(function, " ", inside, "input");
        Flow(inside, "output", end, " ");

        var (read, _) = Read(graph);

        Assert.Equal(
            new[] { (0, 4), (4, 2) }, read.Edges.Select(edge => (edge.From, edge.To)).OrderBy(edge => edge));
    }

    [Fact]
    public void AMacroStandsInPlaceOfTheNodeThatCallsIt()
    {
        var enter = new DynamicParameterDefinition("In", typeof(Flow));
        var leave = new DynamicParameterDefinition("Out", typeof(Flow));
        var give = new DynamicParameterDefinition("Amount", typeof(int));
        var input = new MacroInputNode();
        var change = new ModifyRelationshipWith
        {
            relationshipAmount = new RelationshipModAmountContainer { amount = RelationshipModAmount.Custom },
        };
        var output = new MacroOutputNode();
        var macro = Alive<Macro>();
        foreach (var map in new[] { "entryActionMap", "exitActionMap", "entryFunctionMap", "exitFunctionMap" })
            Set(macro, map, System.Activator.CreateInstance(typeof(Macro).GetField(map)!.FieldType));
        macro.inputDefinitions = new List<DynamicParameterDefinition> { enter, give };
        macro.outputDefinitions = new List<DynamicParameterDefinition> { leave };
        Fill(macro, input, change, output);
        Flow(input, enter.ID, change, "input");
        Flow(change, "output", output, leave.ID);
        Value<int>(input, give.ID, change, "By Value");

        var wrapper = new MacroNodeWrapper();
        Set(wrapper, "_macro", macro);
        var greeting = new GreetingFlowNode();
        var after = new SpeakFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, wrapper, after);
        ((ValueInput)wrapper.GetInputPort(give.ID)).serializedValue = 7;
        Flow(greeting, "Out", wrapper, enter.ID);
        Flow(wrapper, leave.ID, after, "input");

        var (read, run) = Read(graph);

        var inside = read.Nodes.Single(node => node.Role == NodeRole.Action);
        Assert.Equal(7, Assert.Single(inside.Actions).Amount);
        Assert.Equal(new[] { (0, inside.Id), (inside.Id, 2) }, read.Edges.Select(edge => (edge.From, edge.To)).OrderBy(edge => edge));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void AnEmptyCheckNeitherHidesAReplyNorOpensItsFailure()
    {
        var choice = Choice(Checked("Trust me.", new ChoiceCheck { failStatement = new Statement("Please?") }));
        var greeting = new GreetingFlowNode();
        var graph = Graph<DialogFlowGraph>(greeting, choice, new SpeakFlowNode());
        Flow(greeting, "Out", choice, "input");
        Flow(choice, "0_Fail", (FlowNode)graph.allNodes[2], "input");

        var (read, _) = Read(graph);

        var reply = Assert.Single(read.Nodes.Single(node => node.Id == 1).Replies);
        Assert.Equal((null, null), (reply.Check, reply.FailurePort));
        Assert.DoesNotContain(read.Nodes, node => node.Id == 2);
    }

    [Fact]
    public void ACountOfNoneAsksForAnItemToBeAbsent()
    {
        var item = Asset<NoteItemData>(Kind.Item, "note-1");
        var contains = new ContainsItemNode { items = new List<ContainsItemNode.ItemCheck> { new() { item = item, count = 0 } } };
        var run = Run();

        var check = new GraphReader(run, new Ref { Kind = Kind.Dialogue, Id = "dialogue" }).Items(new GraphScope(null), contains);

        Assert.Equal((CheckKind.Item, true, 1.0), (check.Kind, check.Negated, check.Amount));
        Assert.Empty(run.Problems);
    }

    [Fact]
    public void ANodeWithoutAReaderIsUnreadAndAProblem()
    {
        var greeting = new GreetingFlowNode();
        var unknown = new NewNode();
        var graph = Graph<DialogFlowGraph>(greeting, unknown);
        Flow(greeting, "Out", unknown, "In");

        var (read, run) = Read(graph);

        Assert.Equal(NodeRole.Unread, read.Nodes.Single(node => node.Id == 1).Role);
        Assert.Equal(ProblemKind.UnreadNode, Assert.Single(run.Problems).Kind);
    }

    /// <summary>A class that a later build could bring.</summary>
    private sealed class NewNode : FlowNode
    {
        protected override void RegisterPorts() => AddFlowInput("In", _ => { });
    }

    private static QuestData Quest(string id)
    {
        var quest = Asset<QuestData>(Kind.Quest, id);
        quest.objects = new List<Ardenfall.Questing.QuestObject> { new JournalQuestObject(4) { journalEntry = "I found it." } };
        quest.phases = new List<Ardenfall.Questing.QuestPhase>();
        quest.events = new List<Ardenfall.Questing.QuestEvent>();
        quest.variables = new List<QuestVariable>();
        quest.rewardSets = new List<QuestRewardSet>();
        return quest;
    }

    private static void Point(QuestObjectGraphRef reference, QuestData quest, int number)
    {
        Set(reference, "questAsset", quest);
        Set(reference, "questObjectID", number);
    }
}

using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using Xunit;
using Action = ArdenfallCompendium.Contract.Action;

namespace ArdenfallCompendium.Tests.Export;

public sealed class GraphEntryAreasTests
{
    private const int Trigger = 1;
    private readonly List<Problem> _problems = new();

    [Fact]
    public void AnAreaThatEndsTheGameSaysInWhichBuildAndWhereContinuePutsThePlayer()
    {
        var area = Assert.Single(Read(
            new (string?, int, int)[] { ("On Enter", 1, 2), ("True", 2, 3), (null, 4, 5) },
            Branch(2, ("True", Is("buildProfile", "Demo"))),
            Does(3, ActionKind.Other) with { Name = "Ardenfall.UI.DemoTriggerEndMessage" },
            Waits(4, CheckKind.Message, "Ardenfall.UI.DemoContinuePlayingMessage"),
            Does(5, ActionKind.Teleport) with { Who = Player, QuestPart = Part(8) }));

        Assert.Equal(("q/1", 12.0, true), (area.Id, area.Shapes.Single().Radius, area.Shapes.Single().AnyHeight));
        Assert.Equal(new[] { EntryEffectKind.EndsGame, EntryEffectKind.MovesPlayer }, area.Effects.Select(effect => effect.Kind));
        Assert.All(area.Effects, effect => Assert.Equal("Demo", effect.When!.Value));
        Assert.Equal((null, "Continue"), (area.Effects[0].After, area.Effects[1].After));
        Assert.Equal(80, Assert.Single(area.Effects[1].Targets).X);
    }

    [Fact]
    public void ALaterBranchNeedsTheEarlierOnesToFail()
    {
        var effect = Assert.Single(Assert.Single(Read(
            new (string?, int, int)[] { ("On Discover", 1, 2), ("b", 2, 3) },
            Branch(2, ("a", Is("first", "yes")), ("b", null)),
            Does(3, ActionKind.ShowMessage) with { Value = "Stop!" })).Effects);

        Assert.Equal((EntryMoment.FirstEnter, "Stop!"), (effect.On, effect.Text));
        Assert.Equal(("first", true), (effect.When!.Name, effect.When.Negated));
    }

    [Fact]
    public void AStepThatTwoWaysLeadToNeedsEitherAndOneOpenWayNeedsNothing()
    {
        var branch = Branch(2, ("a", Is("first", "yes")), ("b", Is("second", "yes")));

        var either = Assert.Single(Read(
            new (string?, int, int)[] { ("On Leave", 1, 2), ("a", 2, 3), ("b", 2, 3) }, branch, Does(3, ActionKind.GiveItem)));
        var open = Assert.Single(Read(
            new (string?, int, int)[] { ("On Leave", 1, 2), ("a", 2, 3), ("On Leave", 1, 3) }, branch, Does(3, ActionKind.GiveItem)));

        Assert.Equal(CheckKind.Any, Assert.Single(either.Effects).When!.Kind);
        Assert.Null(Assert.Single(open.Effects).When);
    }

    [Fact]
    public void AnAnswerToAMessageStandsWithWhatItLeadsTo()
    {
        var area = Assert.Single(Read(
            new (string?, int, int)[] { ("On Leave", 1, 2), ("OnCancel", 2, 3), ("OnCancel", 3, 2) },
            Does(2, ActionKind.ShowMessage),
            Does(3, ActionKind.Teleport) with { Who = Player, Value = "PreviousPoint" }));

        Assert.Equal(new[] { null, "OnCancel" }, area.Effects.Select(effect => effect.After));
        Assert.Empty(area.Effects[1].Targets);
    }

    [Fact]
    public void AnEffectThatNobodyKnowsStaysAndIsAProblem()
    {
        var area = Assert.Single(Read(new (string?, int, int)[] { ("On Enter", 1, 2) }, Does(2, ActionKind.Other) with { Name = "Game.NewMessage" }));

        Assert.Equal(EntryEffectKind.Unread, Assert.Single(area.Effects).Kind);
        Assert.Equal(ProblemKind.UnreadNode, Assert.Single(_problems).Kind);
    }

    [Fact]
    public void APlaceThatLeadsToNothingHasNoRow() => Assert.Empty(Read(Array.Empty<(string?, int, int)>()));

    private IReadOnlyList<EntryArea> Read((string? Port, int From, int To)[] edges, params object[] steps)
    {
        var nodes = steps.Select((step, index) => step switch
        {
            Node node => node,
            Action action => Blank(int.Parse(action.GameClass), NodeRole.Action) with { Actions = new[] { action } },
            _ => throw new ArgumentException($"Step {index}"),
        });
        var enter = Blank(Trigger, NodeRole.Trigger) with
        {
            Trigger = Check(CheckKind.AtQuestLocation) with { Who = Player, QuestPart = Part(7) },
        };
        var areas = new GraphEntryAreas(_problems.Add);
        areas.Add(new Quest
        {
            Id = "q",
            Name = null,
            Disabled = false,
            HiddenInJournal = false,
            StartsByItself = false,
            JournalOnStart = null,
            JournalOnSuccess = null,
            JournalOnFailure = null,
            RequiredPeople = Array.Empty<RequiredPerson>(),
            Phases = Array.Empty<QuestPhase>(),
            Variables = Array.Empty<StoredVariable>(),
            Events = Array.Empty<QuestEvent>(),
            RewardSets = Array.Empty<RewardSet>(),
            Objects = new[] { Place(7, 70, 12), Place(8, 80, 0) },
            Graph = new Graph
            {
                Nodes = nodes.Prepend(enter).ToList(),
                Edges = edges.Select(edge => new Edge { Port = edge.Port, From = edge.From, To = edge.To }).ToList(),
                Variables = Array.Empty<StoredVariable>(),
            },
        });
        return areas.Read().ToList();
    }

    private static readonly Participant Player =
        new() { Role = ParticipantRole.Player, Ref = null, Quest = null, QuestObject = null, Name = null };

    private static QuestPart Part(int questObject) => new()
    {
        Quest = new Ref { Kind = Kind.Quest, Id = "q" },
        QuestObject = questObject,
        Phase = null,
        Objective = null,
        RewardSet = null,
        Event = null,
    };

    private static QuestObject Place(int number, double x, double radius) => new()
    {
        Number = number,
        GameClass = "LocationQuestObject",
        Name = null,
        People = Array.Empty<Ref>(),
        Members = null,
        Dialogues = Array.Empty<Ref>(),
        DialogueForm = null,
        Radius = radius,
        AnyHeight = true,
        JournalEntry = null,
        During = null,
        Schedule = null,
        Places = new[]
        {
            new QuestPlace
            {
                ObjectId = null, ObjectName = null, Who = null,
                Position = new Position { Map = new Ref { Kind = Kind.Map, Id = "map" }, Cell = null, X = x, Y = 0, Z = 0 },
            },
        },
    };

    private static Check Check(CheckKind kind) => new()
    {
        Kind = kind,
        Negated = false,
        Comparison = null,
        Who = null,
        Towards = null,
        Subjects = Array.Empty<Ref>(),
        Names = Array.Empty<string>(),
        QuestPart = null,
        Amount = null,
        Value = null,
        Name = null,
        During = null,
        ComparedWith = null,
        Checks = Array.Empty<Check>(),
        GameClass = "Check",
    };

    private static Check Is(string name, string value) =>
        Check(CheckKind.Program) with { Name = name, Comparison = "EqualTo", Value = value };

    private static Node Blank(int id, NodeRole role) => new()
    {
        Id = id,
        Role = role,
        GameClass = "Step",
        Entry = role == NodeRole.Trigger,
        Priority = null,
        Condition = null,
        StartsByItself = false,
        Speakers = Array.Empty<Participant>(),
        Lines = Array.Empty<string>(),
        Replies = Array.Empty<Reply>(),
        Branches = Array.Empty<Branch>(),
        Actions = Array.Empty<Action>(),
        Trigger = null,
        ClosesConversation = false,
    };

    private static Node Waits(int id, CheckKind kind, string name) =>
        Blank(id, NodeRole.Trigger) with { Trigger = Check(kind) with { Name = name } };

    private static Node Branch(int id, params (string Port, Check? Condition)[] branches) => Blank(id, NodeRole.Branch) with
    {
        Branches = branches.Select(branch => new Branch { Port = branch.Port, Condition = branch.Condition }).ToList(),
    };

    // The class of the action stands for the number of its node.
    private static Action Does(int id, ActionKind kind) => new()
    {
        Kind = kind,
        Who = null,
        Towards = null,
        Subjects = Array.Empty<Ref>(),
        QuestPart = null,
        Amount = null,
        Value = null,
        Name = null,
        Operation = null,
        From = null,
        Effect = null,
        GameClass = id.ToString(),
    };
}

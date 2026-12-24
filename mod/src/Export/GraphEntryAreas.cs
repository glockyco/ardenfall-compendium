using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Action = ArdenfallCompendium.Contract.Action;

namespace ArdenfallCompendium.Export;

/// <summary>
/// The places that a quest or dialogue graph watches for the player, with all that follows from entering
/// them. It works on the finished rows, because the graph of one quest can name a place of another.
/// </summary>
public sealed class GraphEntryAreas
{
    /// <summary>The game's message that opens the screen which ends the game.</summary>
    private const string EndMessage = "Ardenfall.UI.DemoTriggerEndMessage";

    /// <summary>What `DemoEndUILayer` sends when the player goes on.</summary>
    private const string ContinueMessage = "Ardenfall.UI.DemoContinuePlayingMessage";

    private const string ContinueAnswer = "Continue";

    private static readonly IReadOnlyDictionary<string, EntryMoment> Ports = new Dictionary<string, EntryMoment>
    {
        ["On Enter"] = EntryMoment.Enter,
        ["On Discover"] = EntryMoment.FirstEnter,
        ["On Leave"] = EntryMoment.Leave,
    };

    private readonly Dictionary<(string Quest, int Number), QuestObject> _objects = new();
    private readonly List<(Ref Owner, Graph Graph)> _graphs = new();
    private readonly Action<Problem> _report;

    public GraphEntryAreas(Action<Problem> report) => _report = report;

    public void Add(Quest quest)
    {
        foreach (var questObject in quest.Objects) _objects[(quest.Id, questObject.Number)] = questObject;
        if (quest.Graph != null) _graphs.Add((new Ref { Kind = Kind.Quest, Id = quest.Id }, quest.Graph));
    }

    public void Add(Dialogue dialogue) =>
        _graphs.Add((new Ref { Kind = Kind.Dialogue, Id = dialogue.Id }, dialogue.Graph));

    /// <summary>One row for each step that waits for the player at a place and leads to something.</summary>
    public IEnumerable<EntryArea> Read()
    {
        foreach (var (owner, graph) in _graphs)
        {
            var waiting = graph.Nodes.Where(node =>
                node.Trigger is { Kind: CheckKind.AtQuestLocation, Who.Role: ParticipantRole.Player });
            foreach (var node in waiting)
            {
                if (Read(owner, graph, node) is { } area) yield return area;
            }
        }
    }

    private EntryArea? Read(Ref owner, Graph graph, Node node)
    {
        var effects = new Walk(this, owner, graph).From(node);
        if (effects.Count == 0) return null;
        var place = Object(node.Trigger!.QuestPart);
        if (place is not { Radius: { } radius, AnyHeight: { } anyHeight } || Places(place) is not [var center])
        {
            Report(ProblemKind.UnresolvedReference, owner, node.GameClass, $"Node {node.Id} waits at a place that does not exist.");
            return null;
        }

        return new EntryArea
        {
            Id = $"{owner.Id}/{node.Id}",
            HasSavedId = true,
            GameClass = node.GameClass.Split('.').Last(),
            Position = center,
            PresentAtStart = true,
            Shapes = new[] { Shapes.Sphere(center, radius, anyHeight) },
            Graph = owner,
            Node = node.Id,
            Effects = effects,
        };
    }

    private QuestObject? Object(QuestPart? part) =>
        part is { QuestObject: { } number } && _objects.TryGetValue((part.Quest.Id, number), out var found) ? found : null;

    private static IReadOnlyList<Position> Places(QuestObject? questObject) =>
        questObject?.Places.Select(place => place.Position).OfType<Position>().ToList() ?? new List<Position>();

    private void Report(ProblemKind kind, Ref owner, string member, string detail) =>
        _report(new Problem { Kind = kind, Owner = owner, Member = member, Detail = detail });

    /// <summary>Follows one graph from a step to all that it leads to.</summary>
    private sealed class Walk
    {
        /// <summary>No graph of the game comes near it. More ways would say nothing that a reader can use.</summary>
        private const int MostWays = 10_000;

        private readonly GraphEntryAreas _areas;
        private readonly Ref _owner;
        private readonly Graph _graph;
        private readonly Dictionary<int, Node> _nodes;
        private readonly ILookup<int, Edge> _edges;

        // The conditions of every way to an effect.
        private readonly List<(EntryEffect Effect, List<Check?> Ways)> _found = new();
        private readonly Dictionary<(int Node, int Action, EntryMoment On, string? After), int> _at = new();
        private int _ways;

        public Walk(GraphEntryAreas areas, Ref owner, Graph graph)
        {
            _areas = areas;
            _owner = owner;
            _graph = graph;
            _nodes = graph.Nodes.ToDictionary(node => node.Id);
            _edges = graph.Edges.ToLookup(edge => edge.From);
        }

        public IReadOnlyList<EntryEffect> From(Node trigger)
        {
            foreach (var edge in _edges[trigger.Id])
            {
                if (edge.Port == null || !Ports.TryGetValue(edge.Port, out var on))
                {
                    _areas.Report(ProblemKind.UnreadNode, _owner, trigger.GameClass, $"Node {trigger.Id} leaves by '{edge.Port}'.");
                    continue;
                }

                Visit(edge.To, on, null, new List<Check>(), new HashSet<int>());
            }

            return _found.Select(found => found.Effect with { When = Logic.Any(found.Ways, found.Effect.GameClass) }).ToList();
        }

        private void Visit(int id, EntryMoment on, string? after, List<Check> conditions, HashSet<int> way)
        {
            if (!way.Add(id)) return;
            if (++_ways > MostWays) throw new InvalidOperationException($"The graph of {_owner.Kind} {_owner.Id} has too many ways.");
            var node = _nodes[id];
            if (node.Role == NodeRole.Unread) Found(node, 0, Blank.EntryEffect(EntryEffectKind.Unread, node.GameClass), on, after, conditions);
            for (var index = 0; index < node.Actions.Count; index++)
            {
                var effect = Effect(node, node.Actions[index]);
                Found(node, index, effect, on, after, conditions);
                if (effect.Kind != EntryEffectKind.EndsGame) continue;
                foreach (var next in _graph.Nodes.Where(next => next.Trigger is { Kind: CheckKind.Message, Name: ContinueMessage }))
                {
                    foreach (var edge in _edges[next.Id]) Visit(edge.To, on, ContinueAnswer, conditions, way);
                }
            }

            var shows = node.Actions.Any(action => action.Kind == ActionKind.ShowMessage);
            foreach (var edge in _edges[id])
            {
                var needs = Needs(node, edge);
                if (needs is { Kind: CheckKind.Never, Negated: false }) continue;
                Visit(
                    edge.To,
                    on,
                    shows && edge.Port != null ? edge.Port : after,
                    needs == null ? conditions : conditions.Append(needs).ToList(),
                    way);
            }

            way.Remove(id);
        }

        private void Found(Node node, int index, EntryEffect effect, EntryMoment on, string? after, List<Check> conditions)
        {
            var key = (node.Id, index, on, after);
            if (!_at.TryGetValue(key, out var at))
            {
                _at.Add(key, at = _found.Count);
                _found.Add((effect with { On = on, After = after, Node = node.Id }, new List<Check?>()));
            }

            _found[at].Ways.Add(Logic.All(conditions.Distinct(), effect.GameClass));
        }

        /// <summary>Where a step that moves several people at once puts the player.</summary>
        private IReadOnlyList<Position> Moved(Action action) =>
            _areas.Object(action.QuestPart)?.Places
                .Where(place => action.Who == null && place.Who?.Role == ParticipantRole.Player)
                .Select(place => place.Position).OfType<Position>().ToList()
            ?? new List<Position>();

        /// <summary>What has to hold for the flow to take an edge. Null when it always does.</summary>
        private static Check? Needs(Node node, Edge edge)
        {
            // The game takes the first branch that passes.
            var before = new List<Check?>();
            foreach (var branch in node.Branches)
            {
                if (branch.Port == edge.Port) return Logic.All(before.Append(branch.Condition), node.GameClass);
                before.Add(Logic.Not(branch.Condition, node.GameClass));
            }

            // Another step with several outputs, such as one that can fail. A message names the answers instead.
            return edge.Port == null || node.Actions.Any(action => action.Kind == ActionKind.ShowMessage)
                ? null
                : Blank.Check(CheckKind.Other, node.GameClass) with { Name = edge.Port };
        }

        private EntryEffect Effect(Node node, Action action)
        {
            var hitsPlayer = action.Who?.Role == ParticipantRole.Player;
            var name = action.GameClass;
            switch (action.Kind)
            {
                case ActionKind.Teleport when hitsPlayer:
                    // A place that the graph works out stands in `From`.
                    var part = action.QuestPart ?? (action.From is { Kind: CheckKind.AtQuestLocation } from ? from.QuestPart : null);
                    return Blank.EntryEffect(EntryEffectKind.MovesPlayer, name) with { Targets = Places(_areas.Object(part)) };
                case ActionKind.Teleport when Moved(action) is { Count: > 0 } places:
                    return Blank.EntryEffect(EntryEffectKind.MovesPlayer, name) with { Targets = places };
                case ActionKind.Travel or ActionKind.Imprison:
                    return Blank.EntryEffect(EntryEffectKind.MovesPlayer, name);
                case ActionKind.ShowMessage:
                    return Blank.EntryEffect(EntryEffectKind.ShowsMessage, name) with { Text = action.Value };
                case ActionKind.ChangeHealth or ActionKind.Kill when hitsPlayer:
                    return Blank.EntryEffect(EntryEffectKind.Harms, name);
                case ActionKind.ApplyEffect when hitsPlayer:
                    return Blank.EntryEffect(EntryEffectKind.AppliesEffect, name) with
                    {
                        Subjects = action.Effect == null ? action.Subjects : new[] { action.Effect.Effect },
                    };
                case ActionKind.Other when action.Name == EndMessage:
                    return Blank.EntryEffect(EntryEffectKind.EndsGame, name);
                case ActionKind.Other or ActionKind.Script:
                    _areas.Report(
                        ProblemKind.UnreadNode, _owner, name, $"Node {node.Id} does something unknown to a player who walks in: {action.Name ?? action.Value}.");
                    return Blank.EntryEffect(EntryEffectKind.Unread, name);
                default:
                    return Blank.EntryEffect(EntryEffectKind.RunsStep, name) with { Subjects = action.Subjects };
            }
        }
    }
}

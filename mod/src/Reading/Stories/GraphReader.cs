using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.Dialog;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Nodes;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using FlowCanvas.Macros;
using FlowCanvas.Nodes;
using GameNode = NodeCanvas.Framework.Node;
using Node = ArdenfallCompendium.Contract.Node;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads one dialogue or quest graph, with the macros in it.</summary>
internal sealed partial class GraphReader
{
    private readonly ReadingRun _run;
    private readonly Ref _owner;
    private readonly List<Vertex> _vertices = new();
    private readonly Dictionary<(GraphScope Scope, GameNode Node, string? Port), Vertex> _byNode = new();
    private readonly List<GraphScope> _scopes = new();
    private readonly List<(int From, string Port, int To)> _links = new();
    private int _nextId;

    public GraphReader(ReadingRun run, Ref owner)
    {
        _run = run;
        _owner = owner;
    }

    /// <summary>A node in one use of its graph. A macro that two nodes call has two of each.</summary>
    /// <param name="Port">Set for a macro's inputs and outputs, which each lead their own way.</param>
    private sealed record Vertex(int Id, GraphScope Scope, GameNode Node, string? Port, NodeTypes.Step? Step, bool Entry);

    public Graph Read(FlowGraph graph)
    {
        var root = new GraphScope(graph);
        _nextId = graph.allNodes.Count == 0 ? 0 : graph.allNodes.Max(node => node.ID) + 1;
        AddVertices(root);
        foreach (var scope in _scopes) LinkConnections(scope);
        LinkReturns();
        LinkToChoices();

        var next = _links.ToLookup(link => link.From, link => link.To);
        var reached = GraphContraction.Reach(next, _vertices.Where(vertex => vertex.Entry).Select(vertex => vertex.Id));
        ReportLooseJumps(reached);
        var published = _vertices.Where(vertex => vertex.Step != null && reached.Contains(vertex.Id)).ToList();
        var speakers = graph is DialogFlowGraph ? Speakers(next) : null;
        var nodes = published.Select(vertex => Read(vertex, speakers)).ToList();
        var edges = GraphContraction.Contract(
            _links.Select(link => new Edge { From = link.From, To = link.To, Port = link.Port }),
            published.Select(vertex => vertex.Id).ToList(),
            _vertices.Where(vertex => vertex.Step == null).Select(vertex => vertex.Id).ToList());
        var named = nodes.Where(node => node.Replies.Count > 0 || node.Branches.Count > 0).Select(node => node.Id);
        var ports = new HashSet<int>(
            published.Where(vertex => FlowOutputs(vertex.Node).Select(output => output.ID)
                    // A macro's node lacks the outputs that follow from a quest, but not what they lead to.
                    .Concat(_links.Where(link => link.From == vertex.Id).Select(link => link.Port))
                    .Distinct().Skip(1).Any())
                .Select(vertex => vertex.Id).Concat(named));
        return new Graph
        {
            Nodes = nodes,
            Edges = edges.Select(edge => ports.Contains(edge.From) ? edge : edge with { Port = null }).Distinct().ToList(),
            Variables = _scopes.SelectMany(scope => Variables(scope.Graph!))
                .GroupBy(variable => variable.Name).Select(group => group.First()).ToList(),
        };
    }

    public static bool HasFlow(GameNode node) =>
        node is FlowNode flow && (flow.GetInputFlowPorts().Any() || flow.GetOutputFlowPorts().Any());

    /// <summary>Whether something leads into the node.</summary>
    public static bool IsEntered(GameNode node) => node.inConnections.OfType<BinderConnection>().Any(IsFlow);

    /// <summary>Whether something follows the node, by one output or by any.</summary>
    public static bool IsFollowed(GameNode node, string? port = null) =>
        node.outConnections.OfType<BinderConnection>()
            .Any(connection => IsFlow(connection) && (port == null || connection.sourcePortID == port));

    private static bool IsFlow(BinderConnection connection) =>
        connection.isActive && connection.bindingType == typeof(Flow) && !Controls.Contains(connection.targetPortID);

    /// <summary>Inputs that steer a node that already runs. They do not continue at its outputs.</summary>
    private static readonly HashSet<string> Controls = new() { "Refresh", "Break", "Cancel", "Reset" };

    private static IEnumerable<FlowOutput> FlowOutputs(GameNode node) => ((FlowNode)node).GetOutputFlowPorts();

    private void AddVertices(GraphScope scope)
    {
        _scopes.Add(scope);
        // A node takes ports from its macro or its quest, which may have loaded after the graph did.
        scope.Graph!.Validate();
        foreach (var node in scope.Graph.allNodes)
        {
            // The first graph keeps its node numbers, which the game saves.
            int Id() => scope.Parent == null ? node.ID : _nextId++;
            switch (node)
            {
                case FlowNode call when ThisGame.IsMacroCall(call):
                    AddMacro(scope, call);
                    continue;
                case MacroOutputNode output:
                    foreach (var port in output.GetInputFlowPorts()) Add(new Vertex(_nextId++, scope, node, port.ID, null, false));
                    continue;
                case MacroInputNode:
                    continue;
            }

            var type = ClassName(node.GetType());
            if (NodeTypes.Ignored.ContainsKey(type)) continue;
            if (NodeTypes.Steps.TryGetValue(type, out var step) && step.Applies(node))
                Add(new Vertex(Id(), scope, node, null, step, step.Starts));
            else if (step != null || NodeTypes.Wiring.Contains(type) || NodeTypes.Passes.ContainsKey(type)
                || NodeTypes.Values.ContainsKey(type) || NodeTypes.Computed.Contains(type))
                Add(new Vertex(Id(), scope, node, null, null, false));
            else if (HasFlow(node))
                Add(new Vertex(Id(), scope, node, null, Unknown, !((FlowNode)node).GetInputFlowPorts().Any()));
        }
    }

    private static readonly NodeTypes.Step Unknown = new(false, _ => true, (reader, _, node, blank) =>
    {
        reader._run.Report(ProblemKind.UnreadNode, reader._owner, blank.GameClass, $"Node {node.ID}");
        return blank;
    });

    private void AddMacro(GraphScope scope, FlowNode wrapper)
    {
        foreach (var port in wrapper.GetInputFlowPorts()) Add(new Vertex(_nextId++, scope, wrapper, port.ID, null, false));
        if (scope.MacroOf(wrapper) is not { } macro)
        {
            _run.Report(
                ProblemKind.UnresolvedReference, _owner, ClassName(wrapper.GetType()),
                "The node names no macro, or one that calls itself.");
            return;
        }

        AddVertices(macro);
    }

    private void Add(Vertex vertex)
    {
        _vertices.Add(vertex);
        _byNode.Add((vertex.Scope, vertex.Node, vertex.Port), vertex);
    }

    private void Link(Vertex from, string port, GraphScope scope, BinderConnection connection)
    {
        // Macros have a vertex for each input, and every other node has one.
        var target = connection.targetNode;
        if (_byNode.TryGetValue((scope, target, null), out var to)
            || _byNode.TryGetValue((scope, target, connection.targetPortID), out to))
            _links.Add((from.Id, port, to.Id));
    }

    private void LinkOutputs(Vertex from, GraphScope scope, GameNode node, string? port = null)
    {
        foreach (var connection in node.outConnections.OfType<BinderConnection>())
        {
            if (IsFlow(connection) && (port == null || connection.sourcePortID == port)
                && !IsUnusedFailure(node, connection.sourcePortID))
                Link(from, connection.sourcePortID, scope, connection);
        }
    }

    /// <summary>
    /// A reply registers its output for a failed check even when the check names nothing. The game then
    /// ignores the check and never takes that output.
    /// </summary>
    private static bool IsUnusedFailure(GameNode node, string port) => node switch
    {
        TopicFlowNode topic => port == "output_fail" && !topic.EnableCheck,
        MultiTopicFlowNode or MultipleChoiceFlowNode => port.EndsWith("_Fail", StringComparison.Ordinal)
            && !Choices(node).Any(entry => entry.Port + "_Fail" == port && entry.Choice.EnableAndValidCheck),
        _ => false,
    };

    /// <summary>The replies of a node with the port of each.</summary>
    public static IEnumerable<(string Port, Choice Choice)> Choices(GameNode node) => node is MultiTopicFlowNode
        ? Reflected<List<Choice>>(node, "choices")!.Select((choice, index) => (index.ToString(), choice))
        : Reflected<List<Choice>>(node, "availableChoices")!
            .Select((choice, index) => ((choice.id != -1 ? choice.id : index).ToString(), choice));

    private void LinkConnections(GraphScope scope)
    {
        foreach (var vertex in _vertices.Where(vertex => vertex.Scope == scope))
        {
            switch (vertex.Node)
            {
                case FlowNode call when ThisGame.IsMacroCall(call):
                    var macro = scope.MacroOf(call);
                    if (macro?.Find<MacroInputNode>() is { } input) LinkOutputs(vertex, macro, input, vertex.Port);
                    break;
                case MacroOutputNode:
                    if (scope.Parent != null) LinkOutputs(vertex, scope.Parent, scope.Wrapper!, vertex.Port);
                    break;
                case GoToStatement or CustomFunctionCall:
                    if (Target(vertex) is { } target) LinkTo(vertex, scope, target);
                    break;
                default:
                    LinkOutputs(vertex, scope, vertex.Node);
                    break;
            }
        }
    }

    /// <summary>Where a jump or a call goes, or null when the flow ends at it.</summary>
    private static GameNode? Target(Vertex vertex) => vertex.Node switch
    {
        GoToStatement jump => jump._targetLabel?.Get(vertex.Scope.Graph),
        CustomFunctionCall call => Function(vertex.Scope, call),
        _ => null,
    };

    private void ReportLooseJumps(IReadOnlyCollection<int> reached)
    {
        foreach (var vertex in _vertices)
        {
            if (vertex.Node is GoToStatement or CustomFunctionCall && reached.Contains(vertex.Id) && Target(vertex) == null)
                _run.Report(ProblemKind.UnresolvedReference, _owner, ClassName(vertex.Node.GetType()), "The jump has no target.");
        }
    }

    private void LinkTo(Vertex from, GraphScope scope, GameNode target)
    {
        if (_byNode.TryGetValue((scope, target, null), out var to)) _links.Add((from.Id, "", to.Id));
    }

    /// <summary>`CustomFunctionCall.sourceFunction` without its cache, which needs a running graph.</summary>
    private static CustomFunctionEvent? Function(GraphScope scope, CustomFunctionCall call)
    {
        var id = Reflected<string>(call, "_sourceOutputUID");
        return scope.Graph!.allNodes.OfType<CustomFunctionEvent>().FirstOrDefault(function => function.UID == id);
    }

    /// <summary>
    /// A call continues when its function comes to a `Return`, and not at all when the function has none.
    /// </summary>
    private void LinkReturns()
    {
        // Within a function another call counts as one step, so its own `Return` belongs to that call alone.
        var calls = _vertices.Where(vertex => vertex.Node is CustomFunctionCall).ToList();
        var isCall = new HashSet<int>(calls.Select(call => call.Id));
        var inside = _links.Where(link => !isCall.Contains(link.From)).Select(link => (link.From, link.To)).ToList();
        foreach (var call in calls)
        {
            foreach (var connection in call.Node.outConnections.OfType<BinderConnection>().Where(IsFlow))
            {
                if (_byNode.TryGetValue((call.Scope, connection.targetNode, null), out var to)
                    || _byNode.TryGetValue((call.Scope, connection.targetNode, connection.targetPortID), out to))
                    inside.Add((call.Id, to.Id));
            }
        }

        var next = inside.ToLookup(link => link.From, link => link.To);
        foreach (var call in calls)
        {
            if (Function(call.Scope, (CustomFunctionCall)call.Node) is not { } function) continue;
            var body = GraphContraction.Reach(next, new[] { _byNode[(call.Scope, function, null)].Id });
            foreach (var end in _vertices.Where(vertex => vertex.Node is Return && body.Contains(vertex.Id)).ToList())
                LinkOutputs(end, call.Scope, call.Node);
        }
    }

    /// <summary>
    /// `MultipleChoiceFlowNode.LastVisitedMultipleChoiceNode` is the last choice that the player came through.
    /// </summary>
    private void LinkToChoices()
    {
        var previous = _links.ToLookup(link => link.To, link => link.From);
        foreach (var jump in _vertices.Where(vertex => vertex.Node is GoToLastMultipleChoice))
        {
            var choices = GraphContraction.NearestBefore(
                previous, jump.Id, id => ById(id).Node is MultipleChoiceFlowNode);
            foreach (var choice in choices) _links.Add((jump.Id, "", choice));
        }
    }

    private Dictionary<int, Vertex>? _byId;

    private Vertex ById(int id) => (_byId ??= _vertices.ToDictionary(vertex => vertex.Id))[id];

    private Node Read(Vertex vertex, IReadOnlyDictionary<int, HashSet<Participant?>>? speakers)
    {
        var blank = new Node
        {
            Id = vertex.Id,
            Role = NodeRole.Unread,
            GameClass = ClassName(vertex.Node.GetType()),
            Entry = vertex.Entry,
            Priority = null,
            Condition = null,
            StartsByItself = false,
            Speakers = Array.Empty<Participant>(),
            Lines = Array.Empty<string>(),
            Replies = Array.Empty<Reply>(),
            Branches = Array.Empty<Branch>(),
            Actions = Array.Empty<Contract.Action>(),
            Trigger = null,
            ClosesConversation = false,
        };
        try
        {
            var node = vertex.Step!.Read(this, vertex.Scope, vertex.Node, blank);
            return node.Role != NodeRole.Speech && node.Lines.Count == 0 || speakers == null
                ? node
                : node with { Speakers = Focus(vertex, speakers[vertex.Id]).OfType<Participant>().ToList() };
        }
        catch (UnresolvedException missing)
        {
            Report(missing, blank.GameClass);
            return blank;
        }
        catch (Exception exception)
        {
            _run.Report(ProblemKind.ReadFailed, _owner, $"{blank.GameClass} {vertex.Node.ID}", exception.ToString());
            return blank;
        }
    }

    /// <summary>
    /// Who is in focus when the flow comes to each vertex. The box shows the name of the one in focus, and
    /// the focus stays until another node moves it. Null stands for a focus on a place, which shows no name.
    /// </summary>
    private IReadOnlyDictionary<int, HashSet<Participant?>> Speakers(ILookup<int, int> next)
    {
        var before = _vertices.ToDictionary(vertex => vertex.Id, _ => new HashSet<Participant?>());
        var pending = new Queue<int>();
        foreach (var vertex in _vertices.Where(vertex => vertex.Entry))
        {
            before[vertex.Id].Add(Blank.Speaker);
            pending.Enqueue(vertex.Id);
        }

        while (pending.Count > 0)
        {
            var id = pending.Dequeue();
            var after = Focus(ById(id), before[id]);
            foreach (var to in next[id])
            {
                var known = before[to].Count;
                before[to].UnionWith(after);
                if (before[to].Count > known) pending.Enqueue(to);
            }
        }

        return before;
    }

    private readonly Dictionary<int, Participant?> _focus = new();

    /// <summary>The focus after a node has moved it.</summary>
    private IEnumerable<Participant?> Focus(Vertex vertex, IEnumerable<Participant?> before)
    {
        switch (vertex.Node)
        {
            case SpeakFlowNode { enableOverrideDialogFocus: true, clearOverrideDialogFocus: true }:
            case ClearDialogFocusNode:
                return new[] { Blank.Speaker };
            case SpeakFlowNode { enableOverrideDialogFocus: true } speak:
                return new[] { To(speak.overrideDialogFocus) };
            case OverrideDialogFocusNode move:
                return new[] { To(move.character) };
            case OverrideDialogFocusLocationNode:
                return new Participant?[] { null };
            default:
                return before;
        }

        Participant? To(CharacterGraphRef reference)
        {
            if (_focus.TryGetValue(vertex.Id, out var known)) return known;
            try
            {
                return _focus[vertex.Id] = Who(vertex.Scope, reference, ClassName(vertex.Node.GetType()));
            }
            catch (UnresolvedException missing)
            {
                Report(missing, ClassName(vertex.Node.GetType()));
                return _focus[vertex.Id] = null;
            }
        }
    }

    private static IEnumerable<StoredVariable> Variables(FlowGraph graph) =>
        graph.localBlackboard.variables.Values.Select(variable => Variable(
            variable.name, variable.varType, variable.GetValueBoxed()));

    public static StoredVariable Variable(string name, Type type, object? value) => new()
    {
        Name = name,
        ValueType = ClassName(type),
        StartValue = value switch
        {
            null => null,
            UnityEngine.Object asset => asset == null ? null : AssetIdentity.Of(asset)?.Id ?? asset.name,
            _ => GraphValue.WordOf(value),
        },
    };
}

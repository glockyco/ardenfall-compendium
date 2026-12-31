using System.Collections.Generic;
using System.Linq;
using Ardenfall.Dialog;
using Ardenfall.Questing;
using FlowCanvas;
using FlowCanvas.Macros;
using GameNode = NodeCanvas.Framework.Node;

namespace ArdenfallCompendium.Reading;

/// <summary>One use of a graph: a graph itself, or a macro in the place where one node calls it.</summary>
/// <remarks>
/// The game sets `Graph.parentGraph` only when it clones a macro to run it, so the authored assets do not
/// know who calls them. The scope keeps that link.
/// </remarks>
internal sealed class GraphScope
{
    private readonly Dictionary<GameNode, GraphScope> _macros = new();

    public GraphScope(FlowGraph? graph, GraphScope? parent = null, FlowNode? wrapper = null)
    {
        Graph = graph;
        Parent = parent;
        Wrapper = wrapper;
    }

    public FlowGraph? Graph { get; }
    public GraphScope? Parent { get; }
    public FlowNode? Wrapper { get; }

    /// <summary>`GraphRef.GetAttachedQuestData`: the quest of the nearest graph that can have one.</summary>
    public QuestData? AttachedQuest => Nearest<IQuestOwnedGraph>()?.AttachedQuest;

    /// <summary>`GraphRef.GetGraphType` with the flag `quest`.</summary>
    public bool KnowsQuest
    {
        get
        {
            // `GraphRef.GetGraphType` takes the flag `quest` away from a plain macro.
            if (Graph is FlowCanvas.Macros.Macro and not QuestMacroAsset) return false;
            var dialogue = Nearest<DialogFlowGraph>();
            return (dialogue != null && dialogue.AttachedQuest != null)
                || Nearest<QuestFlowGraph>() != null
                || Nearest<QuestMacroAsset>() != null;
        }
    }

    public T? Nearest<T>()
        where T : class => Graph as T ?? Parent?.Nearest<T>();

    /// <summary>The scope of a macro that a node calls. Null when the node names none, or one that it is part of.</summary>
    public GraphScope? MacroOf(FlowNode wrapper)
    {
        if (_macros.TryGetValue(wrapper, out var scope)) return scope;
        var macro = ((IMacroNodeWrapper)wrapper).macro;
        if (macro == null || Contains(macro)) return null;
        return _macros[wrapper] = new GraphScope(macro, this, wrapper);
    }

    public bool Contains(FlowGraph graph) =>
        ReferenceEquals(Graph, graph) || (Parent != null && Parent.Contains(graph));

    public T? Find<T>()
        where T : GameNode => Graph?.allNodes.OfType<T>().FirstOrDefault();
}

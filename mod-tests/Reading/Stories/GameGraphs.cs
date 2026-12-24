using System;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using FlowCanvas;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Tests.Reading.Stories;

/// <summary>Real graphs of the game's own node classes, without the engine that normally loads them.</summary>
internal static class GameGraphs
{
    private static int _last;

    private static readonly ConditionalWeakTable<Object, Ref> Known = new();

    /// <summary>An asset with an identity, which the game would take from its lookup table.</summary>
    public static T Asset<T>(Kind kind, string id)
        where T : Object
    {
        var asset = Alive<T>();
        Known.Add(asset, new Ref { Kind = kind, Id = id });
        return asset;
    }

    /// <summary>An object that Unity's own null check accepts as alive.</summary>
    public static T Alive<T>()
        where T : Object
    {
        var asset = (T)RuntimeHelpers.GetUninitializedObject(typeof(T));
        // Unity reads an object's number, by which it compares and hashes, out of native memory.
        typeof(Object).GetField("OffsetOfInstanceIDInCPlusPlusObject", BindingFlags.Static | BindingFlags.NonPublic)!
            .SetValue(null, 0);
        var memory = Marshal.AllocHGlobal(sizeof(int));
        Marshal.WriteInt32(memory, ++_last);
        Set(asset, "m_CachedPtr", memory);
        return asset;
    }

    public static T Graph<T>(params FlowNode[] nodes)
        where T : FlowGraph
    {
        var graph = Alive<T>();
        Fill(graph, nodes);
        return graph;
    }

    public static void Fill(FlowGraph graph, params FlowNode[] nodes)
    {
        Set(graph, "_graphSource", new NodeCanvas.Framework.Internal.GraphSource());
        graph.allNodes.AddRange(nodes);
        for (var index = 0; index < nodes.Length; index++)
        {
            Set(nodes[index], "_graph", graph);
            Set(nodes[index], "_ID", index);
            nodes[index].GatherPorts();
        }
    }

    public static void Flow(FlowNode from, string output, FlowNode to, string input) =>
        Connect(new BinderConnection(), from, output, to, input);

    public static void Value<T>(FlowNode from, string output, FlowNode to, string input) =>
        Connect(new BinderConnection<T>(), from, output, to, input);

    public static ReadingRun Run() => new(
        _ => throw new InvalidOperationException("No sprite expected."),
        _ => throw new InvalidOperationException("No texture expected."))
    {
        Identify = asset => Known.TryGetValue(asset, out var id) ? id : null,
    };

    public static (Graph Graph, ReadingRun Run) Read(FlowGraph graph)
    {
        var run = Run();
        return (new GraphReader(run, new Ref { Kind = Kind.Dialogue, Id = "dialogue" }).Read(graph), run);
    }

    public static void Set(object target, string field, object? value)
    {
        for (var type = target.GetType(); type != null; type = type.BaseType)
        {
            var info = type.GetField(
                field, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly);
            if (info == null) continue;
            info.SetValue(target, value);
            return;
        }

        throw new MissingFieldException(target.GetType().Name, field);
    }

    private static void Connect(BinderConnection connection, FlowNode from, string output, FlowNode to, string input)
    {
        // The game's own code refuses a port that does not exist, so a test must not name one either.
        if (from.GetOutputPort(output) == null) throw new ArgumentException($"{from.GetType().Name} has no output '{output}'.");
        if (to.GetInputPort(input) == null) throw new ArgumentException($"{to.GetType().Name} has no input '{input}'.");
        Set(connection, "_sourcePortID", output);
        Set(connection, "_targetPortID", input);
        Set(connection, "_sourceNode", from);
        Set(connection, "_targetNode", to);
        from.outConnections.Add(connection);
        to.inConnections.Add(connection);
    }
}

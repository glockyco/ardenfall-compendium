using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Removes the nodes that only pass control on.</summary>
/// <remarks>
/// Each inbound edge of a routing node is joined to each of its outbound edges, so an edge of the result
/// always joins two published nodes. Conversations hold cycles and joins, so the search visits a node once
/// for each source and port and stops at the first published node on a path.
/// </remarks>
public static class GraphContraction
{
    public static IReadOnlyList<Edge> Contract(
        IEnumerable<Edge> authored, IReadOnlyCollection<int> published, IReadOnlyCollection<int> routing)
    {
        var outgoing = authored.ToLookup(edge => edge.From);
        var publishedSet = new HashSet<int>(published);
        var routingSet = new HashSet<int>(routing);
        var contracted = new List<Edge>();
        foreach (var source in published)
        {
            // The port belongs to the key, because several replies of one choice often enter the same
            // routing node and each needs its own edge.
            var seen = new HashSet<(int To, string? Port)>();
            var pending = new Queue<Edge>(outgoing[source]);
            while (pending.Count > 0)
            {
                var edge = pending.Dequeue();
                if (!seen.Add((edge.To, edge.Port))) continue;
                if (publishedSet.Contains(edge.To))
                {
                    contracted.Add(edge);
                    continue;
                }

                if (!routingSet.Contains(edge.To)) continue;
                // The reply or branch is named by the edge that left the source, not by the ones behind it.
                foreach (var next in outgoing[edge.To]) pending.Enqueue(edge with { To = next.To });
            }
        }

        return contracted;
    }

    /// <summary>Everything the edges lead to from the given nodes, with those nodes.</summary>
    public static HashSet<int> Reach(ILookup<int, int> next, IEnumerable<int> from)
    {
        var reached = new HashSet<int>(from);
        var pending = new Queue<int>(reached);
        while (pending.Count > 0)
        {
            foreach (var to in next[pending.Dequeue()])
            {
                if (reached.Add(to)) pending.Enqueue(to);
            }
        }

        return reached;
    }

    /// <summary>The nearest nodes that satisfy the test on the way back from one node.</summary>
    public static IReadOnlyList<int> NearestBefore(ILookup<int, int> previous, int node, Func<int, bool> wanted)
    {
        var found = new List<int>();
        var seen = new HashSet<int> { node };
        var pending = new Queue<int>(seen);
        while (pending.Count > 0)
        {
            foreach (var before in previous[pending.Dequeue()])
            {
                if (!seen.Add(before)) continue;
                if (wanted(before)) found.Add(before);
                else pending.Enqueue(before);
            }
        }

        return found;
    }
}

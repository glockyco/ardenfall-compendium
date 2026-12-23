using System;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Stories;

public sealed class GraphContractionTests
{
    [Fact]
    public void JoinsTwoPublishedNodesThroughAChainOfRouting()
    {
        var edge = Assert.Single(GraphContraction.Contract(new[] { Edge(1, 2), Edge(2, 3), Edge(3, 4) }, new[] { 1, 4 }, new[] { 2, 3 }));

        Assert.Equal((1, 4), (edge.From, edge.To));
    }

    [Fact]
    public void KeepsThePortOfTheEdgeThatLeftTheSource()
    {
        // The port names the reply. The routing node behind it has ports of its own.
        var edge = Assert.Single(GraphContraction.Contract(new[] { Edge(1, 2, "3"), Edge(2, 5, "Out") }, new[] { 1, 5 }, new[] { 2 }));

        Assert.Equal("3", edge.Port);
    }

    [Fact]
    public void EveryReplyThroughOneRoutingNodeKeepsItsEdge()
    {
        var edges = GraphContraction.Contract(
            new[] { Edge(1, 2, "0"), Edge(1, 2, "1"), Edge(2, 5) }, new[] { 1, 5 }, new[] { 2 });

        Assert.Equal(new[] { "0", "1" }, edges.Select(edge => edge.Port));
    }

    [Fact]
    public void KeepsEveryInboundEdgeOfAJoinAndTheEdgesOfALoop()
    {
        var edges = GraphContraction.Contract(
            new[] { Edge(1, 3), Edge(2, 3), Edge(3, 1) }, new[] { 1, 2, 3 }, Array.Empty<int>());

        Assert.Equal(3, edges.Count);
    }

    [Fact]
    public void TerminatesOnACycleOfRoutingNodes()
    {
        var edge = Assert.Single(GraphContraction.Contract(
            new[] { Edge(1, 2), Edge(2, 3), Edge(3, 2), Edge(3, 4) }, new[] { 1, 4 }, new[] { 2, 3 }));

        Assert.Equal(4, edge.To);
    }

    [Fact]
    public void DropsAnEdgeIntoANodeThatIsNeitherPublishedNorRouting() =>
        Assert.Empty(GraphContraction.Contract(new[] { Edge(1, 9), Edge(9, 2) }, new[] { 1, 2 }, Array.Empty<int>()));

    [Fact]
    public void AJumpBackFindsTheNearestChoiceOnEachPathAndNoneBehindIt()
    {
        // 1 is a choice behind the choices 2 and 3, which both lead to the jump 5.
        var previous = new[] { (2, 1), (3, 1), (4, 2), (5, 4), (5, 3), (4, 5) }.ToLookup(link => link.Item1, link => link.Item2);

        Assert.Equal(new[] { 2, 3 }, GraphContraction.NearestBefore(previous, 5, node => node <= 3).OrderBy(id => id));
    }

    private static Edge Edge(int from, int to, string? port = null) => new() { From = from, To = to, Port = port };
}

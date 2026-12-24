using Ardenfall.Barks;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Nodes;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal static partial class NodeTypes
{
    static partial void AddOwn()
    {
        Add<FinishDialogFlowNode>((_, _, n, node) => node with
        {
            Role = NodeRole.End,
            ClosesConversation = GraphReader.Reflected<bool>(n, "closeDialog"),
        });
        // In the Demo the speaker is the shop.
        Act<MerchantDialogFlowNode>((_, _, n) => Do(ActionKind.OpenShop, n) with { Who = Blank.Speaker });
        Value<GetBountyNode>((g, _, n, p) => Of(CheckKind.Bounty, n) with
        {
            Name = p,
            Subjects = GraphReader.One(g.Reference(n.faction, "GetBountyNode.faction")),
        });
        foreach (var bark in new[] { typeof(AddBarksNode), typeof(BarkSelectorNode), typeof(FilterBarkAssetNode) })
            Ignored.Add(GraphReader.ClassName(bark), "belongs to the graphs of calls in passing");
    }
}

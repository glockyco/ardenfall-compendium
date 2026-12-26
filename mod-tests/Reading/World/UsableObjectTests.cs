using System.Collections.Generic;
using Ardenfall;
using Ardenfall.AI;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class UsableObjectTests
{
    [Fact]
    public void A_tag_whose_asset_is_gone_does_not_count()
    {
        var (bed, seat) = (GameObjects.Alive<AIObjectTag>(), GameObjects.Alive<AIObjectTag>());

        Assert.Equal(new[] { bed, seat }, UsableObjectReader.TagsOf(With(new List<AIObjectTag?> { bed, null, seat })));
    }

    [Fact]
    public void An_object_can_have_no_tags()
    {
        Assert.Empty(UsableObjectReader.TagsOf(With(new List<AIObjectTag?>())));
        Assert.Empty(UsableObjectReader.TagsOf(With(null)));
    }

    private static AIObjectComponent With(List<AIObjectTag?>? tags)
    {
        var component = GameObjects.Alive<AIObjectComponent>();
        GameObjects.Set(typeof(AIObjectComponent), component, "tags", tags!);
        return component;
    }
}

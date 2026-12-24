using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class SnapshotMembersTests
{
    [Fact]
    public void ListsEveryMemberOfTheContractOnceWithItsRowType()
    {
        var expected = typeof(Snapshot).GetProperties()
            .Select(property => (ExportJson.Name(property.Name), RowType(property.PropertyType)));
        // The Demo writes files of its own into a folder.
        var listed = SnapshotMembers.All.Where(member => !member.Name.Contains('/')).Select(member => (member.Name, member.RowType));

        Assert.Equal(expected.OrderBy(member => member.Item1), listed.OrderBy(member => member.Name));
    }

    [Fact]
    public void TheWalkFeedsExactlyTheMembersWithoutAReader()
    {
        var walked = SceneMembers.All.ToDictionary(
            property => ExportJson.Name(property.Name), property => RowType(property.PropertyType));

        foreach (var (name, rowType) in walked)
            Assert.Equal(rowType, Assert.Single(SnapshotMembers.All, member => member.Name == name).RowType);
        Assert.Empty(SnapshotMembers.All
            .Where(member => member.Source == MemberSource.Scenes)
            .Select(member => member.Name)
            .Except(walked.Keys));
    }

    private static Type RowType(Type type) =>
        type.IsGenericType && type.GetGenericTypeDefinition() is var list
            && (list == typeof(IReadOnlyList<>) || list == typeof(List<>))
            ? type.GetGenericArguments()[0]
            : type;
}

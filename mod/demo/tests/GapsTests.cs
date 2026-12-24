using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Demo;

public sealed class GapsTests
{
    [Fact]
    public void EveryEmptyMemberIsAGapAndEveryGapOfTheSnapshotIsEmpty() => Assert.Equal(
        ThisGame.Gaps.Where(gap => gap.Record == nameof(Snapshot)).Select(gap => gap.Member).OrderBy(name => name),
        SnapshotMembers.All.Where(member => member.Source == MemberSource.Gap).Select(member => member.Name).OrderBy(name => name));

    /// <summary>The Demo lacks everything that the contract lets be null for a gap alone.</summary>
    [Fact]
    public void EveryMemberThatIsNullOnlyForAGapHasOne()
    {
        var marked = typeof(Snapshot).Assembly.GetTypes().SelectMany(type => type.GetProperties())
            .Where(property => property.GetCustomAttribute<NullOnlyForGapAttribute>() != null)
            .Select(property => (property.DeclaringType!.Name, ExportJson.Name(property.Name)));

        Assert.Empty(marked.Except(ThisGame.Gaps.Select(gap => (gap.Record, gap.Member))));
    }

    [Fact]
    public void AGapOfARecordNamesAMemberThatCanBeNull()
    {
        var nullable = new NullabilityInfoContext();
        var records = typeof(Snapshot).Assembly.GetTypes().Where(type => type.Namespace == typeof(Snapshot).Namespace)
            .ToDictionary(type => type.Name);
        Assert.All(
            ThisGame.Gaps.Where(gap => gap.Record != nameof(Snapshot)),
            gap => Assert.Equal(
                NullabilityState.Nullable,
                nullable.Create(records[gap.Record].GetProperties().Single(property => ExportJson.Name(property.Name) == gap.Member))
                    .ReadState));
    }

    [Fact]
    public void EveryDemoRecordHasAFile() => Assert.Equal(
        typeof(ArdenfallCompendium.Demo.DemoValues).GetProperties().Select(property => "demo/" + ExportJson.Name(property.Name)),
        SnapshotMembers.All.Select(member => member.Name).Where(name => name.Contains('/')));
}

using System.Collections.Generic;
using Ardenfall.Item;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Items;

public sealed class BookTextTests
{
    private static readonly NoteItem.NoteContents Contents = new()
    {
        sections = new List<NoteItem.NoteSection>
        {
            new() { textContent = "One<n>", separator = true },
            new() { textContent = "Two<t>three" },
        },
    };

    [Fact]
    public void SectionsJoinWithPageBreaks() =>
        Assert.Equal("One\n<page>Two\n\tthree", BookText.Build(null, Contents));

    [Fact]
    public void TheTextFileReplacesTheSectionsAndLosesItsNotes() =>
        Assert.Equal("Dear #1 friend\nBye", BookText.Build("# note\r\nDear #1 friend\n# note\nBye", Contents));
}

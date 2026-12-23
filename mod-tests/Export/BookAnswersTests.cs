using System.Collections.Generic;
using Ardenfall.Item;
using ArdenfallCompendium.Export.Answers;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class BookAnswersTests
{
    [Fact]
    public void TheGameJoinsSectionsAndSeparatorsStartPages()
    {
        var contents = new NoteItem.NoteContents
        {
            sections = new List<NoteItem.NoteSection>
            {
                new() { textContent = "One<n>line. " },
                new() { textContent = "Same page.", separator = true },
                new() { textContent = "Next page." },
            },
        };

        Assert.Equal(new[] { "One\nline. Same page.", "Next page." }, BookAnswers.Pages(null, contents));
    }
}

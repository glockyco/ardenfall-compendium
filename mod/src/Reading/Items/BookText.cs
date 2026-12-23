using System.Linq;
using System.Text.RegularExpressions;
using Ardenfall.Item;

namespace ArdenfallCompendium.Reading;

public static class BookText
{
    /// <summary>
    /// What `NoteStyle.BuildText` gives to both book windows. The text file wins over the sections, and its
    /// lines that start with `#` are notes of the author.
    /// </summary>
    public static string Build(string? file, NoteItem.NoteContents? contents)
    {
        var text = file != null
            ? Regex.Replace(file, "^#.*(\\r?\\n|$)", "", RegexOptions.Multiline)
            : string.Concat(contents?.sections.Select(section =>
                section.textContent + (section.separator ? "<page>" : "")) ?? Enumerable.Empty<string>());
        return text
            .Replace("<t>", "\n\t")
            .Replace("\\t", "\t")
            .Replace("<n>", "\n")
            .Replace("\\n", "\n");
    }
}

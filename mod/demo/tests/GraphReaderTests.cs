using Ardenfall.RecordSystem;

namespace ArdenfallCompendium.Tests.Reading.Stories;

public sealed partial class GraphReaderTests
{
    private static RecordID RecordIdOf(string id) => new(id, "instances", "characters");
}

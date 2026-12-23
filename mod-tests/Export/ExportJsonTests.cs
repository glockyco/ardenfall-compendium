using System;
using System.IO;
using System.Linq;
using System.Runtime.CompilerServices;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Newtonsoft.Json.Serialization;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

/// <summary>The schema is written by one JSON library and the export by another.</summary>
public sealed class ExportJsonTests
{
    private static readonly JObject Definitions =
        (JObject)JObject.Parse(File.ReadAllText(SchemaPath()))["$defs"]!;

    [Fact]
    public void WritesEveryRecordUnderTheNamesOfTheSchema()
    {
        foreach (var type in ContractTypes().Where(type => !type.IsEnum))
        {
            var contract = (JsonObjectContract)ExportJson.Settings.ContractResolver!.ResolveContract(type);
            Assert.Equal(
                Definitions[type.Name]!["required"]!.Values<string>().OrderBy(name => name, StringComparer.Ordinal),
                contract.Properties.Select(property => property.PropertyName).OrderBy(name => name, StringComparer.Ordinal));
        }
    }

    [Fact]
    public void WritesEveryEnumValueUnderTheNameOfTheSchema()
    {
        foreach (var type in ContractTypes().Where(type => type.IsEnum))
        {
            Assert.Equal(
                Definitions[type.Name]!["enum"]!.Values<string>(),
                Enum.GetValues(type).Cast<object>().Select(value =>
                    JsonConvert.DeserializeObject<string>(JsonConvert.SerializeObject(value, ExportJson.Settings))));
        }
    }

    private static Type[] ContractTypes() =>
        typeof(Snapshot).Assembly.GetTypes().Where(type => Definitions.ContainsKey(type.Name)).ToArray();

    private static string SchemaPath([CallerFilePath] string here = "") =>
        Path.Combine(Path.GetDirectoryName(here)!, "../../contract/generated/snapshot.schema.json");
}

using Newtonsoft.Json;
using Newtonsoft.Json.Converters;
using Newtonsoft.Json.Serialization;

namespace ArdenfallCompendium.Export;

/// <summary>The JSON names of the contract, as `contract/generate` writes them into the schema.</summary>
public static class ExportJson
{
    public static readonly JsonSerializerSettings Settings = new()
    {
        Formatting = Formatting.Indented,
        NullValueHandling = NullValueHandling.Include,
        DateParseHandling = DateParseHandling.None,
        ContractResolver = new DefaultContractResolver { NamingStrategy = new CamelCaseNamingStrategy() },
        Converters = { new StringEnumConverter(new CamelCaseNamingStrategy()) },
    };

    private static readonly CamelCaseNamingStrategy Names = new();

    public static JsonSerializer Serializer() => JsonSerializer.Create(Settings);

    /// <summary>The name of a member in the schema, which is also the name of its file.</summary>
    public static string Name(string member) => Names.GetPropertyName(member, false);
}

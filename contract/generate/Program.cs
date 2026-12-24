using System.Reflection;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using ArdenfallCompendium.Contract;

// Writes the JSON Schema and the TypeScript types of the contract records. The contract uses only
// records, enums, lists, strings, numbers and booleans, and anything else stops the generator.
var output = args is [var directory]
    ? directory
    : throw new ArgumentException("usage: generate <output directory>");

var types = new SortedDictionary<string, Type>(StringComparer.Ordinal);
Collect(Root.Type);

var definitions = new JsonObject();
var typescript = new StringBuilder(
    $"// Generated from {Root.Source} by contract/generate. Change the C# records, not this file.\n");
foreach (var (name, type) in types)
{
    definitions[name] = type.IsEnum ? EnumSchema(type) : RecordSchema(type);
    typescript.Append('\n').Append(type.IsEnum ? EnumTypeScript(type) : RecordTypeScript(type));
}

var schema = new JsonObject
{
    ["$schema"] = "https://json-schema.org/draft/2020-12/schema",
    ["$ref"] = $"#/$defs/{Root.Type.Name}",
    ["$defs"] = definitions,
};

var gapsOnly = new JsonObject();
foreach (var (name, type) in types)
{
    var marked = type.IsEnum ? [] : Properties(type).Where(property => property.IsDefined(typeof(NullOnlyForGapAttribute))).ToList();
    if (marked.FirstOrDefault(property => !IsNullable(property)) is { } required)
        throw new NotSupportedException($"{name}.{required.Name} is never null, so a gap cannot name it.");
    if (marked.Count > 0) gapsOnly[name] = new JsonArray([.. marked.Select(property => JsonValue.Create(Camel(property.Name)))]);
}

Directory.CreateDirectory(output);
var options = new JsonSerializerOptions
{
    WriteIndented = true,
    Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
};
File.WriteAllText(Path.Combine(output, Root.File + ".schema.json"), schema.ToJsonString(options) + "\n");
File.WriteAllText(Path.Combine(output, Root.File + ".ts"), typescript.ToString());
if (Root.Type == typeof(Snapshot)) File.WriteAllText(Path.Combine(output, "null-only-for-gaps.json"), gapsOnly.ToJsonString(options) + "\n");

void Collect(Type type)
{
    type = Nullable.GetUnderlyingType(type) ?? type;
    if (ItemType(type) is { } item)
    {
        Collect(item);
        return;
    }

    if (Primitive(type) != null) return;
    if (type.Assembly != typeof(Snapshot).Assembly && type.Assembly != Root.Type.Assembly)
        throw new NotSupportedException($"The contract cannot use {type}.");
    if (!types.TryAdd(type.Name, type)) return;
    if (type.IsEnum) return;
    foreach (var property in Properties(type))
    {
        // The contract carries its own copy of the attribute, because netstandard2.1 has none.
        if (property.CustomAttributes.All(a => a.AttributeType.Name != "RequiredMemberAttribute"))
            throw new NotSupportedException($"{type.Name}.{property.Name} is not required.");
        Collect(property.PropertyType);
    }
}

static IEnumerable<PropertyInfo> Properties(Type type) =>
    type.GetProperties(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
        .OrderBy(property => property.MetadataToken);

static Type? ItemType(Type type) =>
    type.IsGenericType && type.GetGenericTypeDefinition() == typeof(IReadOnlyList<>)
        ? type.GetGenericArguments()[0]
        : null;

static string? Primitive(Type type) =>
    type == typeof(string) ? "string"
    : type == typeof(bool) ? "boolean"
    : type == typeof(int) ? "integer"
    : type == typeof(double) ? "number"
    : null;

static bool IsNullable(PropertyInfo property) =>
    Nullable.GetUnderlyingType(property.PropertyType) != null
    || new NullabilityInfoContext().Create(property).ReadState == NullabilityState.Nullable;

static string Camel(string name) => JsonNamingPolicy.CamelCase.ConvertName(name);

static JsonObject EnumSchema(Type type) =>
    new() { ["enum"] = new JsonArray([.. Enum.GetNames(type).Select(name => JsonValue.Create(Camel(name)))]) };

static JsonObject RecordSchema(Type type)
{
    var properties = new JsonObject();
    var required = new JsonArray();
    foreach (var property in Properties(type))
    {
        var name = Camel(property.Name);
        required.Add(name);
        var value = TypeSchema(property.PropertyType);
        properties[name] = IsNullable(property)
            ? new JsonObject { ["anyOf"] = new JsonArray(value, new JsonObject { ["type"] = "null" }) }
            : value;
    }

    return new JsonObject
    {
        ["type"] = "object",
        ["additionalProperties"] = false,
        ["required"] = required,
        ["properties"] = properties,
    };
}

static JsonObject TypeSchema(Type type)
{
    type = Nullable.GetUnderlyingType(type) ?? type;
    if (ItemType(type) is { } item)
        return new JsonObject { ["type"] = "array", ["items"] = TypeSchema(item) };
    return Primitive(type) is { } primitive
        ? new JsonObject { ["type"] = primitive }
        : new JsonObject { ["$ref"] = $"#/$defs/{type.Name}" };
}

static string EnumTypeScript(Type type) =>
    $"export type {type.Name} =\n{string.Join("\n", Enum.GetNames(type).Select(name => $"  | \"{Camel(name)}\""))};\n";

static string RecordTypeScript(Type type)
{
    var text = new StringBuilder($"export interface {type.Name} {{\n");
    foreach (var property in Properties(type))
    {
        var nullable = IsNullable(property) ? " | null" : "";
        text.Append($"  {Camel(property.Name)}: {TypeScript(property.PropertyType)}{nullable};\n");
    }

    return text.Append("}\n").ToString();
}

static string TypeScript(Type type)
{
    type = Nullable.GetUnderlyingType(type) ?? type;
    if (ItemType(type) is { } item) return $"readonly {TypeScript(item)}[]";
    return Primitive(type) switch
    {
        "integer" => "number",
        { } primitive => primitive,
        null => type.Name,
    };
}

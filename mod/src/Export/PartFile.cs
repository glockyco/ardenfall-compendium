using System;
using System.Collections.Generic;
using System.IO;
using ArdenfallCompendium.Contract;
using Action = System.Action;
using ArdenfallCompendium.Reading;
using Newtonsoft.Json;
using UnityEngine;

namespace ArdenfallCompendium.Export;

/// <summary>Writes the images of a snapshot and says what it wrote.</summary>
public interface IImageFiles
{
    Image Write(Sprite sprite);

    /// <summary>Writes a whole texture, which can be too large to stay in memory.</summary>
    Image Write(Texture2D texture);
}

/// <summary>
/// The file that one step leaves behind: its rows by member, its problems and the images they use. The
/// file appears only when it is complete, so it also says that the step is done.
/// </summary>
/// <remarks>Rows are written as they are read, so no frame has to serialize a whole member.</remarks>
public sealed class PartFile : IDisposable
{
    private readonly PendingFile _file;
    private readonly JsonTextWriter _json;
    private readonly JsonSerializer _serializer = ExportJson.Serializer();
    private readonly SortedDictionary<string, Image> _images = new(StringComparer.Ordinal);

    public PartFile(string path, IImageFiles images)
    {
        _file = AtomicFile.Create(path);
        _json = new JsonTextWriter(new StreamWriter(_file.Stream));
        Run = new ReadingRun(sprite => Listed(images.Write(sprite)), texture => Listed(images.Write(texture)));
        _json.WriteStartObject();
        _json.WritePropertyName("rows");
        _json.WriteStartObject();
    }

    private string Listed(Image image)
    {
        _images[image.Sha256] = image;
        return image.Sha256;
    }

    /// <summary>What the readers of this step report to.</summary>
    public ReadingRun Run { get; }

    public int Rows { get; private set; }

    public void BeginMember(string name)
    {
        _json.WritePropertyName(name);
        _json.WriteStartArray();
    }

    public void Row(object row)
    {
        _serializer.Serialize(_json, row);
        Rows++;
    }

    public void EndMember() => _json.WriteEndArray();

    public void Commit()
    {
        _json.WriteEndObject();
        _json.WritePropertyName("problems");
        _serializer.Serialize(_json, Run.Problems);
        _json.WritePropertyName("images");
        _serializer.Serialize(_json, _images.Values);
        _json.WriteEndObject();
        _json.Flush();
        _file.Commit();
    }

    public void Dispose()
    {
        _file.Dispose();
    }

    /// <summary>Reads a part back. `row` is called with the member and the reader at the start of a row.</summary>
    public static void Read(
        string path, Action<string, JsonTextReader> row, Action<Problem> problem, Action<Image> image)
    {
        using var json = new JsonTextReader(new StreamReader(path)) { DateParseHandling = DateParseHandling.None };
        var serializer = ExportJson.Serializer();
        json.Read();
        while (json.Read() && json.TokenType == JsonToken.PropertyName)
        {
            switch ((string)json.Value!)
            {
                case "rows":
                    json.Read();
                    while (json.Read() && json.TokenType == JsonToken.PropertyName)
                    {
                        var member = (string)json.Value!;
                        Each(json, () => row(member, json));
                    }

                    break;
                case "problems":
                    Each(json, () => problem(serializer.Deserialize<Problem>(json)!));
                    break;
                case "images":
                    Each(json, () => image(serializer.Deserialize<Image>(json)!));
                    break;
                case var other:
                    throw new InvalidDataException($"{path} holds an unknown property '{other}'.");
            }
        }
    }

    private static void Each(JsonTextReader json, Action element)
    {
        json.Read();
        while (json.Read() && json.TokenType != JsonToken.EndArray) element();
    }
}

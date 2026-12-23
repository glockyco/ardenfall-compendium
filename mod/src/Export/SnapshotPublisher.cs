using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using ArdenfallCompendium.Contract;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Joins the parts of a run into one file for each member of the snapshot and publishes them together. It
/// touches files only, never the game, so it runs beside the game's thread.
/// </summary>
public sealed class SnapshotPublisher
{
    private readonly ExportRun _run;
    private readonly IReadOnlyList<SnapshotMember> _members;
    private readonly Dictionary<string, MemberFile> _files = new(StringComparer.Ordinal);
    private readonly List<Problem> _problems = new();

    // A conversation that stands in many cells is read in each and reports the same problems each time.
    private readonly HashSet<Problem> _reported = new();
    private readonly SortedDictionary<string, Image> _images = new(StringComparer.Ordinal);

    // The same conversation reaches the export through a character and through each scene object that
    // speaks it. It stays one row with all its speakers.
    private readonly Dictionary<string, Dialogue> _dialogues = new(StringComparer.Ordinal);
    private readonly List<string> _dialogueOrder = new();

    private SnapshotPublisher(ExportRun run, IReadOnlyList<SnapshotMember> members)
    {
        _run = run;
        _members = members;
    }

    /// <returns>The number of rows for each member that is a list.</returns>
    public static IReadOnlyDictionary<string, int> Publish(
        ExportRun run, IReadOnlyList<SnapshotMember> members, string exportedAt) =>
        new SnapshotPublisher(run, members).Publish(exportedAt);

    private IReadOnlyDictionary<string, int> Publish(string exportedAt)
    {
        RequireEveryStep();
        if (Directory.Exists(_run.PublishedDir))
            throw new ExportRefusal("snapshotExists", $"{_run.PublishedDir} already exists.");

        Dictionary<string, int> counts;
        try
        {
            foreach (var member in _members.Where(member => member.Source != MemberSource.Run))
                _files.Add(member.Name, new MemberFile(FilePath(member.Name), member.IsList));
            foreach (var member in _members.Where(member => member.HasReader))
                Join(_run.PartPath(member));
            foreach (var cell in _run.Record.Scenes.Cells) Join(_run.CellPath(cell));
            WriteDialogues();
            RequireRows();
            counts = _files.ToDictionary(file => file.Key, file => file.Value.Rows, StringComparer.Ordinal);
            foreach (var file in _files.Values) file.Complete();
        }
        finally
        {
            foreach (var file in _files.Values) file.Dispose();
        }

        foreach (var image in _images.Values)
        {
            if (!File.Exists(Path.Combine(_run.StagingDir, image.Path)))
                throw new ExportRefusal("imageMissing", $"Image {image.Path} was reported but not written.");
        }

        WriteOwn(nameof(Snapshot.Images), _images.Values);
        WriteOwn(nameof(Snapshot.Problems), _problems);
        WriteOwn(nameof(Snapshot.Build), _run.Record.Build with { ExportedAt = exportedAt });
        counts[ExportJson.Name(nameof(Snapshot.Images))] = _images.Count;
        counts[ExportJson.Name(nameof(Snapshot.Problems))] = _problems.Count;

        Directory.CreateDirectory(Path.GetDirectoryName(_run.PublishedDir)!);
        Directory.Move(_run.StagingDir, _run.PublishedDir);
        return counts;
    }

    private void RequireEveryStep()
    {
        var missing = _members
            .Where(member => member.HasReader && !File.Exists(_run.PartPath(member)))
            .Select(member => member.Name)
            .Concat(_run.PendingCells().Select(cell => cell.Name))
            .ToList();
        if (missing.Count > 0)
            throw new ExportRefusal("exportIncomplete", $"These steps are not done: {string.Join(", ", missing)}.");
    }

    /// <summary>The game holds rows of every kind, so a member without any was not read.</summary>
    private void RequireRows()
    {
        var empty = _files.Where(file => file.Value.Rows == 0).Select(file => file.Key).ToList();
        if (empty.Count > 0)
            throw new ExportRefusal("memberEmpty", $"No rows were read for: {string.Join(", ", empty)}.");
    }

    private void Join(string path) =>
        PartFile.Read(
            path,
            (name, json) =>
            {
                if (!_files.TryGetValue(name, out var file))
                    throw new InvalidDataException($"{path} holds rows for '{name}', which the snapshot lacks.");
                var row = JObject.Load(json);
                if (name == DialoguesName) Merge(row.ToObject<Dialogue>(ExportJson.Serializer())!);
                else Add(name, file, row);
            },
            problem =>
            {
                if (_reported.Add(problem)) _problems.Add(problem);
            },
            image => _images[image.Sha256] = image);

    private void Merge(Dialogue dialogue)
    {
        if (_dialogues.TryGetValue(dialogue.Id, out var known))
        {
            _dialogues[dialogue.Id] = known with
            {
                Speakers = known.Speakers.Concat(dialogue.Speakers).Distinct().ToList(),
            };
            return;
        }

        _dialogues.Add(dialogue.Id, dialogue);
        _dialogueOrder.Add(dialogue.Id);
    }

    private void WriteDialogues()
    {
        if (_dialogueOrder.Count == 0) return;
        var file = _files[DialoguesName];
        foreach (var id in _dialogueOrder)
            file.Add(JObject.FromObject(_dialogues[id], ExportJson.Serializer()));
    }

    private void Add(string member, MemberFile file, JObject row)
    {
        if (row.TryGetValue("id", out var id) && !file.Ids.Add((string)id!))
        {
            _problems.Add(new Problem
            {
                Kind = ProblemKind.DuplicateIdentity,
                Owner = null,
                Member = member,
                Detail = (string)id!,
            });
        }

        file.Add(row);
    }

    private void WriteOwn(string member, object value) =>
        AtomicFile.WriteAllText(
            FilePath(ExportJson.Name(member)), JsonConvert.SerializeObject(value, ExportJson.Settings));

    private string FilePath(string name) => Path.Combine(_run.StagingDir, name + ".json");

    private static readonly string DialoguesName = ExportJson.Name(nameof(Snapshot.Dialogues));

    /// <summary>The file of one member while rows arrive for it.</summary>
    private sealed class MemberFile : IDisposable
    {
        private readonly PendingFile _file;
        private readonly JsonTextWriter _json;
        private readonly string _path;
        private readonly bool _isList;

        public MemberFile(string path, bool isList)
        {
            _path = path;
            _isList = isList;
            _file = AtomicFile.Create(path);
            _json = new JsonTextWriter(new StreamWriter(_file.Stream)) { Formatting = Formatting.Indented };
            if (isList) _json.WriteStartArray();
        }

        public int Rows { get; private set; }

        public HashSet<string> Ids { get; } = new(StringComparer.Ordinal);

        public void Add(JObject row)
        {
            if (!_isList && Rows > 0) throw new InvalidDataException($"{_path} takes one object, but more were read.");
            row.WriteTo(_json);
            Rows++;
        }

        public void Complete()
        {
            if (_isList) _json.WriteEndArray();
            _json.Flush();
            _file.Commit();
        }

        public void Dispose() => _file.Dispose();
    }
}

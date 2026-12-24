using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using ArdenfallCompendium.Contract;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Joins the parts of a run into one file for each member of the snapshot and publishes them together.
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
    private readonly SceneLinks _links;

    private SnapshotPublisher(ExportRun run, IReadOnlyList<SnapshotMember> members)
    {
        _run = run;
        _members = members;
        _links = new SceneLinks(Report);
    }

    /// <summary>Work for <see cref="FrameSlices"/>.</summary>
    /// <param name="published">Receives the number of rows for each member that is a list.</param>
    public static IEnumerable<object?> Publish(
        ExportRun run,
        IReadOnlyList<SnapshotMember> members,
        string exportedAt,
        Action<IReadOnlyDictionary<string, int>> published) =>
        new SnapshotPublisher(run, members).Publish(exportedAt, published);

    private IEnumerable<object?> Publish(string exportedAt, Action<IReadOnlyDictionary<string, int>> published)
    {
        RequireEveryStep();
        if (Directory.Exists(_run.PublishedDir))
            throw new ExportRefusal("snapshotExists", $"{_run.PublishedDir} already exists.");

        Dictionary<string, int> counts;
        try
        {
            foreach (var member in _members.Where(member => member.Source != MemberSource.Run))
                _files.Add(member.Name, new MemberFile(FilePath(member.Name), member.IsList));
            var read = _members.Where(member => member.HasReader).ToLookup(member => SceneLinks.Completes(member.Name));
            var parts = read[false].Select(_run.PartPath)
                .Concat(_run.Record.Scenes.Cells.Select(_run.CellPath))
                .Concat(read[true].Select(_run.PartPath));
            foreach (var part in parts)
            {
                Join(part);
                yield return null;
            }

            foreach (var id in _dialogueOrder)
            {
                _files[DialoguesName].Add(JObject.FromObject(_dialogues[id], ExportJson.Serializer()));
                yield return null;
            }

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
            yield return null;
        }

        WriteOwn(nameof(Snapshot.Images), _images.Values);
        WriteOwn(nameof(Snapshot.Problems), _problems);
        WriteOwn(nameof(Snapshot.Build), _run.Record.Build with { ExportedAt = exportedAt });
        counts[ExportJson.Name(nameof(Snapshot.Images))] = _images.Count;
        counts[ExportJson.Name(nameof(Snapshot.Problems))] = _problems.Count;

        Directory.CreateDirectory(Path.GetDirectoryName(_run.PublishedDir)!);
        Directory.Move(_run.StagingDir, _run.PublishedDir);
        published(counts);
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

    private void Join(string path) =>
        PartFile.Read(
            path,
            (name, json) =>
            {
                var row = JObject.Load(json);
                if (name == SceneLinks.PartMember) _links.Add(row);
                else if (!_files.TryGetValue(name, out var file))
                    throw new InvalidDataException($"{path} holds rows for '{name}', which the snapshot lacks.");
                else if (name == DialoguesName) Merge(row.ToObject<Dialogue>(ExportJson.Serializer())!);
                else Add(name, file, row);
            },
            Report,
            image => _images[image.Sha256] = image);

    private void Report(Problem problem)
    {
        if (_reported.Add(problem)) _problems.Add(problem);
    }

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

    private void Add(string member, MemberFile file, JObject row)
    {
        if (SceneLinks.Completes(member)) _links.Complete(member, row, _files[ContainersName].Ids);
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
    private static readonly string ContainersName = ExportJson.Name(nameof(Snapshot.Containers));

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

using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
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
    // speaks it. It stays one row with all its speakers. The walk leaves some conversations loaded, so the next
    // export in the same start of the game meets them earlier. Sorting keeps the files equal.
    private readonly SortedDictionary<string, Dialogue> _dialogues = new(StringComparer.Ordinal);
    private readonly SceneLinks _links;

    // Rows of the cells that need the objects of every cell.
    private readonly List<(string Member, JObject Row)> _waiting = new();
    private readonly GraphEntryAreas _entries;

    // Null when the test failed and the snapshot goes out without it.
    private readonly Crossings? _crossings;
    private readonly string _publishedDir;

    private SnapshotPublisher(ExportRun run, IReadOnlyList<SnapshotMember> members, CrossingPlan? crossings, string? crossingsFailure)
    {
        _run = run;
        _members = members;
        _links = new SceneLinks(Report);
        _entries = new GraphEntryAreas(Report);
        _publishedDir = crossings == null ? run.PublishedWithoutCrossingsDir : run.PublishedDir;
        if (crossings != null) _crossings = new Crossings(crossings);
        else
            Report(new Problem
            {
                Kind = ProblemKind.ReadFailed,
                Owner = null,
                Member = nameof(Snapshot.Crossings),
                Detail = $"Nobody tested the crossings: {crossingsFailure}",
            });
    }

    /// <summary>Work for <see cref="FrameSlices"/>.</summary>
    /// <param name="published">Receives the number of rows for each member that is a list.</param>
    public static IEnumerable<object?> Publish(
        ExportRun run,
        IReadOnlyList<SnapshotMember> members,
        CrossingPlan? crossings,
        string? crossingsFailure,
        string exportedAt,
        Action<IReadOnlyDictionary<string, int>> published) =>
        new SnapshotPublisher(run, members, crossings, crossingsFailure).Publish(exportedAt, published);

    private IEnumerable<object?> Publish(string exportedAt, Action<IReadOnlyDictionary<string, int>> published)
    {
        if (Directory.Exists(_publishedDir))
            throw new ExportRefusal("snapshotExists", $"{_publishedDir} already exists.");

        Dictionary<string, int> counts;
        int crossings;
        try
        {
            foreach (var member in _members.Where(member => member.Source != MemberSource.Run))
                _files.Add(member.Name, new MemberFile(FilePath(member.Name), member.IsList, sorted: member.Name == EntryAreasName));
            var read = _members.Where(member => member.HasReader).ToLookup(member => SceneLinks.Completes(member.Name));
            foreach (var part in read[false].Select(_run.PartPath).Concat(_run.Record.Scenes.Cells.Select(_run.CellPath)))
            {
                Join(part, linked: false);
                yield return null;
            }

            foreach (var (member, row) in _waiting)
            {
                Add(member, _files[member], row);
                yield return null;
            }

            _waiting.Clear();
            var parts = read[true].Select(_run.PartPath)
                .Concat(_crossings == null ? Enumerable.Empty<string>() : _run.Record.Scenes.Cells.Select(_run.CrossingPath));
            foreach (var part in parts)
            {
                Join(part, linked: true);
                yield return null;
            }

            foreach (var dialogue in _dialogues.Values)
            {
                _files[DialoguesName].Add(JObject.FromObject(dialogue, ExportJson.Serializer()));
                _entries.Add(dialogue);
                yield return null;
            }

            foreach (var area in _entries.Read())
            {
                Add(EntryAreasName, _files[EntryAreasName], JObject.FromObject(area, ExportJson.Serializer()));
                yield return null;
            }

            using var ways = new RowFile(FilePath(CrossingsName));
            foreach (var row in _crossings?.Rows() ?? Enumerable.Empty<Crossing>())
            {
                ways.Add(row);
                yield return null;
            }

            ways.Complete();
            crossings = ways.Rows;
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
        WriteOwn(nameof(Snapshot.Problems), _problems
            .OrderBy(problem => problem.Owner?.Kind)
            .ThenBy(problem => problem.Owner?.Id, StringComparer.Ordinal)
            .ThenBy(problem => problem.Member, StringComparer.Ordinal)
            .ThenBy(problem => problem.Detail, StringComparer.Ordinal));
        WriteOwn(nameof(Snapshot.Gaps), ThisGame.Gaps);
        WriteOwn(nameof(Snapshot.Build), _run.Record.Build with { ExportedAt = exportedAt });
        counts[CrossingsName] = crossings;
        counts[ExportJson.Name(nameof(Snapshot.Images))] = _images.Count;
        counts[ExportJson.Name(nameof(Snapshot.Problems))] = _problems.Count;
        counts[ExportJson.Name(nameof(Snapshot.Gaps))] = ThisGame.Gaps.Count;

        Directory.CreateDirectory(Path.GetDirectoryName(_publishedDir)!);
        if (_crossings != null) Directory.Move(_run.StagingDir, _publishedDir);
        else
        {
            foreach (var pause in Copy(_run.StagingDir, _publishedDir)) yield return pause;
        }

        published(counts);
    }

    /// <summary>For a run that stays open and needs its images again.</summary>
    private static IEnumerable<object?> Copy(string from, string to)
    {
        // The folder appears under its name only when it is whole.
        var unfinished = to + ".unfinished";
        if (Directory.Exists(unfinished)) Directory.Delete(unfinished, recursive: true);
        foreach (var file in Directory.GetFiles(from, "*", SearchOption.AllDirectories))
        {
            var target = Path.Combine(unfinished, Path.GetRelativePath(from, file));
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            File.Copy(file, target);
            yield return null;
        }

        Directory.Move(unfinished, to);
    }

    public static void RequireEveryStep(ExportRun run, IReadOnlyList<SnapshotMember> members, bool withCrossings)
    {
        var missing = members
            .Where(member => member.HasReader && !File.Exists(run.PartPath(member)))
            .Select(member => member.Name)
            .Concat(run.PendingCells().Select(cell => cell.Name))
            .Concat(withCrossings ? run.PendingCrossings().Select(cell => $"crossings of {cell.Name}") : Enumerable.Empty<string>())
            .ToList();
        if (missing.Count > 0)
            throw new ExportRefusal("exportIncomplete", $"These steps are not done: {string.Join(", ", missing)}.");
    }

    /// <param name="linked">Whether the objects of every cell are known.</param>
    private void Join(string path, bool linked) =>
        PartFile.Read(
            path,
            (name, json) =>
            {
                if (name == GroundsName)
                {
                    _files[name].Copy(json);
                    return;
                }

                if (name == Crossings.PartMember)
                {
                    _crossings!.Add(Serializer.Deserialize<CrossingFinding>(json)!);
                    return;
                }

                var row = JObject.Load(json);
                if (name == SceneLinks.PartMember) _links.Add(row);
                else if (!_files.TryGetValue(name, out var file))
                    throw new InvalidDataException($"{path} holds rows for '{name}', which the snapshot lacks.");
                else if (name == DialoguesName) Merge(row.ToObject<Dialogue>(ExportJson.Serializer())!);
                else if (!linked && SceneLinks.Completes(name)) _waiting.Add((name, row));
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
        if (member == QuestsName) _entries.Add(row.ToObject<Quest>(ExportJson.Serializer())!);
    }

    private void WriteOwn(string member, object value) =>
        AtomicFile.WriteAllText(
            FilePath(ExportJson.Name(member)), JsonConvert.SerializeObject(value, ExportJson.Settings));

    private string FilePath(string name) => Path.Combine(_run.StagingDir, name + ".json");

    private static readonly JsonSerializer Serializer = ExportJson.Serializer();

    private static readonly string DialoguesName = ExportJson.Name(nameof(Snapshot.Dialogues));
    private static readonly string QuestsName = ExportJson.Name(nameof(Snapshot.Quests));
    private static readonly string EntryAreasName = ExportJson.Name(nameof(Snapshot.EntryAreas));
    private static readonly string GroundsName = ExportJson.Name(nameof(Snapshot.Grounds));
    private static readonly string CrossingsName = ExportJson.Name(nameof(Snapshot.Crossings));
    private static readonly string ContainersName = ExportJson.Name(nameof(Snapshot.Containers));

    /// <summary>A list of very many small rows, with each on a line of its own.</summary>
    private sealed class RowFile : IDisposable
    {
        private readonly PendingFile _file;
        private readonly StreamWriter _text;
        private readonly JsonSerializer _serializer = ExportJson.Serializer();

        public RowFile(string path)
        {
            _file = AtomicFile.Create(path);
            _text = new StreamWriter(_file.Stream);
            _serializer.Formatting = Formatting.None;
        }

        public int Rows { get; private set; }

        public void Add(object row)
        {
            _text.Write(Rows++ == 0 ? "[\n" : ",\n");
            _serializer.Serialize(_text, row);
        }

        public void Complete()
        {
            _text.Write(Rows == 0 ? "[]\n" : "\n]\n");
            _text.Flush();
            _file.Commit();
        }

        public void Dispose() => _file.Dispose();
    }

    /// <summary>The file of one member while rows arrive for it.</summary>
    private sealed class MemberFile : IDisposable
    {
        private readonly PendingFile _file;
        private readonly JsonTextWriter _json;
        private readonly string _path;
        private readonly bool _isList;
        private readonly List<JObject>? _held;

        /// <param name="sorted">For a small member with two sources. Its rows wait here to be sorted by id.</param>
        public MemberFile(string path, bool isList, bool sorted)
        {
            _path = path;
            _isList = isList;
            _held = sorted ? new List<JObject>() : null;
            _file = AtomicFile.Create(path);
            _json = new JsonTextWriter(new StreamWriter(_file.Stream)) { Formatting = Formatting.Indented };
            if (isList) _json.WriteStartArray();
        }

        public int Rows { get; private set; }

        public HashSet<string> Ids { get; } = new(StringComparer.Ordinal);

        public void Add(JObject row)
        {
            if (!_isList && Rows > 0) throw new InvalidDataException($"{_path} takes one object, but more were read.");
            if (_held != null) _held.Add(row);
            else row.WriteTo(_json);
            Rows++;
        }

        /// <summary>
        /// Takes over a row of millions of numbers as it is read, without holding it, and on one line.
        /// </summary>
        public void Copy(JsonReader row)
        {
            _json.Formatting = Formatting.None;
            _json.WriteToken(row, writeChildren: true);
            _json.Formatting = Formatting.Indented;
            Rows++;
        }

        public void Complete()
        {
            foreach (var row in (_held ?? new List<JObject>()).OrderBy(row => (string)row["id"]!, StringComparer.Ordinal))
                row.WriteTo(_json);
            if (_isList) _json.WriteEndArray();
            _json.Flush();
            _file.Commit();
        }

        public void Dispose() => _file.Dispose();
    }
}

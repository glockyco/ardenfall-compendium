using System.IO;

namespace ArdenfallCompendium.Export;

/// <summary>Files that exist only once they are complete.</summary>
public static class AtomicFile
{
    public static void WriteAllText(string path, string contents)
    {
        using var file = Create(path);
        using (var writer = new StreamWriter(file.Stream)) writer.Write(contents);
        file.Commit();
    }

    public static void WriteAllBytes(string path, byte[] contents)
    {
        using var file = Create(path);
        file.Stream.Write(contents, 0, contents.Length);
        file.Commit();
    }

    public static PendingFile Create(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        return new PendingFile(path);
    }
}

/// <summary>A file under a temporary name. It gets its own name on commit and is deleted otherwise.</summary>
public sealed class PendingFile : System.IDisposable
{
    private readonly string _path;
    private readonly string _pending;
    private bool _committed;

    internal PendingFile(string path)
    {
        _path = path;
        _pending = path + ".tmp";
        Stream = File.Create(_pending);
    }

    public FileStream Stream { get; }

    public void Commit()
    {
        Stream.Dispose();
        if (File.Exists(_path)) File.Replace(_pending, _path, null);
        else File.Move(_pending, _path);
        _committed = true;
    }

    public void Dispose()
    {
        Stream.Dispose();
        if (!_committed) File.Delete(_pending);
    }
}

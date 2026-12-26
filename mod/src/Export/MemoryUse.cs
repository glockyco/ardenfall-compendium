using System;
using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.Profiling;

namespace ArdenfallCompendium.Export;

/// <summary>
/// What the game's own books say about its memory, in megabytes. The whole process can need much more, for
/// example in the graphics driver, and only the operating system knows that.
/// </summary>
/// <param name="Unity">What the engine uses.</param>
/// <param name="UnityReserved">What the engine has taken from the system.</param>
/// <param name="Managed">What the code of the game and the mod uses.</param>
/// <param name="ManagedReserved">What that code has taken from the system.</param>
/// <param name="Collections">How often that code's memory has been cleaned since the start.</param>
/// <param name="Frames">Frames since the start. Without a screen the game draws thousands in a second.</param>
public sealed record MemoryUse(
    [property: JsonProperty("unity")] long Unity,
    [property: JsonProperty("unityReserved")] long UnityReserved,
    [property: JsonProperty("managed")] long Managed,
    [property: JsonProperty("managedReserved")] long ManagedReserved,
    [property: JsonProperty("collections")] int Collections,
    [property: JsonProperty("frames")] int Frames)
{
    /// <summary>In megabytes. What a whole export or a run of pictures keeps in use is far below this.</summary>
    public const long MostKept = 4096;

    /// <summary>What the code used before a cleaning. Null when these numbers don't follow one.</summary>
    [JsonProperty("managedBefore", NullValueHandling = NullValueHandling.Ignore)]
    public long? ManagedBefore { get; init; }

    /// <summary>
    /// True once garbage has piled up between two cleanings without a single collection of the game's own. Left out
    /// otherwise.
    /// </summary>
    [JsonProperty("collectorStopped", DefaultValueHandling = DefaultValueHandling.Ignore)]
    public bool CollectorStopped { get; init; }

    /// <summary>How often the mod has cleaned so far, with this time. Null when these numbers don't follow a cleaning.</summary>
    [JsonProperty("cleanings", NullValueHandling = NullValueHandling.Ignore)]
    public int? Cleanings { get; init; }

    /// <summary>In megabytes. The game cleans up long before this much garbage.</summary>
    public const long MuchGarbage = 1024;

    private static MemoryUse? _last;
    private static bool _hasStopped;
    private static int _cleanings;

    /// <summary>Cleans when much garbage has piled up since the last cleaning. Cheap enough for every frame.</summary>
    /// <remarks>Some steps run for minutes, and the garbage of one alone has filled four gigabytes.</remarks>
    public static void CleanWhenGrown()
    {
        if (HasGrown(_last, Megabytes(GC.GetTotalMemory(forceFullCollection: false)))) AfterCleaning();
    }

    /// <param name="last">The use after the last cleaning, or null before the first.</param>
    /// <param name="managed">What the code uses now, in megabytes.</param>
    public static bool HasGrown(MemoryUse? last, long managed) => managed - (last?.Managed ?? 0) > MuchGarbage;

    /// <summary>Cleans the memory of the game's and the mod's code and says what that has changed.</summary>
    /// <remarks>
    /// The game's own collector works in slices of a few milliseconds per frame. During one export it finished
    /// no collection anymore, and the garbage filled gigabytes within minutes. Nobody knows why it stopped, so a
    /// longer slice may not help. A full collection doesn't depend on the slices.
    /// </remarks>
    public static MemoryUse AfterCleaning()
    {
        var before = Now();
        GC.Collect();
        _last = Checked(_last, before, Now());
        _hasStopped |= _last.CollectorStopped;
        return _last with { CollectorStopped = _hasStopped, Cleanings = ++_cleanings };
    }

    /// <summary>Refuses to go on when a cleaning didn't happen or has left too much in use.</summary>
    /// <param name="last">The use after the cleaning before this one, or null for the first.</param>
    public static MemoryUse Checked(MemoryUse? last, MemoryUse before, MemoryUse after)
    {
        if (after.Collections <= before.Collections)
            throw new ExportRefusal("memoryNotCleaned", $"The cleaning did nothing. {after.Collections} collections so far, {after.Managed} MB in use.");
        if (after.Managed > MostKept)
            throw new ExportRefusal("memoryStaysInUse", $"{after.Managed} MB stay in use after a collection, {before.Managed} MB before it.");
        return after with
        {
            ManagedBefore = before.Managed,
            CollectorStopped = last != null && before.Collections == last.Collections && before.Managed - last.Managed > MuchGarbage,
        };
    }

    /// <summary>Only the main thread may ask.</summary>
    public static MemoryUse Now() => new(
        Megabytes(Profiler.GetTotalAllocatedMemoryLong()),
        Megabytes(Profiler.GetTotalReservedMemoryLong()),
        Megabytes(GC.GetTotalMemory(forceFullCollection: false)),
        Megabytes(Profiler.GetMonoHeapSizeLong()),
        GC.CollectionCount(0),
        Time.frameCount);

    private static long Megabytes(long bytes) => bytes / (1024 * 1024);
}

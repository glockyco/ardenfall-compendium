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

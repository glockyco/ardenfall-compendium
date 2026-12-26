using System.Collections;
using UnityEngine;

namespace ArdenfallCompendium.Export;

/// <summary>Holds the frame rate down while the export works in a game without a screen.</summary>
/// <remarks>
/// In batch mode nothing limits the frames, and the game would draw thousands in a second for nobody. The limit
/// doesn't keep the memory small, because an export with it grew to eleven gigabytes too.
/// <see cref="MemoryUse.CleanWhenGrown"/> does that.
/// </remarks>
public static class FrameRate
{
    /// <summary>High enough that waiting for the next frame costs next to nothing.</summary>
    private const int InBatchMode = 200;

    public static IEnumerator Held(IEnumerator work)
    {
        if (!Application.isBatchMode) return work;
        return Limited(work);
    }

    private static IEnumerator Limited(IEnumerator work)
    {
        var before = Application.targetFrameRate;
        Application.targetFrameRate = InBatchMode;
        try
        {
            while (work.MoveNext()) yield return work.Current;
        }
        finally
        {
            Application.targetFrameRate = before;
        }
    }
}

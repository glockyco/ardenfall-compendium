using System.Collections;
using UnityEngine;

namespace ArdenfallCompendium.Export;

/// <summary>Holds the frame rate down while the export works in a game without a screen.</summary>
/// <remarks>
/// In batch mode nothing limits the frames. A full export without this limit took tens of gigabytes until it was
/// stopped, and one with it stayed near five. Nobody has found out what the memory went to. The frames alone
/// don't explain it, because the game draws thousands in a second between the steps, where this limit doesn't
/// hold, and needs no more memory for them.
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

using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading.Tasks;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Runs long work on the game's only thread in slices, so that the game draws and HotRepl answers
/// between them.
/// </summary>
/// <remarks>
/// Work is an iterator that yields wherever it can be interrupted. It continues in the same frame until
/// the slice is used up. It yields <see cref="NextFrame"/> to wait for something that the engine finishes
/// between frames. Its `finally` blocks run on every way out, so they restore what the work changed.
///
/// Files are work for this thread as well. In a pool thread, Mono under Wine loses the error code of a file
/// operation. `File.Exists` is then true for a file that does not exist, and deleting a missing file throws
/// an exception with the message "Success". Code after an `await` runs in a pool thread.
/// </remarks>
public static class FrameSlices
{
    public const int SliceMs = 50;

    public static readonly object NextFrame = new();

    /// <returns>The longest time in milliseconds that the work held the thread.</returns>
    public static Task<long> Run(Action<IEnumerator> startCoroutine, IEnumerable<object?> work)
    {
        var clock = Stopwatch.StartNew();
        return Run(startCoroutine, work, () => clock.ElapsedMilliseconds);
    }

    /// <summary>The same with a clock of its own in milliseconds, so that a test doesn't depend on a busy computer.</summary>
    public static Task<long> Run(
        Action<IEnumerator> startCoroutine, IEnumerable<object?> work, Func<long> now)
    {
        // The awaiting command goes on in a pool thread instead of inside the coroutine.
        var completion = new TaskCompletionSource<long>(TaskCreationOptions.RunContinuationsAsynchronously);
        startCoroutine(Drive(work.GetEnumerator(), completion, now));
        return completion.Task;
    }

    private static IEnumerator Drive(
        IEnumerator<object?> work, TaskCompletionSource<long> completion, Func<long> now)
    {
        var longest = 0L;
        while (true)
        {
            var start = now();
            bool more;
            try
            {
                do
                {
                    more = work.MoveNext();
                }
                while (more && !ReferenceEquals(work.Current, NextFrame) && now() - start < SliceMs);

                if (!more) work.Dispose();
            }
            catch (Exception exception)
            {
                completion.TrySetException(exception);
                yield break;
            }

            longest = Math.Max(longest, now() - start);
            try
            {
                MemoryUse.CleanWhenGrown();
            }
            catch (Exception exception)
            {
                work.Dispose();
                completion.TrySetException(exception);
                yield break;
            }

            if (!more)
            {
                completion.TrySetResult(longest);
                yield break;
            }

            yield return null;
        }
    }
}

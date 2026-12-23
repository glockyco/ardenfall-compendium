using System;
using System.Collections;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using ArdenfallCompendium.Export;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class FrameSlicesTests
{
    [Fact]
    public async Task ShortStepsShareAFrameAndLongOnesDoNot()
    {
        Assert.Equal(0, await Frames(Steps(count: 5, milliseconds: 0)));
        Assert.Equal(3, await Frames(Steps(count: 3, milliseconds: FrameSlices.SliceMs + 10)));
    }

    [Fact]
    public async Task WaitingEndsTheFrameAtOnce()
    {
        static IEnumerable<object?> Work()
        {
            yield return FrameSlices.NextFrame;
            yield return FrameSlices.NextFrame;
        }

        Assert.Equal(2, await Frames(Work()));
    }

    [Fact]
    public async Task WorkThatThrowsCleansUpAndFails()
    {
        var cleaned = false;
        IEnumerable<object?> Work()
        {
            try
            {
                yield return FrameSlices.NextFrame;
                throw new InvalidOperationException("broken");
            }
            finally
            {
                cleaned = true;
            }
        }

        await Assert.ThrowsAsync<InvalidOperationException>(() => Frames(Work()));
        Assert.True(cleaned);
    }

    private static IEnumerable<object?> Steps(int count, int milliseconds)
    {
        for (var step = 0; step < count; step++)
        {
            Thread.Sleep(milliseconds);
            yield return null;
        }
    }

    /// <summary>Runs the work as Unity runs a coroutine and counts the frames it let pass.</summary>
    private static async Task<int> Frames(IEnumerable<object?> work)
    {
        var frames = 0;
        await FrameSlices.Run(routine => { while (routine.MoveNext()) frames++; }, work);
        return frames;
    }
}

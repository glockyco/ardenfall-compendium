using System;
using System.Linq;

namespace ArdenfallCompendium.Photos;

/// <summary>The mean of several pictures of one size, as light and not as the numbers of a file.</summary>
/// <remarks>The sums of four pictures fit into two bytes for each value, which is why there are no more.</remarks>
public sealed class PictureMean
{
    public const int Most = 4;

    private const int Full = ushort.MaxValue / Most;

    private static readonly ushort[] Light = Enumerable.Range(0, 256).Select(value => (ushort)Math.Round(Full * ToLight(value / 255.0))).ToArray();
    private static readonly byte[] Value = Enumerable.Range(0, Full + 1).Select(light => (byte)Math.Round(255 * FromLight((double)light / Full))).ToArray();

    private readonly ushort[] _sums;
    private int _count;

    public PictureMean(int length) => _sums = new ushort[length];

    public void Add(ReadOnlySpan<byte> picture)
    {
        if (picture.Length != _sums.Length) throw new ArgumentException("The pictures differ in size.");
        if (_count == Most) throw new InvalidOperationException($"The mean holds {Most} pictures.");
        _count++;
        for (var index = 0; index < picture.Length; index++) _sums[index] += Light[picture[index]];
    }

    public void Write(Span<byte> picture)
    {
        for (var index = 0; index < _sums.Length; index++) picture[index] = Value[(_sums[index] + (_count / 2)) / _count];
    }

    private static double ToLight(double value) => value <= 0.04045 ? value / 12.92 : Math.Pow((value + 0.055) / 1.055, 2.4);

    private static double FromLight(double light) => light <= 0.0031308 ? light * 12.92 : (1.055 * Math.Pow(light, 1 / 2.4)) - 0.055;
}

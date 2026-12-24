using System;
using ArdenfallCompendium.Photos;
using Newtonsoft.Json;
using UnityEngine;
using Xunit;

namespace ArdenfallCompendium.Tests;

public sealed class PhotoViewTests
{
    [Theory]
    [InlineData(0, 0, 0, 10)]
    [InlineData(90, 0, 10, 0)]
    [InlineData(0, 90, 10, 0)]
    [InlineData(90, 90, 0, -10)]
    public void TheCameraStandsClockwiseFromWhereTheSubjectFaces(float facing, float angle, float x, float z)
    {
        var eye = PhotoView.Around(new Vector3(100, 5, 200), facing, angle, distance: 10, height: 2);

        Assert.Equal(100 + x, eye.x, 3);
        Assert.Equal(7, eye.y, 3);
        Assert.Equal(200 + z, eye.z, 3);
    }

    [Fact]
    public void ABoxFillsThePictureOnItsTighterSide()
    {
        // At 90 degrees the picture is as high as twice the distance.
        Assert.Equal(1 / 0.85f, PhotoView.Filling(new Vector3(0, 1, 0), 90, 2), 3);
        Assert.Equal((2 / 0.5f / 0.85f) + 2, PhotoView.Filling(new Vector3(2, 1, 0), 90, 0.5f), 3);
    }

    [Fact]
    public void TurningRightAndTiltingUpKeepsTheDistance()
    {
        var look = PhotoView.Turned(new Vector3(1, 1, 1), new Vector3(1, 1, 11), turn: 90, tilt: 0);
        Assert.Equal(11, look.x, 3);
        Assert.Equal(1, look.z, 3);

        var up = PhotoView.Turned(new Vector3(0, 0, 0), new Vector3(0, 0, 10), turn: 0, tilt: 30);
        Assert.Equal(5, up.y, 3);
        Assert.Equal(8.660, up.z, 3);
    }

    [Theory]
    [InlineData(0.25f, 0.5f, 0.5f, 1, 0.125f)]
    [InlineData(0.8f, -1, 1.5f, 2, 0.2f)]
    [InlineData(1.1f, 0, 1.4f, 1, 0)]
    public void OnlyThePartOfABoxInsideThePictureCounts(float left, float bottom, float right, float top, float share)
    {
        Assert.Equal(share, PhotoView.Share(left, bottom, right, top), 4);
        Assert.Equal(share, PhotoView.Share(right, top, left, bottom), 4);
    }

    [Fact]
    public void AFreeViewWinsOverAnEmptyBackgroundAndThatOverTheAngle()
    {
        var wall = PhotoView.Open(new float?[] { 3, 3 }, subject: 2);
        var sky = PhotoView.Open(new float?[] { null, 90 }, subject: 2);
        Assert.Equal(0.05f, wall, 3);
        Assert.Equal(1, sky);

        var hidden = PhotoView.Worth(visible: 0.3f, front: 0, open: 1, light: 1, angle: 0);
        var crowded = PhotoView.Worth(visible: 1, front: 0, open: wall, light: 0, angle: 0);
        var free = PhotoView.Worth(visible: 1, front: 0, open: sky, light: 0, angle: 45);
        Assert.True(free > crowded && crowded > hidden);
    }

    [Fact]
    public void OnlyAPartThatChangesByMoreThanNoiseCounts()
    {
        var before = new byte[4 * 2 * 3];
        var after = new byte[before.Length];
        after[0] = 5;
        Assert.Null(PhotoView.Changed(before, after, width: 4, channels: 3, noise: 5));

        // The last part of the first row, which is the lowest one.
        after[(3 * 3) + 1] = 6;
        Assert.Equal(new Moving(1, 8, 0.875f, 0.75f), PhotoView.Changed(before, after, width: 4, channels: 3, noise: 5));
        Assert.Throws<ArgumentException>(() => PhotoView.Changed(new byte[3], new byte[6], 1, 3, 5));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    [InlineData(4)]
    public void TheMeanOfEqualPicturesIsThePicture(int pictures)
    {
        var picture = new byte[256];
        for (var value = 0; value < 256; value++) picture[value] = (byte)value;
        var mean = new PictureMean(256);
        for (var count = 0; count < pictures; count++) mean.Add(picture);

        var written = new byte[256];
        mean.Write(written);
        Assert.Equal(picture, written);
    }

    [Fact]
    public void TheMeanIsOneOfLight()
    {
        var mean = new PictureMean(1);
        mean.Add(new byte[] { 0 });
        mean.Add(new byte[] { 255 });
        var written = new byte[1];
        mean.Write(written);
        Assert.Equal(188, written[0]);
    }

    [Fact]
    public void AShotWithoutAValueIsRefused() =>
        Assert.Throws<JsonSerializationException>(() => JsonConvert.DeserializeObject<PhotoShot>("{\"file\":\"Z:\\\\a.png\"}"));
}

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
        var eye = PhotoView.Around(new Vector3(100, 5, 200), facing, new PhotoAngle { Angle = angle, Distance = 10, Height = 2 });

        Assert.Equal(100 + x, eye.x, 3);
        Assert.Equal(7, eye.y, 3);
        Assert.Equal(200 + z, eye.z, 3);
    }

    [Fact]
    public void TheDifferenceOfTwoPicturesIsAShareOfTheWholeBrightness()
    {
        Assert.Equal(0, PhotoView.Change(new byte[] { 7, 200 }, new byte[] { 7, 200 }));
        Assert.Equal(0.5f, PhotoView.Change(new byte[] { 0, 9 }, new byte[] { 255, 9 }));
        Assert.Equal(PhotoView.Change(new byte[] { 0 }, new byte[] { 51 }), PhotoView.Change(new byte[] { 51 }, new byte[] { 0 }));
        Assert.Throws<ArgumentException>(() => PhotoView.Change(new byte[1], new byte[2]));
    }

    [Fact]
    public void AShotWithoutAValueIsRefused() =>
        Assert.Throws<JsonSerializationException>(() => JsonConvert.DeserializeObject<PhotoShot>("{\"file\":\"Z:\\\\a.png\"}"));
}

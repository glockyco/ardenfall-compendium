using ArdenfallCompendium.Photos;
using Xunit;

namespace ArdenfallCompendium.Tests;

public sealed class CreatedLookTests
{
    [Theory]
    [InlineData("racepreset_gnome.female.2", true, 2)]
    [InlineData("racepreset_gnome.male.11", false, 11)]
    public void AnIdNamesThePresetTheGenderAndTheThrow(string id, bool female, int number) =>
        Assert.Equal(new CreatedLook("racepreset_gnome", female, number), CreatedLook.Parse(id));

    [Theory]
    [InlineData("racepreset_gnome")]
    [InlineData("racepreset_gnome.other.1")]
    [InlineData("racepreset_gnome.male.-1")]
    [InlineData("racepreset_gnome.male.")]
    [InlineData(".male.1")]
    public void AnythingElseNamesNobody(string id) => Assert.Null(CreatedLook.Parse(id));
}

using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Characters;

public sealed class DifficultyTests
{
    [Fact]
    public void Every_difficulty_has_a_number_for_damage_dealt_and_taken_and_for_experience()
    {
        var controller = GameObjects.Alive<PlayerDifficultyController>();
        GameObjects.Set(typeof(PlayerDifficultyController), controller, "easyDamageInMultiplier", 0.75f);

        var numbers = WorldNumbersReader.DifficultiesOf(controller).ToDictionary(number => number.Name, number => number.Values[0]);

        Assert.Equal(12, numbers.Count);
        Assert.Equal(0.75, numbers["PlayerDifficultyController.easyDamageInMultiplier"]);
    }
}

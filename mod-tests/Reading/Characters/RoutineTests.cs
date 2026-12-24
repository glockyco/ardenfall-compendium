using System.Linq;
using Ardenfall.AI;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Characters;

public sealed class RoutineTests
{
    private static readonly Ref Owner = new() { Kind = Kind.Character, Id = "c" };

    [Fact]
    public void TheLastPackageOfTheGameComesFirstAndOneThatNothingSwitchesOnIsLeftOut()
    {
        var always = Listed<WanderPackage>(enabled: true, name: null);
        var quest = Listed<WanderPackage>(enabled: false, name: "quest");
        var never = Listed<WanderPackage>(enabled: false, name: null);
        var evening = Listed<WanderPackage>(enabled: true, name: null);

        Assert.Equal(new[] { evening, quest, always }, RoutineReader.FirstChoiceFirst(new[] { always, quest, never, evening }));
    }

    [Fact]
    public void ACreatureStrikesWithTheSleepThatIsOnWhenItWakes()
    {
        var blow = RoutineReader.WakingBlow(
            GameObjects.Run(), new[] { Sleep(true, radius: 2, wakes: 4), Sleep(false, radius: 9, wakes: 9) }, Owner);

        Assert.Equal((2, 4, 3), (blow!.Radius, blow.WakesWithin, blow.DamageMultiplier));
    }

    [Fact]
    public void ACreatureThatWakesQuietlyHasNoBlow() =>
        Assert.Null(RoutineReader.WakingBlow(GameObjects.Run(), new[] { Sleep(true, radius: 0, wakes: 4) }, Owner));

    [Fact]
    public void WithoutADistanceOnlyItsSensesWakeIt() =>
        Assert.Null(RoutineReader.WakingBlow(GameObjects.Run(), new[] { Sleep(true, radius: 2, wakes: 0) }, Owner)!.WakesWithin);

    private static ListedPackage Sleep(bool enabled, float radius, float wakes)
    {
        var listed = Listed<MonsterSleepPackage>(enabled, null);
        var package = (MonsterSleepPackage)listed.Package;
        package.damageOnAwakenRadius = radius;
        package.forceEnemyDetectDistance = wakes;
        package.damageOnAwaken = new CharacterAIUtility.AIDamage { damageMultiplier = 3 };
        return listed;
    }

    private static ListedPackage Listed<TPackage>(bool enabled, string? name)
        where TPackage : AIPackageAsset =>
        new(GameObjects.Alive<TPackage>(), new PackageInstanceData(), enabled, name);
}

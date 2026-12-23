using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Reading;
using Xunit;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Tests.Reading.Characters;

public sealed class CharacterReadingTests
{
    [Fact]
    public void ModuleListsAreRolledOnceBesideTheCharactersOwn()
    {
        var own = Asset<ItemListAsset>();
        var shared = Asset<ItemListAsset>();

        var merged = CharacterMerge.LootLists(
            new[]
            {
                new CountedItemListAsset { list = own, count = 3 },
                new CountedItemListAsset { list = own, count = 0 },
                new CountedItemListAsset(),
                null,
            },
            new[] { new[] { shared, null }, new[] { own } });

        Assert.Equal(new[] { (own, 3), (shared, 1), (own, 1) }, merged.Select(entry => (entry.list, entry.count)));
    }

    [Fact]
    public void ModuleItemsKeepTheirCounts()
    {
        var sword = Asset<ItemData>();
        var key = Asset<ItemData>();

        var merged = CharacterMerge.Items(
            new[] { new CountedItemData(sword, 1), new CountedItemData() },
            new[] { new[] { new CountedItemData(key, 2) }, new[] { new CountedItemData(sword, 1) } });

        Assert.Equal(new[] { (sword, 1), (key, 2), (sword, 1) }, merged.Select(entry => (entry.item, entry.count)));
    }

    [Fact]
    public void FactionsJoinWhatTheyAddOnceAndOneStepDeep()
    {
        var distant = Faction();
        var guild = Faction(distant);
        var town = Faction(guild);
        var guard = Faction(town);

        var merged = CharacterMerge.Factions(new[] { town, null }, new[] { new[] { guard, guild, town } });

        // The town already added the guild, so the game never adds what the guild would.
        Assert.Equal(new[] { town, guild, guard }, merged);
    }

    [Fact]
    public void EveryPublicBalanceFieldIsReadOrReported()
    {
        var balance = Blank<RPGBalance>();
        balance.levelCap = 30;
        balance.armorRatingSkillMult = new UnityEngine.Vector2(0.5f, 1f);
        balance.deadBodyDecayTime = new WorldTimeSpan(90);
        balance.spellcastCrimeMod.bounty = 40;
        balance.stealItemCrimeMod.bounty.maximum = 7;
        balance.lockpickLevels.Add(new RPGBalance.LockpickLevelSuccess { level = (LockLevel)1, minThievery = 12 });

        var unread = new List<string>();
        var values = BalanceNumbers.Of(balance, (name, _) => unread.Add(name))
            .ToDictionary(value => value.Name, value => value.Values);

        Assert.Empty(unread);
        foreach (var field in typeof(RPGBalance).GetFields(BindingFlags.Instance | BindingFlags.Public))
        {
            var name = $"RPGBalance.{field.Name}";
            Assert.Contains(values.Keys, key => key == name || key.StartsWith(name + "."));
        }

        Assert.Equal(new[] { 30.0 }, values["RPGBalance.levelCap"]);
        Assert.Equal(new[] { 0.5, 1.0 }, values["RPGBalance.armorRatingSkillMult"]);
        Assert.Equal(new[] { 90.0 }, values["RPGBalance.deadBodyDecayTime"]);
        Assert.Equal(new[] { 40.0 }, values["RPGBalance.spellcastCrimeMod.bounty"]);
        Assert.Equal(new[] { 7.0 }, values["RPGBalance.stealItemCrimeMod.bounty.maximum"]);
        Assert.Equal(new[] { 12.0 }, values[$"RPGBalance.lockpickLevels.{(LockLevel)1}.minThievery"]);
    }

    [Fact]
    public void OnlyTheTrainingCurvesOfTheOlderBalanceAreNotNumbers()
    {
        var unread = new List<string>();

        BalanceNumbers.Of(Blank<RPGBalanceLegacy>(), (name, _) => unread.Add(name));

        Assert.Equal(
            new[] { "RPGBalanceLegacy.trainingSkillCostPerLevel", "RPGBalanceLegacy.trainingAttributeCostPerLevel" },
            unread);
    }

    [Fact]
    public void LoreSpellingsSplitAlternativesAndReplacements()
    {
        var spellings = LoreTermsReader.Spellings("Sazzi/Sazzis/sand folk=Sand Elves");

        Assert.Equal(
            new[] { ("Sazzi", null), ("Sazzis", null), ("sand folk", (string?)"Sand Elves") },
            spellings.Select(spelling => (spelling.Written, spelling.ShownAs)));
    }

    [Theory]
    [InlineData("'Friend'", "{0} (High Karu Dialect)", "'Friend' (High Karu Dialect)")]
    [InlineData("A debt.", "", "A debt.")]
    [InlineData("", "{0} (High Karu Dialect)", null)]
    public void LoreDefinitionsCarryTheNoteOfTheirSet(string definition, string format, string? shown) =>
        Assert.Equal(shown, LoreTermsReader.Definition(definition, format));

    [Theory]
    [InlineData("<color=#ffd7ad>", "</color>", "#ffd7ad", "", "")]
    [InlineData("<color=#688bb4>*", "*</color>", "#688bb4", "*", "*")]
    public void MarksKeepTheTextTheyPrintApartFromTheirColour(
        string start, string end, string color, string before, string after)
    {
        var style = TextMarksReader.Style(start, end);

        Assert.Equal((color, before, after), (style.Color, style.Before, style.After));
    }

    private static Faction Faction(params Faction[] added)
    {
        var faction = Asset<Faction>();
        faction.autoAddFactions = added.Select(other => new Faction.AutoAddFaction { faction = other }).ToList();
        return faction;
    }

    /// <summary>An asset that Unity's null check takes for a living one, because it has a native object.</summary>
    private static T Asset<T>()
        where T : Object
    {
        var asset = (T)RuntimeHelpers.GetUninitializedObject(typeof(T));
        typeof(Object).GetField("m_CachedPtr", BindingFlags.Instance | BindingFlags.NonPublic)!
            .SetValue(asset, new IntPtr(++_lastNativeObject));
        return asset;
    }

    private static int _lastNativeObject;

    /// <summary>An asset as Unity creates it: without null in the fields it serializes.</summary>
    private static T Blank<T>()
        where T : Object
    {
        var asset = (T)RuntimeHelpers.GetUninitializedObject(typeof(T));
        Fill(asset);
        return asset;
    }

    private static void Fill(object owner)
    {
        foreach (var field in owner.GetType().GetFields(BindingFlags.Instance | BindingFlags.Public))
        {
            if (field.FieldType.IsValueType || field.FieldType == typeof(UnityEngine.AnimationCurve)) continue;
            var value = Activator.CreateInstance(field.FieldType)!;
            if (value is not System.Collections.IList) Fill(value);
            field.SetValue(owner, value);
        }
    }
}

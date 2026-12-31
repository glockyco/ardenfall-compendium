using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Conditions;
using Ardenfall.Events;
using Ardenfall.Questing;
using ArdenfallCompendium.Contract;
using ParadoxNotion;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the conditions and events that assets and components outside the graphs carry.</summary>
public static class Checks
{
    /// <summary>Conditions that one character has to meet, all of them.</summary>
    public static IReadOnlyList<Check> Read(
        ReadingRun run, IEnumerable<CharacterCondition?>? conditions, ParticipantRole who, Ref owner) =>
        ReadAll(run, conditions, owner, (reader, condition) => Of(reader, condition, Blank.Participant(who)));

    /// <summary>Conditions of the world, all of which have to hold.</summary>
    public static IReadOnlyList<Check> Read(ReadingRun run, IEnumerable<GlobalCondition?>? conditions, Ref owner) =>
        ReadAll(run, conditions, owner, Of);

    /// <summary>Events, any one of which is enough.</summary>
    public static IReadOnlyList<Check> Read(ReadingRun run, IEnumerable<GlobalEvent?>? events, Ref owner) =>
        ReadAll(run, events, owner, Of);

    /// <summary>The classes that this file reads, for the test that looks for new ones.</summary>
    internal static readonly IReadOnlyCollection<Type> Known = new[]
    {
        typeof(CharDataCondition), typeof(CharLevelCondition),
        typeof(CharEquippedItemTagsCondition), typeof(CharFactionCondition), typeof(CharInLocationCondition),
        typeof(CharInRegionCondition), typeof(CharMatchCondition), typeof(CharPackageDialogFlagCondition),
        typeof(CharPlayerBountyCondition), typeof(CharRelationshipCondition), typeof(CharShopCondition),
        typeof(CharSneakingCondition), typeof(CharStatPercentageCondition), typeof(CharSwimmingCondition),
        typeof(CharTagsCondition), typeof(CharTradeDiscountCondition), typeof(CharUnsheathedCondition),
        typeof(CurrentWeatherCondition), typeof(CurrentWorldTimeCondition), typeof(QuestCondition),
        typeof(RumorActiveCondition), typeof(TradeDiscountActiveCondition), typeof(CharacterDeathEvent), typeof(QuestStateEvent),
    };

    private static Check? Of(GraphReader reader, CharacterCondition condition, Participant who)
    {
        var name = condition.GetType().FullName!;
        switch (condition)
        {
            case CharEquippedItemTagsCondition c:
                return Lists(CheckKind.Equipped, Hidden(c, "blacklistItemTags"), Hidden(c, "whitelistItemTags"));
            case CharFactionCondition c:
                return Lists(CheckKind.Faction, Hidden(c, "blacklistFactions"), Hidden(c, "whitelistFactions"));
            case CharDataCondition c:
                return Lists(CheckKind.Character, c.filter.blacklistCharacterDatas, c.filter.whitelistCharacterDatas);
            case CharLevelCondition c:
                return Is(CheckKind.Level) with { Comparison = GraphReader.Comparison(c.comparisonOperator), Amount = c.level };
            case CharInLocationCondition c:
                return Lists(CheckKind.AtPlace, Hidden(c, "blacklistLocations"), Hidden(c, "whitelistLocations"));
            case CharInRegionCondition c:
                return NamedLists(
                    CheckKind.InRegion, GraphReader.Reflected<List<Region>>(c, "blacklistRegions")!.Select(region => region.name),
                    GraphReader.Reflected<List<Region>>(c, "whitelistRegions")!.Select(region => region.name));
            case CharTagsCondition c:
                return NamedLists(
                    CheckKind.CharacterTag, GraphReader.Reflected<List<CharacterTag>>(c, "blacklistCharacterTags")!.Select(tag => tag.name),
                    GraphReader.Reflected<List<CharacterTag>>(c, "whitelistCharacterTags")!.Select(tag => tag.name));
            case CharMatchCondition c:
                return Both(
                    People(c.blacklistCharacters), People(c.whitelistCharacters));
            case CharPackageDialogFlagCondition c:
                return Is(CheckKind.PackageFlag) with { Comparison = "EqualTo", Value = c.flag.ToString() };
            case CharPlayerBountyCondition c:
                // The player's bounty in the region that the character watches over.
                return Is(CheckKind.Bounty) with
                {
                    Name = "Current Bounty",
                    Comparison = GraphReader.Comparison(c.comparisonOperator),
                    Amount = c.bounty,
                };
            case CharRelationshipCondition c:
                return Is(CheckKind.Relationship) with
                {
                    Towards = Blank.Player,
                    Comparison = GraphReader.Comparison(c.comparisonOperator),
                    Value = c.relationship.ToString(),
                };
            case CharShopCondition c:
                return Asset(CheckKind.Shop, c.shop);
            case CharTradeDiscountCondition c:
                return Asset(CheckKind.Discount, c.discount);
            case CharSneakingCondition c:
                return Is(CheckKind.Sneaking) with { Negated = !c.sneaking };
            case CharSwimmingCondition c:
                return Is(CheckKind.Swimming) with { Negated = !c.swimming };
            case CharUnsheathedCondition c:
                return Is(CheckKind.WeaponDrawn) with { Negated = !c.unsheathed };
            case CharStatPercentageCondition c:
                return Is(CheckKind.StatPercentage) with
                {
                    Name = c.stat.ToString(),
                    Comparison = GraphReader.Comparison(c.comparisonOperator),
                    Amount = GraphValue.NumberOf(c.percentage),
                };
            default:
                return reader.Unread(name, "condition");
        }

        Check Is(CheckKind kind) => Blank.Check(kind, name) with { Who = who };

        Check Asset(CheckKind kind, Object? asset) => Is(kind) with { Subjects = reader.Needed(asset, name) };

        Check? Lists(CheckKind kind, IEnumerable<Object?> except, IEnumerable<Object?> only) => Both(
            Is(kind) with { Subjects = reader.References(except, name), Comparison = "containsAny" },
            Is(kind) with { Subjects = reader.References(only, name), Comparison = "containsAny" });

        Check? NamedLists(CheckKind kind, IEnumerable<string> except, IEnumerable<string> only) => Both(
            Is(kind) with { Names = except.ToList(), Comparison = "containsAny" },
            Is(kind) with { Names = only.ToList(), Comparison = "containsAny" });

        Check People(IEnumerable<Ardenfall.RecordSystem.RecordReference> people) => Is(CheckKind.Character) with
        {
            Subjects = people.Where(person => !person.RecordID.IsNull())
                .Select(person => reader.Person(person, name).Ref).OfType<Ref>().ToList(),
            Comparison = "containsAny",
        };

        Check? Both(Check except, Check only) => Logic.All(
            new[] { IsEmpty(except) ? null : except with { Negated = true }, IsEmpty(only) ? null : only }, name);
    }

    private static bool IsEmpty(Check check) => check.Subjects.Count == 0 && check.Names.Count == 0;

    private static IEnumerable<Object?> Hidden(CharacterCondition condition, string field) =>
        GraphReader.Reflected<System.Collections.IEnumerable>(condition, field)!.Cast<Object?>();

    private static Check? Of(GraphReader reader, GlobalCondition condition)
    {
        var name = condition.GetType().FullName!;
        switch (condition)
        {
            case CurrentWeatherCondition c:
                return Logic.All(
                    new[]
                    {
                        Weather(c.blacklistWeathers, negated: true),
                        Weather(c.whitelistWeathers, negated: false),
                        Weather(c.blacklistWeatherGroups.SelectMany(group => group.weathers), negated: true),
                        Weather(c.whitelistWeatherGroups.SelectMany(group => group.weathers), negated: false),
                    },
                    name);
            case CurrentWorldTimeCondition c:
                return Blank.Check(CheckKind.Time, name) with
                {
                    During = c.timeRangeAsset != null
                        ? Hours.Of(c.timeRangeAsset.timeRange)
                        : GraphReader.Hours(c.worldTimeA, c.worldTimeB, c.timeEndMode),
                    Negated = c.invert,
                };
            case QuestCondition c:
                return c.questData == null
                    ? Never(!c.invertValue)
                    : Quest(reader, name, c.questData, c.mode.ToString(), c.phaseID, c.state, c.variableID) with { Negated = c.invertValue };
            case RumorActiveCondition c:
                return Blank.Check(CheckKind.Rumour, name) with
                {
                    Subjects = GraphReader.One(reader.Reference(c.rumor, name)),
                    Negated = c.invertValue,
                };
            case TradeDiscountActiveCondition c:
                return c.discount == null
                    ? Never(!c.invertValue)
                    : Blank.Check(CheckKind.Discount, name) with
                    {
                        Subjects = GraphReader.One(reader.Reference(c.discount, name)),
                        Negated = c.invertValue,
                    };
            default:
                return reader.Unread(name, "condition");
        }

        Check? Never(bool never) => never ? Blank.Check(CheckKind.Never, name) : null;

        Check? Weather(IEnumerable<Ardenfall.Sky.Weather> weathers, bool negated)
        {
            var names = GraphReader.Names(weathers);
            return names.Count == 0
                ? null
                : Blank.Check(CheckKind.Weather, name) with { Names = names, Comparison = "containsAny", Negated = negated };
        }
    }

    private static Check Of(GraphReader reader, GlobalEvent source)
    {
        var name = source.GetType().FullName!;
        switch (source)
        {
            case CharacterDeathEvent death:
                var victim = Blank.Participant(ParticipantRole.Computed) with { Name = $"{name}.Victim" };
                var killer = Blank.Participant(ParticipantRole.Computed) with { Name = $"{name}.Killer" };
                return Blank.Check(CheckKind.Dead, name) with
                {
                    Who = victim,
                    Towards = death.filterKiller ? killer : null,
                    Checks = death.victimConditions.Select(condition => Of(reader, condition, victim))
                        .Concat(death.filterKiller
                            ? death.killerConditions.Select(condition => Of(reader, condition, killer))
                            : Array.Empty<Check?>())
                        .OfType<Check>().ToList(),
                };
            case QuestStateEvent change:
                return change.questData == null
                    ? Blank.Check(CheckKind.Never, name)
                    : Quest(reader, name, change.questData, change.mode.ToString(), change.phaseID, change.state, change.variableID) with
                    {
                        Negated = change.when == QuestStateEvent.When.OnLeave,
                    };
            default:
                return reader.Unread(name, "event");
        }
    }

    /// <summary>What a swapper of objects asks of its quest.</summary>
    public static Check Read(ReadingRun run, QuestSceneObjectSwapper swapper, Ref owner) =>
        ReadAll(run, new[] { swapper }, owner, (reader, asked) => Quest(
            reader, typeof(QuestSceneObjectSwapper).FullName!, asked.quest, asked.swapMode.ToString(), asked.phaseID,
            asked.state, asked.variableID) with
        {
            Negated = asked.invertValue,
        }).Single();

    private static IReadOnlyList<Check> ReadAll<T>(
        ReadingRun run, IEnumerable<T?>? sources, Ref owner, Func<GraphReader, T, Check?> read)
        where T : class
    {
        var checks = new List<Check>();
        if (sources == null) return checks;
        var reader = new GraphReader(run, owner);
        foreach (var source in sources)
        {
            if (source == null) continue;
            try
            {
                if (read(reader, source) is { } check) checks.Add(check);
            }
            catch (UnresolvedException missing)
            {
                reader.Report(missing, source.GetType().FullName!);
                checks.Add(Blank.Check(CheckKind.Never, source.GetType().FullName!));
            }
            catch (InvalidOperationException exception)
            {
                run.Report(ProblemKind.ReadFailed, owner, source.GetType().FullName!, exception.ToString());
                checks.Add(Blank.Check(CheckKind.Unread, source.GetType().FullName!));
            }
        }

        return checks;
    }

    /// <param name="mode">The name in one of the enums that the game keeps for it.</param>
    private static Check Quest(
        GraphReader reader, string name, QuestData quest, string mode, int phase, QuestState state, int variable)
    {
        var part = Blank.QuestPart(reader.Reference(quest, name) ?? throw new UnresolvedException("The quest has no identity."));
        switch (mode)
        {
            case "QuestPhase":
                if (quest.GetPhase(phase) == null) throw new UnresolvedException($"The quest has no phase {phase}.");
                return Blank.Check(CheckKind.QuestPhase, name) with { QuestPart = part with { Phase = phase } };
            case "QuestState":
                return reader.QuestIs(name, part, state.ToString());
            case "QuestVariableBool":
                return Blank.Check(CheckKind.QuestVariable, name) with
                {
                    QuestPart = part,
                    Name = quest.GetQuestVariableByID(variable)?.friendlyID
                        ?? throw new UnresolvedException($"The quest has no variable {variable}."),
                    Comparison = nameof(CompareMethod.EqualTo),
                    Value = "True",
                };
            default:
                throw new InvalidOperationException($"No reader knows the mode '{mode}'.");
        }
    }
}

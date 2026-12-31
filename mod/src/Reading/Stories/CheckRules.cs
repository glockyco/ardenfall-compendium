using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Item;
using Ardenfall.Nodes;
using Ardenfall.Quest;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using Ardenfall.Sky;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using NodeCanvas.Framework;
using ParadoxNotion;
using GameNode = NodeCanvas.Framework.Node;
using Object = UnityEngine.Object;
using TimeRange = ArdenfallCompendium.Contract.TimeRange;

namespace ArdenfallCompendium.Reading;

/// <summary>The rules that a node and a task of the same meaning share.</summary>
internal sealed partial class GraphReader
{
    /// <summary>A check for a place that needs one, where null would mean that it always holds.</summary>
    public Check Always(Check? check, string gameClass) =>
        check ?? Blank.Check(CheckKind.Never, gameClass) with { Negated = true };

    public IEnumerable<Check?> Numbered(GraphScope scope, GameNode node, int count) =>
        Enumerable.Range(0, count).Select(index => Truth(scope, node, index.ToString()));

    public static ValueInput FirstOf(GameNode node) => FirstInput(node);

    public GraphValue ReadFirst(GraphScope scope, GameNode node) => Read(scope, FirstInput(node));

    public (GraphValue Left, GraphValue Right) ReadBoth(GraphScope scope, GameNode node)
    {
        var inputs = Inputs(node).ToList();
        return (Read(scope, inputs[0]), Read(scope, inputs[1]));
    }

    /// <summary>What a check compares with or a step changes. An entry that does not exist matches nothing.</summary>
    public IReadOnlyList<Ref> References(IEnumerable<Object?>? assets, string member)
    {
        var entries = assets?.ToList() ?? new List<Object?>();
        if (entries.Any(asset => asset == null)) Report(new UnresolvedException("An entry of the list does not exist."), member);
        return _run.Refs(entries, _owner, member);
    }

    public static IReadOnlyList<string> Races(IEnumerable<RaceGroup?> groups) =>
        groups.Where(group => group != null).Select(group => Values.Text(group!.groupName) ?? group.name).ToList();

    /// <summary>The checks for factions, races and weathers answer no, in every mode, when their list is empty.</summary>
    public static Check Unless(bool isEmpty, Check check) => isEmpty ? Blank.Check(CheckKind.Never, check.GameClass) : check;

    /// <summary>`ListCompareMethodUtility.Check` with two lists.</summary>
    public Check OfList(CheckKind kind, string gameClass, Participant who, ListCompareMethodUtility.ListCompareMethod method) =>
        Blank.Check(kind, gameClass) with
        {
            Who = who,
            Comparison = method is ListCompareMethodUtility.ListCompareMethod.containsAll
                or ListCompareMethodUtility.ListCompareMethod.notContainsAll
                    ? "containsAll"
                    : "containsAny",
            Negated = method is ListCompareMethodUtility.ListCompareMethod.notContainsAll
                or ListCompareMethodUtility.ListCompareMethod.notContainsAny,
        };

    public Check Weathers(
        string gameClass, IReadOnlyCollection<Weather?> weathers, ListCompareMethodUtility.SingleListCompareMethod method)
    {
        // `WeatherCheck.weatherGroups` is never read by the game.
        var names = Names(weathers);
        if (names.Count < weathers.Count) Report(new UnresolvedException("A weather in the list does not exist."), gameClass);
        var negated = method == ListCompareMethodUtility.SingleListCompareMethod.notContains;
        // The weather outside is in no list that holds only missing ones.
        return names.Count == 0
            ? Blank.Check(CheckKind.Never, gameClass) with { Negated = negated && weathers.Count > 0 }
            : Blank.Check(CheckKind.Weather, gameClass) with { Names = names, Comparison = "containsAny", Negated = negated };
    }

    public static IReadOnlyList<string> Names(IEnumerable<Weather?> weathers) =>
        weathers.Where(weather => weather != null)
            .Select(weather => Values.Text(weather!.friendlyName.Get()) ?? weather.name).ToList();

    public static TimeRange Hours(WorldTime from, WorldTime to) => new()
    {
        From = from.Seconds / 3600.0,
        To = to.Seconds / 3600.0,
    };

    /// <summary>`WorldTime.Between` or `BetweenLength`.</summary>
    public static TimeRange Hours(WorldTime from, WorldTime second, bool isEnd) =>
        Hours(from, isEnd ? second : new WorldTime(from.Seconds + second.Seconds));

    public static Check Clock(TimeCheck node)
    {
        var check = Blank.Check(CheckKind.Time, ClassName(typeof(TimeCheck)));
        if (!node.useTimeRangeAsset)
            // The game drops `invert` when the node holds its own times.
            return check with { During = Hours(node.worldTimeA, node.worldTimeB, node.timeEndMode) };
        if (node.timeRangeAsset == null)
            // `TimeCheck.PassesCheck` answers yes when the asset is missing.
            return Blank.Check(CheckKind.Never, check.GameClass) with { Negated = !node.invert };
        return check with
        {
            During = Reading.Hours.Of(node.timeRangeAsset.timeRange),
            Negated = node.invert,
        };
    }

    public static Check SpeakableRumour(GameNode node) => Blank.Check(CheckKind.Rumour, ClassName(node.GetType())) with
    {
        Who = Blank.Speaker,
        Name = "importance",
        Comparison = "GreaterOrEqualTo",
        Amount = GraphValue.NumberOf(Reflected<float>(node, "minRumorImportance")),
    };

    /// <summary>`StatCheck.PassesCheck`. The extra stats share the custom value of the first.</summary>
    public Check Stats(GraphScope scope, StatCheck node)
    {
        var name = ClassName(typeof(StatCheck));
        var who = Who(scope, node.character, name);
        var custom = Read(node.customValue);
        var checks = new List<Check> { Stat(name, who, node.stat, Read(node.difficulty), custom) };
        checks.AddRange(node.extraStatChecks.Select(extra => Stat(name, who, extra.stat, GraphValue.Of(extra.difficulty), custom)));
        return Always(node.isAND ? Logic.All(checks, name) : Logic.Any(checks, name), name);
    }

    /// <summary>`StatCheck.PassesStatCheck`. The number behind a difficulty follows from the speaker's level.</summary>
    public Check Stat(string gameClass, Participant who, StatType? stat, GraphValue difficulty, GraphValue custom)
    {
        if (stat == null)
        {
            // One stat of several can be empty, and then the others still count.
            Report(new UnresolvedException("The check names no stat."), gameClass);
            return Blank.Check(CheckKind.Never, gameClass);
        }

        var check = Blank.Check(CheckKind.Stat, gameClass) with
        {
            Who = who,
            Subjects = One(Reference(stat, gameClass)),
            Comparison = "GreaterOrEqualTo",
        };
        if (difficulty.Source != null) return Checked(check with { ComparedWith = difficulty.Source });
        check = check with { Value = difficulty.Word };
        return Checked(difficulty.Fixed is StatCheck.StatCheckDifficulty.Custom
            ? check with { Amount = custom.Number, ComparedWith = custom.Source }
            : check);
    }

    public Check Money(string gameClass, Participant who, CompareMethod method, GraphValue amount) =>
        Checked(Blank.Check(CheckKind.Money, gameClass) with
        {
            Who = who,
            Comparison = method.ToString(),
            Amount = amount.Number,
            ComparedWith = amount.Source,
        });

    /// <summary>`RelationshipCheckAmountContainer.PassesCheck`, or a plain comparison for a custom number.</summary>
    public Check Relationship(
        CheckKind kind, string gameClass, Participant who, CompareMethod method,
        RelationshipCheckAmountContainer tier, BBParameter<int> custom)
    {
        var check = Blank.Check(kind, gameClass) with { Who = who, Comparison = method.ToString(), Value = tier.amount.ToString() };
        if (!tier.IsCustom()) return check;
        var number = Read(custom);
        return check with { Amount = number.Number, ComparedWith = number.Source };
    }

    public Check HasEffect(GraphScope scope, GameNode node, CharacterGraphRef who, int belowFirst, int belowSecond)
    {
        var name = ClassName(node.GetType());
        var effect = Read(scope, node, "Status Effect");
        // Both limits ask for a level below them, although the first one is called `checkLevelMin`.
        var limits = new[] { belowFirst, belowSecond }.Where(limit => limit > 0).ToList();
        return Blank.Check(CheckKind.Effect, name) with
        {
            Who = Who(scope, who, name),
            Subjects = One(Reference(effect.Fixed as Object, name)),
            Name = effect.Source?.Name,
            Comparison = limits.Count > 0 ? "LessThan" : null,
            Amount = limits.Count > 0 ? limits.Min() : null,
        };
    }

    /// <summary>`ContainsItemNode.ContainsItemList`. A count of 0 asks for none.</summary>
    public Check Items(GraphScope scope, ContainsItemNode node)
    {
        var name = ClassName(typeof(ContainsItemNode));
        var who = Who(scope, node.character, name);
        if (node.isItemListAsset && node.itemList == null) throw new UnresolvedException("The check names no list.");
        var items = node.isItemListAsset
            ? node.itemList.items.Select(item => (item.item, item.count))
            : node.items.Select(item => (item.item, item.count));
        var checks = items.Select(entry => Holds(name, who, entry.item, entry.count, node.passesIfParent))
            .Select(check => node.isEquipCheck && check.Kind == CheckKind.Item ? check with { Kind = CheckKind.Equipped } : check);
        return node.isAND
            ? Always(Logic.All(checks, name), name)
            : Always(Logic.Any(checks, name), name);
    }

    /// <summary>`ContainsItemNode.CheckItemData`. No stack equals an item that the author left empty.</summary>
    public Check Holds(string gameClass, Participant who, ItemData? item, int count, bool orParent = false)
    {
        if (item == null)
        {
            Report(new UnresolvedException("The check names no item."), gameClass);
            return Blank.Check(CheckKind.Never, gameClass) with { Negated = count == 0 };
        }

        return Checked(Blank.Check(CheckKind.Item, gameClass) with
        {
            Who = who,
            Subjects = One(Reference(item, gameClass)),
            Comparison = "GreaterOrEqualTo",
            Amount = Math.Max(count, 1),
            Negated = count == 0,
            Value = orParent ? "passesIfParent" : null,
        });
    }

    /// <summary>`Questing.Nodes.ItemFilter.PassesFilter`.</summary>
    public Check Filtered(Check check, Ardenfall.Questing.Nodes.ItemFilter? filter)
    {
        var only = References(filter?.itemWhitelist, check.GameClass);
        var except = References(filter?.itemBlacklist, check.GameClass);
        if (only.Count == 0 && except.Count == 0) return check with { Value = "Any" };
        // Without `exactMatch` an item also passes for its parents.
        if (filter!.exactMatch) check = check with { Value = "exactMatch" };
        var parts = new List<Check>();
        if (only.Count > 0) parts.Add(check with { Subjects = only, Comparison = "containsAny" });
        if (except.Count > 0) parts.Add(check with { Subjects = except, Comparison = "containsAny", Negated = true });
        return Logic.All(parts, check.GameClass)!;
    }

    public Check IsNull(GraphScope scope, GameNode node)
    {
        var input = Input(node, "Object");
        var check = Blank.Check(CheckKind.Other, ClassName(node.GetType())) with { Name = "IsNull" };
        var value = Read(scope, input);
        return value.Source is { Who: { } who }
            ? check with { Who = who, Checks = new[] { value.Source } }
            : check with { Checks = new[] { Operand(value, "Object") } };
    }

    /// <summary>`CharacterGroupDialogSwitchNode`: the output `value_3` asks for the fourth person of the group.</summary>
    public Check Member(QuestObjectGraphRef group, string gameClass, string port)
    {
        var part = Part(group, gameClass);
        var index = int.Parse(port.Substring("value_".Length));
        var people = QuestObject<CharacterGroupQuestObject>(group)?.characterRecords
            ?? throw new InvalidOperationException("The reference leads to no group.");
        var record = people[index].record;
        return Blank.Check(CheckKind.CharacterGroup, gameClass) with
        {
            Who = Blank.Speaker,
            Towards = record is null || record.RecordID.IsNull()
                ? throw new UnresolvedException($"Entry {index} of the group is empty.")
                : Person(record, gameClass),
            QuestPart = part,
            Comparison = "containsAny",
        };
    }

    /// <summary>`WithinDistanceOfQuestObject.GetDistValue`.</summary>
    public Check Distance(GraphScope scope, WithinDistanceOfQuestObject node, string port)
    {
        var name = ClassName(typeof(WithinDistanceOfQuestObject));
        var limit = Read(node.compareValue);
        return Blank.Check(CheckKind.WithinDistance, name) with
        {
            Who = Side(node.objectModeA, node.characterA, node.locationA),
            Towards = Side(node.objectModeB, node.characterB, node.locationB),
            Comparison = port == "distance" ? null : node.operation.ToString(),
            Amount = port == "distance" ? null : limit.Number,
            ComparedWith = port == "distance" ? null : limit.Source,
        };

        Participant Side(WithinDistanceOfQuestObject.LocationMode mode, CharacterGraphRef who, QuestObjectGraphRef where)
        {
            if (mode == WithinDistanceOfQuestObject.LocationMode.Character) return Who(scope, who, name);
            var part = Part(where, name);
            return Blank.Participant(ParticipantRole.QuestObject) with { Quest = part.Quest, QuestObject = part.QuestObject };
        }
    }

    public Check Locked(GameNode node, QuestObjectGraphRef target, string port) =>
        Blank.Check(CheckKind.Lock, ClassName(node.GetType())) with
        {
            QuestPart = Part(target, ClassName(node.GetType())),
            Value = port,
        };

    public Check QuestIs(string gameClass, QuestPart part, string state) =>
        Blank.Check(CheckKind.QuestState, gameClass) with { QuestPart = part, Comparison = "EqualTo", Value = state };

    /// <summary>
    /// One of several phases, together with the state that the quest has to be in. A phase that does not
    /// exist does not hold, and the others still count.
    /// </summary>
    public Check Phases(
        GraphScope scope, string gameClass, IEnumerable<QuestPhaseGraphRef> phases, string? state, bool negated)
    {
        var parts = phases.Select(phase =>
        {
            try
            {
                var part = Part(scope, phase, gameClass);
                var check = Blank.Check(CheckKind.QuestPhase, gameClass) with { QuestPart = part };
                return state == null
                    ? check
                    : Logic.All(new[] { check, QuestIs(gameClass, part with { Phase = null }, state) }, gameClass);
            }
            catch (UnresolvedException missing)
            {
                Report(missing, gameClass);
                return Blank.Check(CheckKind.Never, gameClass);
            }
        });
        var any = Logic.Any(parts, gameClass)!;
        return negated ? any with { Negated = !any.Negated } : any;
    }

    /// <summary>`CheckQuestObjectiveStateNode.OnCheck`. The objective counts only in its own phase and while shown.</summary>
    public Check Objective(
        string gameClass, QuestObjectiveGraphRef objective, string state,
        bool inAnyPhase, bool evenHidden)
    {
        var part = Part(objective, gameClass);
        var check = Blank.Check(CheckKind.QuestObjective, gameClass) with
        {
            QuestPart = part,
            Comparison = "EqualTo",
            Value = state,
        };
        // `hidden` counts only when hidden objectives are not looked through, `notCurrentPhase` likewise.
        if (state == nameof(CheckQuestObjectiveStateNode.QuestState.notCurrentPhase))
            return inAnyPhase ? Blank.Check(CheckKind.Never, gameClass) : check;
        var parts = new List<Check> { check };
        if (!inAnyPhase)
            parts.Add(Blank.Check(CheckKind.QuestPhase, gameClass) with { QuestPart = part with { Objective = null } });
        if (state == nameof(CheckQuestObjectiveStateNode.QuestState.hidden))
            return evenHidden ? Blank.Check(CheckKind.Never, gameClass) : Logic.All(parts, gameClass)!;
        if (!evenHidden)
            parts.Add(check with { Value = nameof(CheckQuestObjectiveStateNode.QuestState.hidden), Negated = true });
        return Logic.All(parts, gameClass)!;
    }

    /// <summary>`CheckQuestVariable.Passes`.</summary>
    public Check QuestVariable(
        string gameClass, (QuestPart Part, string? Name, Type? Type) variable, CompareMethod method, object? value, bool invert)
    {
        var number = variable.Type == typeof(int) || variable.Type == typeof(float);
        return Checked(Fill(
            Blank.Check(CheckKind.QuestVariable, gameClass) with
            {
                QuestPart = variable.Part,
                Name = variable.Name,
                // Only numbers use the chosen comparison, and only a bool uses `invert`.
                Comparison = number ? method.ToString() : nameof(CompareMethod.EqualTo),
                Negated = invert && variable.Type == typeof(bool),
            },
            GraphValue.Of(value)));
    }

    public string? KeyOf(GraphScope scope, GameNode node)
    {
        var key = Read(scope, node, "Key");
        return key.Source == null ? key.Word : key.Source.Name;
    }

    /// <summary>`ChoiceCheck.PassesCheck`. Null when the game ignores the check because it names nothing.</summary>
    public Check? Choice(ChoiceCheck check)
    {
        if (!check.IsValid()) return null;
        var name = ClassName(typeof(ChoiceCheck));
        switch (check.category)
        {
            case ChoiceCheck.ChoiceCheckCategory.StatCheck:
                return Stat(
                    name, Blank.Player, check.statCheck, GraphValue.Of(check.statCheckDifficulty), GraphValue.Of(check.customValue));
            case ChoiceCheck.ChoiceCheckCategory.RaceCheck:
                return List(CheckKind.Race) with { Names = Races(new[] { check.raceCheck }) };
            case ChoiceCheck.ChoiceCheckCategory.TraitCheck:
                return List(CheckKind.Trait) with { Subjects = One(Reference(check.traitCheck, name)) };
            case ChoiceCheck.ChoiceCheckCategory.FactionCheck:
                return List(CheckKind.Faction) with { Subjects = One(Reference(check.factionCheck, name)) };
            case ChoiceCheck.ChoiceCheckCategory.RelationshipCheck:
                return Tier(CheckKind.Relationship) with { Who = Blank.Speaker, Towards = Blank.Player };
            case ChoiceCheck.ChoiceCheckCategory.FactionRelationshipCheck:
                return Tier(CheckKind.FactionStanding) with
                {
                    Who = Blank.Player,
                    Subjects = One(Reference(check.factionCheck, name)),
                };
            default:
                return Unread(name, check.category.ToString());
        }

        Check List(CheckKind kind) => Blank.Check(kind, name) with { Who = Blank.Player, Comparison = "containsAny" };

        Check Tier(CheckKind kind) => Blank.Check(kind, name) with
        {
            Comparison = Comparison(check.comparisonOperator),
            Value = check.relationshipCheck.ToString(),
        };
    }

    /// <summary>The game writes the same comparisons in two enums.</summary>
    public static string Comparison(ComparisonOperator comparison) => comparison switch
    {
        ComparisonOperator.GreaterThanOrEqual => nameof(CompareMethod.GreaterOrEqualTo),
        ComparisonOperator.GreaterThan => nameof(CompareMethod.GreaterThan),
        ComparisonOperator.LessThanOrEqual => nameof(CompareMethod.LessOrEqualTo),
        ComparisonOperator.LessThan => nameof(CompareMethod.LessThan),
        ComparisonOperator.Equal => nameof(CompareMethod.EqualTo),
        var other => throw new InvalidOperationException($"No reader knows the comparison '{other}'."),
    };

    /// <summary>A method of the game that a graph calls for its answer.</summary>
    public Check Method(GraphScope scope, GameNode node, string port)
    {
        var name = ClassName(node.GetType());
        var method = ReflectedMember(node) ?? throw new InvalidOperationException("The node calls a method that no longer exists.");
        switch (method)
        {
            case "op_GreaterThan": return Sides("GreaterThan");
            case "op_GreaterThanOrEqual": return Sides("GreaterOrEqualTo");
            case "op_LessThan": return Sides("LessThan");
            case "op_LessThanOrEqual": return Sides("LessOrEqualTo");
            case "op_Equality" or "Equals": return Sides("EqualTo");
            case "op_Inequality":
                var equal = Sides("EqualTo");
                return equal with { Negated = !equal.Negated };
            case "get_IsDead":
                return Blank.Check(CheckKind.Dead, name) with { Who = Person(scope, FirstInput(node)) };
            case "get_Alive":
                return Blank.Check(CheckKind.Dead, name) with { Who = Person(scope, FirstInput(node)), Negated = true };
            case "get_IsInBattleMode":
                return Blank.Check(CheckKind.InCombat, name) with { Who = Person(scope, FirstInput(node)) };
            case "get_Money":
                return Blank.Check(CheckKind.Money, name) with { Who = Person(scope, FirstInput(node)) };
            case "ContainsItemData":
                var item = Read(scope, node, "itemData");
                var count = Read(scope, node, "count");
                return Blank.Check(CheckKind.Item, name) with
                {
                    Who = Person(scope, FirstInput(node)),
                    Subjects = One(Reference(item.Fixed as Object, name)),
                    Name = item.Source?.Name,
                    Comparison = "GreaterOrEqualTo",
                    Amount = count.Number,
                    ComparedWith = count.Source,
                };
            default:
                return Computed(scope, node, port) with { Name = method };
        }

        Check Sides(string comparison)
        {
            var (left, right) = ReadBoth(scope, node);
            return Compare(left, comparison, right, name);
        }
    }
}

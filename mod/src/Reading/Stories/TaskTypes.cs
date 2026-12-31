using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using ArdenfallCompendium.Contract;
using NodeCanvas.Framework;
using NodeCanvas.Tasks.Actions;
using NodeCanvas.Tasks.Conditions;
using ParadoxNotion;
using Action = ArdenfallCompendium.Contract.Action;

namespace ArdenfallCompendium.Reading;

/// <summary>What each condition and action task of the game does.</summary>
internal static class TaskTypes
{
    /// <summary>Conditions by class. Null stands for one that always holds.</summary>
    public static readonly Dictionary<string, Func<GraphReader, GraphScope, ConditionTask, Check?>> Conditions = new();

    public static readonly Dictionary<string, Func<GraphReader, GraphScope, ActionTask, IEnumerable<Action>>> Actions = new();

    /// <summary>Tasks of the behaviour trees that move characters, with what they do there.</summary>
    public static readonly Dictionary<string, string> Ignored = new()
    {
        ["Ardenfall.AI.Nodes.GetClosestCharacter"] = "looks for the nearest character in a behaviour tree",
        ["Ardenfall.AI.Nodes.FleeAction"] = "moves a character in a behaviour tree",
        ["Ardenfall.AI.Nodes.NavigationGoToAction"] = "moves a character in a behaviour tree",
        ["Ardenfall.AI.Nodes.GetComponentInChildren"] = "reads a component in a behaviour tree",
        ["Ardenfall.AI.Nodes.GetTransformPosition"] = "reads a position in a behaviour tree",
    };

    private static void If<TTask>(Func<GraphReader, GraphScope, TTask, string, Check?> read)
        where TTask : ConditionTask =>
        Conditions.Add(NameOf<TTask>(), (g, s, task) => read(g, s, (TTask)task, NameOf<TTask>()));

    private static void Do<TTask>(Func<GraphReader, GraphScope, TTask, string, IEnumerable<Action>> read)
        where TTask : ActionTask =>
        Actions.Add(NameOf<TTask>(), (g, s, task) => read(g, s, (TTask)task, NameOf<TTask>()));

    private static string NameOf<TTask>() => GraphReader.ClassName(typeof(TTask));

    static TaskTypes()
    {
        If<ConditionList>((g, s, t, name) =>
        {
            // `ConditionList.OnCheck` passes over a condition that is switched off. When every one is, or
            // there is none, the list holds in either mode.
            var used = t.conditions.Where(condition => condition.isUserEnabled).ToList();
            if (used.Count == 0) return null;
            var checks = used.Select(condition => g.Task(s, condition)).ToList();
            return t.checkMode == ConditionList.ConditionsCheckMode.AllTrueRequired
                ? Logic.All(checks, name)
                : Logic.Any(checks, name);
        });
        If<CheckBoolean>((g, _, t, name) => g.Compare(GraphReader.Read(t.valueA), "EqualTo", GraphReader.Read(t.valueB), name));
        If<CheckInt>((g, _, t, name) =>
            g.Compare(GraphReader.Read(t.valueA), t.checkType.ToString(), GraphReader.Read(t.valueB), name));

        If<ContainsItemCondition>((g, s, t, name) => g.Items(s, t));
        If<FactionCheckCondition>((g, s, t, name) => GraphReader.Unless(
            t.factionGroups.Count == 0,
            g.OfList(CheckKind.Faction, name, g.Who(s, t.character, name), t.compareMethod) with
            {
                Subjects = g.References(t.factionGroups, name),
            }));
        If<RaceCheckCondition>((g, s, t, name) => GraphReader.Unless(
            t.raceGroups.Count == 0,
            g.OfList(CheckKind.Race, name, g.Who(s, t.character, name), t.compareMethod) with
            {
                Names = GraphReader.Races(t.raceGroups),
            }));
        If<StatCheckCondition>((g, s, t, name) => g.Stats(s, t));
        If<WeatherCheckCondition>((g, _, t, name) => g.Weathers(name, t.weathers, t.compareMethod));
        If<MoneyCheckCondition>((g, s, t, name) =>
            g.Money(name, g.Who(s, t.character, name), t.checkType, GraphReader.Read(t.comparedValue)));
        If<RelationshipCheckCondition>((g, s, t, name) => g.Relationship(
            CheckKind.Relationship, name, g.Who(s, t.targetCharacter, name), t.compareMethod, t.comparedRelationshipAmount,
            t.comparedValue) with
        {
            Towards = g.Who(s, t.sourceCharacter, name),
        });
        If<FactionRelationshipCheckCondition>((g, s, t, name) => g.Relationship(
            CheckKind.FactionStanding, name, g.Who(s, t.targetCharacter, name), t.compareMethod, t.comparedRelationshipAmount,
            t.comparedValue) with
        {
            Subjects = g.Needed(t.faction, "FactionRelationshipCheckCondition.faction"),
        });
        If<IsEnemyCheckCondition>((g, s, t, name) => Blank.Check(CheckKind.Enemy, name) with
        {
            Who = g.Who(s, t.targetCharacter, name),
            Towards = g.Who(s, t.sourceCharacter, name),
        });
        If<HasInteractedWithTask>((g, s, t, name) => Blank.Check(CheckKind.AlreadySpoken, name) with
        {
            Who = g.Who(s, t.characterReference, name),
        });
        If<ReadNoteCheckTask>((g, _, t, name) => Blank.Check(CheckKind.BookRead, name) with
        {
            Subjects = g.Needed(t.note, "ReadNoteCheckTask.note"),
        });
        If<CheckQuestState>((g, s, t, name) => g.QuestIs(name, g.Part(s, t.quest, name), t.stage.ToString()));
        If<CheckQuestPhase>((g, s, t, name) =>
            g.Phases(s, name, new[] { t.phase }, t.checkQuestState ? t.questState.ToString() : null, negated: false));
        If<CheckQuestObjective>((g, _, t, name) => g.Objective(
            name, t.objectiveReference, t.state.ToString(), t.useStateEvenIfNotCurrentPhase, t.useStateEvenIfHidden));
        If<CheckQuestVariableCondition>((g, s, t, name) =>
        {
            (QuestPart, string?, Type?) variable;
            try
            {
                variable = g.Variable(
                    s, t.customVariable, t.customVariableQuest, t.customVariableName, t.customVariableType, t.variableRef, name);
            }
            catch (UnresolvedException missing) when (t.compareValue == null)
            {
                // `OnCheck` then compares nothing with nothing, which holds.
                g.Report(missing, name);
                return null;
            }

            // `GetValue` inverts a bool and `ConditionTask.Check` inverts the answer again.
            return g.QuestVariable(name, variable, t.compareMethod, t.compareValue, t.invert);
        });

        Do<ActionList>((g, s, t, _) => t.actions.SelectMany(action => g.Actions(s, action)));
        Do<SetBoolean>((_, _, t, name) => new[]
        {
            Blank.Action(ActionKind.SetGraphVariable, name) with
            {
                Name = GraphReader.Variable(t.boolVariable).Name, Operation = "Set", Value = t.setTo.ToString(),
            },
        });
        Do<ModifyRelationshipAction>((g, s, t, name) => new[]
        {
            GraphReader.Reputation(
                Blank.Action(ActionKind.ChangeRelationship, name) with
                {
                    Who = g.Who(s, t.targetCharacter, name), Towards = g.Who(s, t.sourceCharacter, name),
                },
                t.relationshipAmount, () => GraphReader.Read(t.customRelationAmount)),
        });
        Do<SetQuestBooleanAction>((g, s, t, name) => new[]
        {
            Variable(g, s, t.quest, t.variableID, name) with { Operation = "Set", Value = t.setTo.ToString() },
        });
        Do<SetQuestFloatAction>((g, s, t, name) => new[]
        {
            g.Fill(
                Variable(g, s, t.quest, t.variableID, name) with { Operation = t.Operation.ToString() },
                GraphReader.Read(t.value)),
        });
        Do<SetQuestIntAction>((g, s, t, name) => new[]
        {
            g.Fill(
                Variable(g, s, t.quest, t.variableID, name) with { Operation = t.Operation.ToString() },
                GraphReader.Read(t.value)),
        });
        Do<SetQuestStringAction>((g, s, t, name) => new[]
        {
            g.Fill(
                Variable(g, s, t.quest, t.variableID, name) with { Operation = nameof(OperationMethod.Set) },
                GraphReader.Read(t.value)),
        });
        Do<SetQuestObjectiveState>((g, _, t, name) => new[]
        {
            Blank.Action(ActionKind.SetObjective, name) with
            {
                QuestPart = g.Part(t.objectiveReference, name), Value = t.state.ToString(),
            },
        });
        Do<SetQuestPhaseAction>((g, s, t, name) => new[]
        {
            Blank.Action(ActionKind.SetQuestPhase, name) with { QuestPart = g.Part(s, t.phase, name) },
        });
        Do<SetQuestStateAction>((g, s, t, name) => new[]
        {
            Blank.Action(ActionKind.SetQuestState, name) with
            {
                QuestPart = g.Part(s, t.quest, name), Value = t.state.ToString(),
            },
        });
    }

    private static Action Variable(GraphReader g, GraphScope s, QuestGraphRef quest, string id, string name) =>
        Blank.Action(ActionKind.SetQuestVariable, name) with
        {
            QuestPart = g.Part(s, quest, name),
            Name = Values.Text(id),
        };
}

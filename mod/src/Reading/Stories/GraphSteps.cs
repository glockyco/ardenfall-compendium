using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Nodes;
using Ardenfall.Questing.Nodes;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using NodeCanvas.Framework;
using Action = ArdenfallCompendium.Contract.Action;
using GameNode = NodeCanvas.Framework.Node;
using Node = ArdenfallCompendium.Contract.Node;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>The rules that several steps share.</summary>
internal sealed partial class GraphReader
{
    /// <summary>`DialogConditionTaskFlowNode.PassesConditions`.</summary>
    public Check? Opening(GraphScope scope, DialogConditionTaskFlowNode node, string port) => Logic.All(
        new[] { Truth(scope, node, port), Task(scope, (ConditionTask?)((ITaskAssignable)node).task) },
        ClassName(node.GetType()));

    public Node Greeting(GraphScope scope, GreetingFlowNode node, Node blank) => blank with
    {
        Role = NodeRole.Speech,
        Priority = Reflected<int>(node, "importance"),
        Condition = Logic.All(
            new[]
            {
                Opening(scope, node, "Show Greeting"),
                Reflected<bool>(node, "singleUse") ? Blank.Check(CheckKind.Once, blank.GameClass) : null,
            },
            blank.GameClass),
        StartsByItself = node.IsAutoDialog,
        Lines = Reflected<bool>(node, "hasNoStatement")
            ? Array.Empty<string>()
            : Lines(Reflected<Statement>(node, "statement")),
    };

    public Node Topic(GraphScope scope, TopicFlowNode node, Node blank) => blank with
    {
        Role = NodeRole.Choice,
        Priority = Reflected<int>(node, "importance"),
        Lines = Reflected<bool>(node, "enableNpcSpeak")
            ? Lines(Reflected<Statement>(node, "npcSpeakStatement"))
            : Array.Empty<string>(),
        Replies = new[]
        {
            Reply(
                scope, node, "output", "output_fail", Reflected<Statement>(node, "statement")!, Opening(scope, node, "Show Topic"),
                Reflected<bool>(node, "singleUse"), node.enableCheck ? node.check : null, node.modifyRelationship ? node.modifyRelationshipAmount : null, null),
        },
    };

    public Reply Reply(GraphScope scope, GameNode node, Choice choice, string port) => Reply(
        scope, node, port, port + "_Fail", choice.statement,
        Logic.All(new[] { Truth(scope, node, port), Task(scope, choice.condition) }, ClassName(node.GetType())),
        choice.singleUse, choice.enableCheck ? choice.choiceCheck : null,
        choice.modifyRelationship ? choice.modifyRelationshipAmount : null, choice.actionTask);

    private Reply Reply(
        GraphScope scope, GameNode node, string port, string failurePort, Statement statement, Check? condition, bool singleUse,
        ChoiceCheck? choice, RelationshipModAmountContainer? amount, ActionTask? task)
    {
        var name = ClassName(node.GetType());
        var check = choice == null ? null : Choice(choice);
        var branches = check != null && choice!.EnableBranching();
        // The game notes a reply as used when it follows an output. One that leads nowhere stays.
        var once = singleUse && (IsFollowed(node, port) || (branches && IsFollowed(node, failurePort)));
        return BlankReply(port, statement.text) with
        {
            Condition = Logic.All(new[] { condition, once ? Blank.Check(CheckKind.Once, name) : null }, name),
            Check = check,
            CheckIsSilent = check != null && choice!.isPassiveCheck,
            FailurePort = branches ? failurePort : null,
            FailureText = check == null ? null : Values.Text(choice!.failStatement?.text.Trim('\n')),
            // `ChoiceCheck.TryGiveXP`. A visible check that hides the reply can't be failed.
            ReputationOnFailure = branches && choice!.removeRepOnFail && !choice.isPassiveCheck
                ? StatCheck.CalculateFailureReputation(0)
                : null,
            Actions = (amount == null
                    ? Enumerable.Empty<Action>()
                    : new[]
                    {
                        // This place has no input for a custom amount, so the game adds 0.
                        Blank.Action(ActionKind.ChangeRelationship, name) with
                        {
                            Who = Blank.Speaker,
                            Towards = Blank.Player,
                            Amount = amount.GetRelationshipAmount(),
                            Value = amount.amount.ToString(),
                        },
                    })
                .Concat(Actions(scope, task)).ToList(),
        };
    }

    public static Reply BlankReply(string port, string? text) => new()
    {
        Port = port,
        Text = text?.Trim('\n') ?? "",
        Condition = null,
        Check = null,
        CheckIsSilent = false,
        FailurePort = null,
        FailureText = null,
        ReputationOnFailure = null,
        Actions = Array.Empty<Action>(),
    };

    /// <summary>`Statement.Cleanup`. The game fills in names and values such as `[player]` when it shows a line.</summary>
    public static IReadOnlyList<string> Lines(params Statement?[] statements) =>
        statements.Select(statement => statement?.text?.Trim('\n')).OfType<string>().ToList();

    /// <summary>`BranchQuestPhaseNode.Begin`.</summary>
    public IEnumerable<Branch> PhaseBranches(GraphScope scope, BranchQuestPhaseNode node)
    {
        var name = ClassName(node.GetType());
        var part = Part(scope, node.quest, name);
        yield return Is("Unstarted", "unstarted");
        yield return Is("Completed Failed", "failed");
        yield return Is("Completed Success", "succeeded");
        foreach (var phase in QuestOf(scope, node.quest)!.phases)
        {
            yield return new Branch
            {
                Port = phase.phaseID.ToString(),
                Condition = Blank.Check(CheckKind.QuestPhase, name) with { QuestPart = part with { Phase = phase.phaseID } },
            };
        }

        Branch Is(string port, string state) => new() { Port = port, Condition = QuestIs(name, part, state) };
    }

    /// <summary>`RelationshipModAmountContainer.GetRelationshipAmount`, or the number behind `Custom`.</summary>
    public static Action Reputation(Action action, RelationshipModAmountContainer amount, Func<GraphValue> custom)
    {
        action = action with { Value = amount.amount.ToString() };
        if (!amount.IsCustom()) return action with { Amount = amount.GetRelationshipAmount() };
        var value = custom();
        return action with { Amount = value.Number, From = value.Source };
    }

    /// <summary>Puts a value into the member for its type.</summary>
    public Action Fill(Action action, GraphValue value) => value switch
    {
        { Source: { } source } => action with { From = source },
        { Fixed: Object asset } => action with { Subjects = One(Reference(asset, action.GameClass)) },
        { Number: { } number } => action with { Amount = number },
        { Fixed: null } => action with { Value = "Null" },
        _ => action with { Value = value.Word ?? "" },
    };

    /// <summary>The input of a node that names whom the player owes a bounty.</summary>
    public const string BountyPort = "Crime Region";

    public Action Region(GraphScope scope, GameNode node, Action action)
    {
        var region = Read(scope, node, BountyPort);
        return action with { Subjects = One(Reference(region.Fixed as Object, action.GameClass)), From = region.Source };
    }

    public Action Place(Action action, GraphValue place)
    {
        if (place.Source is { } source) return action with { From = source };
        if (place.Fixed is not WorldPosition position || GameWorld.Position(position) == null)
            throw new UnresolvedException("The node names no position.");
        _run.LeftOut(true, _owner, action.GameClass);
        return action;
    }

    public IEnumerable<Action> Effect(GraphScope scope, AddStatusEffectNode node)
    {
        var name = ClassName(node.GetType());
        var action = Blank.Action(ActionKind.ApplyEffect, name) with
        {
            Who = Who(scope, node.characterReference, name),
            Towards = node.useApplier ? Who(scope, node.applierReference, name) : null,
        };
        var effect = Read(scope, node, "Status Effect");
        // `AddStatusEffectNode.Execute` does nothing without an effect.
        if (effect.Source == null && effect.Fixed is not StatusEffectData) return Array.Empty<Action>();
        var level = Read(scope, node, "Level");
        var lifetime = Read(scope, node, "Lifetime");
        var computed = new[] { effect.Source, level.Source, lifetime.Source }.OfType<Check>().ToList();
        if (computed.Count > 0)
        {
            action = action with
            {
                Subjects = One(Reference(effect.Fixed as Object, name)),
                From = computed.Count == 1
                    ? computed[0]
                    : Blank.Check(CheckKind.Other, name) with { Name = "Effect", Checks = computed },
            };
        }
        else
        {
            action = action with
            {
                Effect = new AppliedEffect
                {
                    Effect = Reference(effect.Fixed as Object, name)
                        ?? throw new InvalidOperationException("The effect has no identity."),
                    Level = (float)level.Fixed!,
                    Lifetime = (float)lifetime.Fixed!,
                    Stacking = Values.Stacking(node.stackMode),
                },
            };
        }

        return new[] { action };
    }

    /// <summary>`ContainsItemCondition.OnCheck`, which never looks for an item that is absent.</summary>
    public Check Items(GraphScope scope, ContainsItemCondition task)
    {
        var name = ClassName(task.GetType());
        var who = Who(scope, task.character, name);
        if (task.isSingleItem)
            return task.singleItemCount <= 0
                ? Blank.Check(CheckKind.Never, name)
                : Holds(name, who, task.singleItem, task.singleItemCount);
        // The game draws from the list each time it checks.
        return Blank.Check(CheckKind.Item, name) with
        {
            Who = who,
            Subjects = Needed(task.itemList, "ContainsItemCondition.itemList"),
            Comparison = "containsAll",
        };
    }

    public Check Stats(GraphScope scope, StatCheckCondition task)
    {
        var name = ClassName(task.GetType());
        var value = Read(task.compareValue);
        return Checked(Blank.Check(CheckKind.Stat, name) with
        {
            Who = Who(scope, task.character, name),
            Subjects = Needed(task.stat, "StatCheckCondition.stat"),
            Comparison = task.compareMethod.ToString(),
            Amount = value.Number,
            ComparedWith = value.Source,
        });
    }

    /// <summary>What a node does. The game passes over it when what it names does not exist.</summary>
    public IReadOnlyList<Action> Done(GameNode node, Func<IEnumerable<Action>> actions)
    {
        try
        {
            return actions().ToList();
        }
        catch (UnresolvedException missing)
        {
            Report(missing, ClassName(node.GetType()));
            return Array.Empty<Action>();
        }
    }

    /// <summary>What sets a trigger off. It never comes when what it names does not exist.</summary>
    public Check? Awaited(GameNode node, Func<Check?> trigger)
    {
        try
        {
            return trigger();
        }
        catch (UnresolvedException missing)
        {
            Report(missing, ClassName(node.GetType()));
            return Blank.Check(CheckKind.Never, ClassName(node.GetType()));
        }
    }

    /// <summary>`ConditionTask.Check`. Null when the condition always holds.</summary>
    public Check? Task(GraphScope scope, ConditionTask? task)
    {
        if (task == null) return null;
        var name = ClassName(task.GetType());
        if (!task.isUserEnabled) return Blank.Check(CheckKind.Never, name);
        if (!TaskTypes.Conditions.TryGetValue(name, out var read)) return Unread(name, "condition");
        Check? check;
        try
        {
            check = read(this, scope, task);
        }
        catch (UnresolvedException missing)
        {
            Report(missing, name);
            check = Blank.Check(CheckKind.Never, name);
        }
        catch (Exception exception) when (exception is not MissingFieldException)
        {
            return Failed(name, exception);
        }

        return task.invert ? Logic.Not(check, name) : check;
    }

    /// <summary>What an action task does. The game passes over one that is switched off.</summary>
    public IEnumerable<Action> Actions(GraphScope scope, ActionTask? task)
    {
        if (task == null || !task.isUserEnabled) return Array.Empty<Action>();
        var name = ClassName(task.GetType());
        if (!TaskTypes.Actions.TryGetValue(name, out var read))
        {
            _run.Report(ProblemKind.UnreadNode, _owner, name, "action");
            return Array.Empty<Action>();
        }

        try
        {
            return read(this, scope, task).ToList();
        }
        catch (UnresolvedException missing)
        {
            Report(missing, name);
            return Array.Empty<Action>();
        }
        catch (Exception exception) when (exception is not MissingFieldException)
        {
            _run.Report(ProblemKind.ReadFailed, _owner, name, exception.ToString());
            return Array.Empty<Action>();
        }
    }

    private Check Failed(string name, Exception exception)
    {
        _run.Report(ProblemKind.ReadFailed, _owner, name, exception.ToString());
        return Blank.Check(CheckKind.Unread, name) with { Name = Values.Text(exception.Message) };
    }

    /// <summary>A method of the game that a graph calls to change something.</summary>
    public Action? Call(GraphScope scope, GameNode node)
    {
        var name = ClassName(node.GetType());
        var method = ReflectedMember(node) ?? throw new InvalidOperationException("The node calls a method that no longer exists.");
        switch (method)
        {
            case "SetHealthPerc": return Health("Set", 1) with { Value = "Percentage" };
            case "AddHealth": return Health("Add", 1);
            // `CharacterStatsController.Damage` takes the amount away.
            case "Damage": return Health("Subtract", 1);
            case "SetAllyPersonal":
                return Fill(To(ActionKind.ChangeAlly) with { Towards = Person(scope, Argument(1)) }, Read(scope, Argument(2)));
            case "SetRelationshipWith":
                return Fill(
                    To(ActionKind.ChangeRelationship) with { Towards = Person(scope, Argument(1)), Operation = "Set" },
                    Read(scope, Argument(2)));
            case "RemoveFromFaction": return Fill(To(ActionKind.LeaveFaction), Read(scope, Argument(1)));
            case "Destroy" when Argument(0).type == typeof(Object):
                return Named(ActionKind.Other, Read(scope, Argument(0)));
            case "Destroy": return To(ActionKind.Despawn) with { Name = "Delete" };
            case "TeleportClose": return Place(To(ActionKind.Teleport));
            case "RemoveItems":
                return Named(ActionKind.ChangeContainer, Read(scope, Argument(0))) with { Value = "Remove" };
            case "OpenDoorIfUnlocked":
                return Named(ActionKind.ChangeLock, Read(scope, Argument(0))) with { Value = "Open" };
            case "RemoveStolenGoods":
                return Blank.Action(ActionKind.TakeItem, name) with { Who = Blank.Player, Value = "StolenGoods" };
            case "ClearPlayerBounty": return Bounty("Clear");
            case "SetLastBountyJailRefusal": return Bounty("RefuseJail") with { Who = Blank.Player };
            case "Stun": return To(ActionKind.Other) with { Name = method };
            case "MarkAsPickedUp" or "Set": return Named(ActionKind.Other, Read(scope, Argument(0)));
            default:
                throw new InvalidOperationException($"No reader knows the method '{method}'.");
        }

        ValueInput Argument(int index) => Inputs(node).ElementAt(index);

        Action To(ActionKind kind) => Blank.Action(kind, name) with { Who = Person(scope, Argument(0)) };

        Action Named(ActionKind kind, GraphValue value) =>
            Blank.Action(kind, name) with { Name = method, From = value.Source };

        // The first argument is what a faction thinks of the player.
        Action Bounty(string value) =>
            Blank.Action(ActionKind.ChangeBounty, name) with { Value = value, From = Read(scope, Argument(0)).Source };

        Action Health(string operation, int index) =>
            Fill(To(ActionKind.ChangeHealth) with { Operation = operation }, Read(scope, Argument(index)));

        // This method takes a point on the map that the character stands on.
        Action Place(Action action)
        {
            var point = Read(scope, Argument(1));
            return point.Source == null
                ? throw new InvalidOperationException("The game reads a fixed point without a map here.")
                : action with { From = point.Source };
        }
    }
}

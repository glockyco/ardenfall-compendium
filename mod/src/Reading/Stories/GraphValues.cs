using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using Ardenfall;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.Questing.Nodes;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using FlowCanvas.Macros;
using FlowCanvas.Nodes;
using NodeCanvas.Framework;
using GameNode = NodeCanvas.Framework.Node;
using Object = UnityEngine.Object;

// The authors kept using nodes that the game has marked as obsolete.
#pragma warning disable CS0612, CS0618

namespace ArdenfallCompendium.Reading;

/// <summary>What an input holds: a value the author fixed, or one the game reads while it runs.</summary>
internal readonly struct GraphValue
{
    private GraphValue(object? value, Check? source)
    {
        Fixed = value;
        Source = source;
    }

    /// <summary>The authored value. It counts only when `Source` is null.</summary>
    public object? Fixed { get; }

    public Check? Source { get; }

    public static GraphValue Of(object? value) => new(value, null);

    public static GraphValue From(Check source) => new(null, source);

    public double? Number => Source == null ? NumberOf(Fixed) : null;

    /// <summary>The value as the game's own word, for one that is neither a number nor an asset.</summary>
    public string? Word => Source != null || Fixed == null || Fixed is Object || Number != null ? null : WordOf(Fixed);

    public static double? NumberOf(object? value) => value switch
    {
        int number => number,
        long number => number,
        // Through text, so that 0.1f does not become 0.10000000149.
        float number => double.Parse(number.ToString("R", CultureInfo.InvariantCulture), CultureInfo.InvariantCulture),
        double number => number,
        _ => null,
    };

    public static string? WordOf(object value) => Values.Text(value switch
    {
        RecordReference record => record.RecordID.id,
        IFormattable formattable => formattable.ToString(null, CultureInfo.InvariantCulture),
        _ => value.ToString(),
    });
}

/// <summary>Follows value connections to the constant, variable or check at their end.</summary>
internal sealed partial class GraphReader
{
    private readonly HashSet<(GraphScope, GameNode, string)> _reading = new();

    public static BinderConnection? Connection(ValueInput input) =>
        input.parent.inConnections.OfType<BinderConnection>()
            .FirstOrDefault(connection => connection.isActive && connection.targetPortID == input.ID);

    public static ValueInput Input(GameNode node, string id) =>
        ((FlowNode)node).GetInputPort(id) as ValueInput
        ?? throw new InvalidOperationException($"{ClassName(node.GetType())} has no value input '{id}'.");

    private static IEnumerable<ValueInput> Inputs(GameNode node) => ((FlowNode)node).GetInputValuePorts();

    private static ValueInput FirstInput(GameNode node) => Inputs(node).First();

    public GraphValue Read(GraphScope scope, GameNode node, string id) => Read(scope, Input(node, id));

    /// <summary>An input whose type follows from a quest.</summary>
    /// <remarks>
    /// The asset of a macro does not know its quest, so its node registers a bool input and drops the authored
    /// value of another type.
    /// </remarks>
    public GraphValue Read(GraphScope scope, GameNode node, string id, Type? type)
    {
        var input = Input(node, id);
        if (type == null || input.type == type || Connection(input) != null) return Read(scope, input);
        var values = Reflected<Dictionary<string, object>>(node, "_inputPortValues");
        return GraphValue.Of(
            values != null && values.TryGetValue(id, out var value) ? value
                : type.IsValueType ? Activator.CreateInstance(type)
                : null);
    }

    public GraphValue Read(GraphScope scope, ValueInput input)
    {
        // The game reads the authored value, not the default, when nothing is connected.
        if (Connection(input) is not { } connection) return GraphValue.Of(input.serializedValue);
        var node = connection.sourceNode;
        var port = connection.sourcePortID;
        var key = (scope, node, port);
        if (!_reading.Add(key)) throw new InvalidOperationException($"{ClassName(node.GetType())} feeds itself.");
        try
        {
            return Next(scope, node, port) is { } next ? Read(next.Scope, next.Input) : Output(scope, node, port);
        }
        finally
        {
            _reading.Remove(key);
        }
    }

    /// <summary>A parameter that is a constant or names a variable of the blackboard.</summary>
    public static GraphValue Read(BBParameter? parameter)
    {
        if (parameter == null) return GraphValue.Of(null);
        // `BBParameter.name` is null for a constant and empty for a variable nobody chose.
        if (string.IsNullOrEmpty(parameter.name)) return GraphValue.Of(parameter.GetValueBoxed());
        return GraphValue.From(Variable(parameter));
    }

    public static Check Variable(BBParameter parameter) =>
        Blank.Check(CheckKind.GraphVariable, "NodeCanvas.Framework.BBParameter") with
        {
            Name = parameter.varRef?.name ?? parameter.name,
        };

    /// <summary>The input behind an output that only hands a value on. Null for every other output.</summary>
    private (GraphScope Scope, ValueInput Input)? Next(GraphScope scope, GameNode node, string port)
    {
        switch (node)
        {
            case MacroInputNode when scope.Parent != null && scope.Wrapper!.GetInputPort(port) is ValueInput input:
                return (scope.Parent, input);
            case FlowNode call when ThisGame.IsMacroCall(call):
                var macro = scope.MacroOf(call);
                return macro?.Find<MacroOutputNode>()?.GetInputPort(port) is ValueInput output ? (macro, output) : null;
            case CustomFunctionEvent function:
                // A function that several nodes call has no single argument.
                var calls = scope.Graph!.allNodes.OfType<CustomFunctionCall>()
                    .Where(call => ReferenceEquals(call.sourceFunction, function)).ToList();
                return calls.Count == 1 && calls[0].GetInputPort(port) is ValueInput argument ? (scope, argument) : null;
            case IHaveNodeReference when IsAny(node, typeof(GetRerouteValueNode<>), typeof(GetValueFunction<>)):
                var target = ((IHaveNodeReference)node).targetReference?.Get(scope.Graph);
                return target == null ? null : (scope, FirstInput(target));
            case RelayValueOutputBase:
                var uid = Reflected<string>(node, "_sourceInputUID");
                var relay = scope.Graph!.allNodes.OfType<RelayValueInputBase>().FirstOrDefault(from => from.UID == uid);
                return relay == null ? null : (scope, FirstInput(relay));
        }

        return IsAny(node, typeof(Reroute<>)) || HandsOn.Contains(ClassName(node.GetType()))
            ? (scope, FirstInput(node))
            : null;
    }

    private static readonly HashSet<string> HandsOn = new()
    {
        ClassName(typeof(Identity<>)),
        ClassName(typeof(Cache<>)),
        ClassName(typeof(Cast<>)),
        ClassName(typeof(CastTo<>)),
        ClassName(typeof(ConvertTo<>)),
    };

    private static bool IsAny(GameNode node, params Type[] definitions) =>
        node.GetType() is { IsGenericType: true } type && definitions.Contains(type.GetGenericTypeDefinition());

    private GraphValue Output(GraphScope scope, GameNode node, string port)
    {
        if (node is ParameterVariableNode variable) return Read(variable.parameter);
        if (IsAny(node, typeof(GetRerouteValueNode<>)) && ((IHaveNodeReference)node).targetReference?.Get(scope.Graph) == null)
        {
            // `GetRerouteValueNode.GetValue` gives the default of its type when its target is gone.
            var expected = node.GetType().GetGenericArguments()[0];
            return GraphValue.Of(expected.IsValueType ? Activator.CreateInstance(expected) : null);
        }

        var type = ClassName(node.GetType());
        if (NodeTypes.Values.TryGetValue(type, out var read))
        {
            try
            {
                return GraphValue.From(Checked(read(this, scope, node, port)));
            }
            catch (UnresolvedException missing)
            {
                Report(missing, type);
                // The outputs that do not check something then give the default of their type.
                return ((FlowNode)node).GetOutputPort(port).type == typeof(bool)
                    ? GraphValue.From(Blank.Check(CheckKind.Never, type))
                    : GraphValue.Of(null);
            }
            catch (Exception exception) when (exception is not MissingFieldException)
            {
                return GraphValue.From(Failed(type, exception));
            }
        }

        if (NodeTypes.Computed.Contains(type) || NodeTypes.Steps.ContainsKey(type) || NodeTypes.Passes.ContainsKey(type))
            return GraphValue.From(Computed(scope, node, port));
        return GraphValue.From(Unread(type, port));
    }

    public Check Unread(string type, string detail)
    {
        _run.Report(ProblemKind.UnreadNode, _owner, type, detail);
        return Blank.Check(CheckKind.Unread, type) with { Name = Values.Text(detail) };
    }

    /// <summary>A value that names its class, its output and what goes into it.</summary>
    public Check Computed(GraphScope scope, GameNode node, string port)
    {
        var inputs = new List<Check>();
        Participant? who = null;
        foreach (var input in Inputs(node))
        {
            if (typeof(CharacterBase).IsAssignableFrom(input.type) || typeof(CharacterRecord).IsAssignableFrom(input.type)
                || HoldsCharacter.Contains(input.type))
            {
                who ??= Person(scope, input);
                continue;
            }

            var value = Read(scope, input);
            if (value.Source != null || value.Fixed != null) inputs.Add(Operand(value, input.name));
        }

        return Blank.Check(CheckKind.Other, ClassName(node.GetType())) with
        {
            Name = Values.Text(port),
            Who = who,
            Checks = inputs,
        };
    }

    /// <summary>The controllers through which a graph reaches a character's own values.</summary>
    private static readonly HashSet<Type> HoldsCharacter = new()
    {
        typeof(CharacterStatsController),
        typeof(CharacterRelationshipController),
        typeof(Inventory),
        typeof(RecordReference),
    };

    public Check Operand(GraphValue value, string name) => value.Source ?? Fill(
        Blank.Check(CheckKind.Constant, "FlowCanvas.ValueInput") with { Name = Values.Text(name) }, value);

    /// <summary>Puts an authored value into the member for its type.</summary>
    public Check Fill(Check check, GraphValue value) => value switch
    {
        { Source: { } source } => check with { ComparedWith = source },
        { Fixed: Object asset } => check with { Subjects = One(Reference(asset, check.GameClass)) },
        { Number: { } number } => check with { Amount = number },
        { Fixed: null } => check with { Value = "Null" },
        _ => check with { Value = value.Word ?? "" },
    };

    public static IReadOnlyList<Ref> One(Ref? reference) => reference == null ? Array.Empty<Ref>() : new[] { reference };

    /// <summary>A value where the game expects yes or no.</summary>
    public Check? Truth(GraphValue value, string gameClass)
    {
        if (value.Source == null) return value.Fixed is true ? null : Blank.Check(CheckKind.Never, gameClass);
        var source = value.Source;
        return source.Comparison == null
            && source.Kind is CheckKind.GraphVariable or CheckKind.QuestVariable or CheckKind.GlobalVariable
                ? source with { Comparison = "EqualTo", Value = "True" }
                : source;
    }

    /// <summary>An input that decides whether something happens. Null when it always holds.</summary>
    public Check? Truth(GraphScope scope, GameNode node, string id) =>
        Truth(Read(scope, node, id), ClassName(node.GetType()));

    public Check Compare(GraphValue left, string comparison, GraphValue right, string gameClass)
    {
        if (left.Source == null && right.Source != null) return Compare(right, Flipped(comparison), left, gameClass);
        if (left.Source is { Comparison: null } source)
            return Checked(Fill(source with { Comparison = comparison }, right));
        return Blank.Check(CheckKind.Other, gameClass) with
        {
            Name = comparison,
            Checks = new[] { Operand(left, "a"), Operand(right, "b") },
        };
    }

    private static string Flipped(string comparison) => comparison switch
    {
        "GreaterThan" => "LessThan",
        "GreaterOrEqualTo" => "LessOrEqualTo",
        "LessThan" => "GreaterThan",
        "LessOrEqualTo" => "GreaterOrEqualTo",
        _ => comparison,
    };

    /// <summary>Reports a check that lacks what its kind has to name.</summary>
    public Check Checked(Check check)
    {
        if (Logic.Missing(check) is { } member)
            _run.Report(ProblemKind.UnresolvedReference, _owner, check.GameClass, $"The game sets no {member} for this check.");
        return check;
    }

    /// <summary>The character that arrives through an input.</summary>
    public Participant Person(GraphScope scope, ValueInput input)
    {
        if (Connection(input) is not { } connection)
        {
            // `FlowNode.AssignSelfInstancePort` puts the owner of the graph into an empty component input.
            return input.serializedValue is RecordReference record && !record.RecordID.IsNull()
                ? Person(record, ClassName(input.parent.GetType()))
                : input.IsUnitySceneObject()
                    ? Blank.Speaker
                    : throw new UnresolvedException($"The input '{input.name}' names no character.");
        }

        var node = connection.sourceNode;
        var port = connection.sourcePortID;
        if (Next(scope, node, port) is { } next) return Person(next.Scope, next.Input);
        var type = ClassName(node.GetType());
        switch (node)
        {
            case GetCharacterNode get:
                return Who(scope, get.character, type);
            case GetCharacterObject get:
                return Who(scope, get.character, type);
            case GetCharacterFromReferenceNode or GetRecordFromReferenceNode:
                return Person(scope, FirstInput(node));
            case GetCharacterGroupCharacters group:
                var part = Part(group.characterGroupObject, type);
                return Blank.Participant(ParticipantRole.QuestObject) with
                {
                    Quest = part.Quest,
                    QuestObject = part.QuestObject,
                };
            case GetQuestVariable variable:
                var (questPart, name, _) = Variable(
                    scope, variable.customVariable, variable.customVariableQuest, variable.customVariableName,
                    variable.customVariableType, variable.variableRef, type);
                return Blank.Participant(ParticipantRole.Variable) with { Quest = questPart.Quest, Name = name };
            case ParameterVariableNode { parameter: var parameter }:
                return parameter.GetValueBoxedOrNull() is RecordReference fixedRecord && !fixedRecord.RecordID.IsNull()
                    ? Person(fixedRecord, type)
                    : Blank.Participant(ParticipantRole.Variable) with { Name = parameter.varRef?.name ?? parameter.name };
        }

        // `CharacterRecord.SpawnedCharacter`, `ForEach.Current` and the like lead back to one character or group.
        if (IsAny(node, typeof(ForEach<>)) || (ReflectedMember(node) is { } member && Leads.Contains(member)))
            return Person(scope, FirstInput(node));
        return Blank.Participant(ParticipantRole.Computed) with { Name = $"{type}.{port}" };
    }

    private static readonly HashSet<string> Leads = new()
    {
        "get_Record", "get_SpawnedCharacter", "GetReference", "GetRecord", "get_Stats", "get_Relationships",
        "get_Inventory", "get_transform", "get_Transform", "get_gameObject", "characterData", "Get",
    };

    /// <summary>The method or field that a reflected node calls.</summary>
    public static string? ReflectedMember(GameNode node) =>
        node is IReflectedWrapper wrapper ? wrapper.GetSerializedInfo()?.AsMemberInfo()?.Name : null;

    public static T? Reflected<T>(object owner, string field)
    {
        for (var type = owner.GetType(); type != null; type = type.BaseType)
        {
            var info = type.GetField(
                field,
                System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.Public
                | System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.DeclaredOnly);
            if (info != null) return (T?)info.GetValue(owner);
        }

        throw new MissingFieldException(owner.GetType().FullName, field);
    }

    /// <summary>The class name that identifies a node, without type arguments.</summary>
    /// <remarks>FlowCanvas hosts a `SimplexNode` in a wrapper, which stands for the node in it.</remarks>
    public static string ClassName(Type type)
    {
        if (type.IsGenericType && type.GetGenericTypeDefinition() == typeof(SimplexNodeWrapper<>)
            && !type.ContainsGenericParameters)
            return ClassName(type.GetGenericArguments()[0]);
        var name = (type.IsGenericType ? type.GetGenericTypeDefinition() : type).FullName!;
        var arity = name.IndexOf('`');
        return arity < 0 ? name : name.Substring(0, arity);
    }
}

internal static class ParameterExtensions
{
    /// <summary>The constant of a parameter, or null when it names a variable.</summary>
    public static object? GetValueBoxedOrNull(this BBParameter parameter) =>
        string.IsNullOrEmpty(parameter.name) ? parameter.GetValueBoxed() : null;
}

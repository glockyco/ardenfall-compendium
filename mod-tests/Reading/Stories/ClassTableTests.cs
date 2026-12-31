using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Reflection.PortableExecutable;
using Ardenfall.Conditions;
using Ardenfall.Dialog.Nodes;
using Ardenfall.Events;
using ArdenfallCompendium.Reading;
using FlowCanvas.Nodes;
using NodeCanvas.Framework;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Stories;

/// <summary>A new class in the game must fail here, before it goes missing from a conversation.</summary>
public sealed class ClassTableTests
{
    private static readonly IReadOnlyList<Type> Loaded = Load();

    private static readonly IReadOnlyList<Type> Game =
        Loaded.Where(type => type is { IsClass: true, IsAbstract: false }).ToList();

    private static readonly Type[] Roots =
    {
        typeof(CharacterCondition), typeof(GlobalCondition), typeof(GlobalEvent), typeof(Node), typeof(SimplexNode), typeof(Task),
    };

    /// <summary>The game's classes, without those that build on an assembly the mod does not reference.</summary>
    private static IReadOnlyList<Type> Load()
    {
        try
        {
            return typeof(SpeakFlowNode).Assembly.GetTypes();
        }
        catch (ReflectionTypeLoadException exception)
        {
            return exception.Types.OfType<Type>().ToList();
        }
    }

    [Fact]
    public void NoClassThatFailsToLoadBelongsInATable()
    {
        var roots = Roots.SelectMany(root => Loaded.Where(root.IsAssignableFrom).Append(root)).Select(type => type.Name).ToHashSet();
        var loaded = Loaded.Select(type => type.MetadataToken).ToHashSet();
        using var file = new PEReader(File.OpenRead(typeof(SpeakFlowNode).Assembly.Location));
        var metadata = file.GetMetadataReader();
        var missing = metadata.TypeDefinitions.Where(handle => !loaded.Contains(MetadataTokens.GetToken(handle)))
            .Select(metadata.GetTypeDefinition)
            .Where(type => roots.Contains(Name(type.BaseType)))
            .Select(type => metadata.GetString(type.Name));

        Assert.Empty(missing.ToList());

        string Name(EntityHandle handle) => handle.IsNil ? "" : handle.Kind switch
        {
            HandleKind.TypeDefinition => metadata.GetString(metadata.GetTypeDefinition((TypeDefinitionHandle)handle).Name),
            HandleKind.TypeReference => metadata.GetString(metadata.GetTypeReference((TypeReferenceHandle)handle).Name),
            _ => "",
        };
    }

    [Fact]
    public void EveryNodeClassOfTheGameHasAPlace()
    {
        var known = NodeTypes.Values.Keys.Concat(NodeTypes.Computed).Concat(NodeTypes.Steps.Keys).Concat(NodeTypes.Passes.Keys)
            .Concat(NodeTypes.Wiring).Concat(NodeTypes.Ignored.Keys).Concat(NodeTypes.NotYetUsed.Keys).ToHashSet();
        var nodes = Game.Where(type => typeof(Node).IsAssignableFrom(type) || typeof(SimplexNode).IsAssignableFrom(type)).ToList();

        Assert.NotEmpty(nodes);
        Assert.Empty(nodes.Select(GraphReader.ClassName).Where(name => !known.Contains(name)).ToList());
    }

    [Fact]
    public void EveryConditionAndEventClassOfTheGameHasAPlace()
    {
        var types = Game.Where(type => typeof(CharacterCondition).IsAssignableFrom(type)
            || typeof(GlobalCondition).IsAssignableFrom(type) || typeof(GlobalEvent).IsAssignableFrom(type)).ToList();

        Assert.NotEmpty(types);
        Assert.Empty(types.Except(Checks.Known));
    }

    [Fact]
    public void NoClassIsBothReadAndIgnored()
    {
        var tables = new[]
        {
            NodeTypes.Steps.Keys, NodeTypes.Passes.Keys, NodeTypes.Wiring.AsEnumerable(), NodeTypes.Ignored.Keys,
        };
        Assert.Empty(tables.SelectMany(table => table).GroupBy(name => name).Where(group => group.Count() > 1)
            .Select(group => group.Key).ToList());
    }

    [Fact]
    public void EveryTaskClassOfTheGameHasAPlace()
    {
        var tasks = Game.Where(type => typeof(Task).IsAssignableFrom(type)).Select(GraphReader.ClassName).ToList();

        Assert.NotEmpty(tasks);
        Assert.Empty(tasks.Where(name => !TaskTypes.Conditions.ContainsKey(name) && !TaskTypes.Actions.ContainsKey(name)
            && !TaskTypes.Ignored.ContainsKey(name) && !NodeTypes.NotYetUsed.ContainsKey(name)).ToList());
    }

    [Fact]
    public void NoTableNamesAClassThatTheGameNoLongerHas()
    {
        var names = Game.Select(GraphReader.ClassName).ToHashSet();
        Assert.Empty(TaskTypes.Ignored.Keys.Where(name => !names.Contains(name)).ToList());
    }
}

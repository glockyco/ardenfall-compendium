using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Reflection.Emit;
using Ardenfall;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// What the code of a type of the game touches. The checks for new types ask here, because a type that watches
/// the player or switches objects has neither a common parent nor a common field. The readers of spawners ask
/// here, because only the code says whether a character gets a new seed.
/// </summary>
public static class GameCode
{
    private const BindingFlags Declared = BindingFlags.Instance | BindingFlags.Static | BindingFlags.Public
        | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;

    private static readonly HashSet<string> Callbacks = new(StringComparer.Ordinal) { "OnTriggerEnter", "OnTriggerStay" };

    private static readonly Dictionary<short, OpCode> Codes = typeof(OpCodes)
        .GetFields(BindingFlags.Public | BindingFlags.Static)
        .Select(field => (OpCode)field.GetValue(null))
        .ToDictionary(code => code.Value);

    private static readonly Dictionary<Type, bool> Watches = new();
    private static readonly Dictionary<Type, bool> Switches = new();
    private static readonly Dictionary<Type, bool> Seeds = new();

    /// <summary>
    /// True for a type that has a trigger callback, is a volume, or asks for the player or the camera.
    /// </summary>
    public static bool WatchesPlayer(Type component) => Known(Watches, component, type =>
        typeof(VolumeVisual.IVolumeVisual).IsAssignableFrom(type)
        || Methods(type).Any(method => Callbacks.Contains(method.Name) || Uses(method).Any(use => IsPlayer(use.Member))));

    /// <summary>True for a type that calls `GameObject.SetActive`.</summary>
    public static bool SwitchesObjects(Type component) => Known(Switches, component, type =>
        Methods(type).SelectMany(Uses).Any(use =>
            use.Member.DeclaringType == typeof(GameObject) && use.Member.Name == nameof(GameObject.SetActive)));

    /// <summary>
    /// True for a type that draws a random seed for the characters that it creates. Without one the seed is 0, and
    /// the items of a character are the same each time.
    /// </summary>
    public static bool DrawsSeed(Type creator) => Known(Seeds, creator, type => Methods(type).Any(method =>
        Uses(method).Any(IsSeedStored) && Uses(method).Any(IsRandomNumber)));

    private static bool IsSeedStored((OpCode Code, MemberInfo Member) use) =>
        use.Code == OpCodes.Stfld
        && use.Member.DeclaringType == typeof(CharacterInstanceData)
        && use.Member.Name == nameof(CharacterInstanceData.characterSeed);

    private static bool IsRandomNumber((OpCode Code, MemberInfo Member) use) =>
        use.Member.DeclaringType == typeof(UnityEngine.Random);

    private static bool IsPlayer(MemberInfo member) =>
        (member.DeclaringType == typeof(PlayerCharacter) && member.Name == nameof(PlayerCharacter.instance))
        || (member.DeclaringType == typeof(CameraManager)
            && member.Name.StartsWith("get_" + nameof(CameraManager.CurrentCamera), StringComparison.Ordinal));

    private static bool Known(Dictionary<Type, bool> answers, Type type, Func<Type, bool> ask) =>
        answers.TryGetValue(type, out var answer) ? answer : answers[type] = ask(type);

    /// <summary>The methods of a type, of the game classes it inherits from and of its closures and coroutines.</summary>
    private static IEnumerable<MethodBase> Methods(Type component)
    {
        for (var type = component; type != null && type.Assembly == typeof(PlayerCharacter).Assembly; type = type.BaseType)
        {
            foreach (var part in new[] { type }.Concat(type.GetNestedTypes(Declared).Where(IsMadeByCompiler)))
            {
                foreach (var method in part.GetMethods(Declared)) yield return method;
            }
        }
    }

    private static bool IsMadeByCompiler(Type type) => type.Name.StartsWith("<", StringComparison.Ordinal);

    /// <summary>The methods and fields that the code of a method names, each with what the code does there.</summary>
    private static IEnumerable<(OpCode Code, MemberInfo Member)> Uses(MethodBase method)
    {
        var code = Found(method.GetMethodBody)?.GetILAsByteArray();
        if (code == null) yield break;
        for (var at = 0; at < code.Length;)
        {
            var wide = code[at] == 0xFE;
            var operation = Codes[wide ? (short)(0xFE00 | code[at + 1]) : code[at]];
            at += wide ? 2 : 1;
            if (operation.OperandType is OperandType.InlineMethod or OperandType.InlineField or OperandType.InlineTok
                && Resolve(method, BitConverter.ToInt32(code, at)) is { } member)
                yield return (operation, member);
            at += operation.OperandType switch
            {
                OperandType.InlineNone => 0,
                OperandType.ShortInlineBrTarget or OperandType.ShortInlineI or OperandType.ShortInlineVar => 1,
                OperandType.InlineVar => 2,
                OperandType.InlineI8 or OperandType.InlineR => 8,
                OperandType.InlineSwitch => 4 + 4 * BitConverter.ToInt32(code, at),
                _ => 4,
            };
        }
    }

    private static MemberInfo? Resolve(MethodBase method, int token) => Found(() => method.Module.ResolveMember(
        token,
        method.DeclaringType!.IsGenericType ? method.DeclaringType.GetGenericArguments() : null,
        method.IsGenericMethod ? method.GetGenericArguments() : null));

    /// <summary>Null for something whose assembly is not there. In the game every assembly is.</summary>
    private static T? Found<T>(Func<T?> read)
        where T : class
    {
        try
        {
            return read();
        }
        catch (Exception exception) when (exception is System.IO.IOException or TypeLoadException or BadImageFormatException)
        {
            return null;
        }
    }
}

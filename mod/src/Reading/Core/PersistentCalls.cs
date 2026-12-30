using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Ardenfall;
using UnityEngine;
using UnityEngine.Events;

namespace ArdenfallCompendium.Reading;

/// <summary>A call that the author of a scene attached to an event.</summary>
/// <param name="Argument">The fixed yes or no that the call passes, which counts only for a method that takes one.</param>
public sealed record PersistentCall(Object Target, string Method, bool Argument);

/// <summary>Reads the calls of `UnityEvent`s, whose arguments Unity keeps to itself.</summary>
public static class PersistentCalls
{
    private const BindingFlags Any = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;

    private static readonly FieldInfo Group = Field(typeof(UnityEventBase), "m_PersistentCalls");
    private static readonly FieldInfo Calls = Field(Group.FieldType, "m_Calls");
    private static readonly System.Type Call = Calls.FieldType.GetGenericArguments()[0];
    private static readonly FieldInfo Arguments = Field(Call, "m_Arguments");
    private static readonly FieldInfo Bool = Field(Arguments.FieldType, "m_BoolArgument");

    /// <summary>The calls that name a target and a method and are switched on.</summary>
    public static IReadOnlyList<PersistentCall> Of(UnityEventBase? source)
    {
        var calls = new List<PersistentCall>();
        if (source == null) return calls;
        var arguments = ((IEnumerable)Calls.GetValue(Group.GetValue(source))).Cast<object>().Select(Arguments.GetValue).ToList();
        for (var index = 0; index < source.GetPersistentEventCount(); index++)
        {
            var target = source.GetPersistentTarget(index);
            var method = source.GetPersistentMethodName(index);
            if (target == null || string.IsNullOrEmpty(method)
                || source.GetPersistentListenerState(index) == UnityEventCallState.Off)
                continue;
            calls.Add(new PersistentCall(target, method, (bool)Bool.GetValue(arguments[index])));
        }

        return calls;
    }

    private static readonly System.Type[] Events = { typeof(UnityEventBase) };
    private static readonly Dictionary<System.Type, bool> HoldsEvents = new();

    /// <summary>The calls of every event that a component holds, also inside its lists and settings.</summary>
    public static IReadOnlyList<PersistentCall> In(MonoBehaviour component)
    {
        // Most types hold none, and some hold thousands of numbers.
        if (!HoldsEvents.TryGetValue(component.GetType(), out var holds))
            HoldsEvents[component.GetType()] = holds = SavedFields.CanHold(component.GetType(), Events);
        if (!holds) return System.Array.Empty<PersistentCall>();
        return SavedFields.In(component).OfType<UnityEventBase>().SelectMany(Of).ToList();
    }

    private static FieldInfo Field(System.Type type, string name) =>
        type.GetField(name, Any) ?? throw new System.MissingFieldException(type.FullName, name);
}

/// <summary>What the targets of an event do to a player.</summary>
public static class EventTargets
{
    private static readonly HiddenField<AddStatusEffectToPlayer, List<LeveledStatusEffect>> Added = new("statusEffectsToApply");

    private static readonly HashSet<System.Type> Shows = new()
    {
        typeof(VFXTrigger), typeof(Ardenfall.Audio.ArdenAudioPlayer), typeof(Ardenfall.Utility.PlayAnimation), typeof(ParticleSystem),
        // `SwitchReader` looks at the rows below the object.
        typeof(GameObject),
    };

    /// <summary>Whether a target changes only what the player sees and hears.</summary>
    public static bool OnlyShows(Object target) => Shows.Contains(target.GetType());

    /// <summary>The effects that a target gives the player.</summary>
    public static IReadOnlyList<LeveledStatusEffect> Given(AddStatusEffectToPlayer target) => Added.Of(target);
}

/// <summary>The values that Unity saves with a component, down through its lists and the game's own classes.</summary>
public static class SavedFields
{
    private const BindingFlags Own =
        BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;

    public static IEnumerable<object> In(MonoBehaviour component) => Fields(component, 0);

    private static IEnumerable<object> Fields(object owner, int depth)
    {
        // Unity itself stops saving at this depth.
        if (depth > 10) yield break;
        for (var type = owner.GetType(); type != null && type.Assembly == typeof(PlayerCharacter).Assembly; type = type.BaseType)
        {
            foreach (var field in type.GetFields(Own).Where(IsSaved))
            {
                foreach (var value in Values(field.GetValue(owner), depth)) yield return value;
            }
        }
    }

    /// <summary>
    /// Whether a component of this type can hold a value of one of the wanted types, by its fields and those of
    /// the game's own classes in them.
    /// </summary>
    public static bool CanHold(System.Type component, IReadOnlyList<System.Type> wanted) =>
        CanHold(component, wanted, new HashSet<System.Type>());

    private static bool CanHold(System.Type type, IReadOnlyList<System.Type> wanted, HashSet<System.Type> seen)
    {
        for (var level = type; level != null && level != typeof(MonoBehaviour) && level != typeof(object); level = level.BaseType)
        {
            foreach (var field in level.GetFields(Own))
            {
                if (IsSaved(field) && LeadsTo(field.FieldType, wanted, seen)) return true;
            }
        }

        return false;
    }

    private static bool LeadsTo(System.Type type, IReadOnlyList<System.Type> wanted, HashSet<System.Type> seen)
    {
        if (type.IsArray) return LeadsTo(type.GetElementType()!, wanted, seen);
        if (type.IsGenericType && type.GetGenericArguments().Any(argument => LeadsTo(argument, wanted, seen))) return true;
        if (wanted.Any(content => content.IsAssignableFrom(type))) return true;
        // Unity saves another object as a reference, so what that object holds is not part of this one.
        if (typeof(Object).IsAssignableFrom(type) || type.Assembly != typeof(PlayerCharacter).Assembly || type.IsEnum)
            return false;
        return seen.Add(type) && CanHold(type, wanted, seen);
    }

    private static bool IsSaved(FieldInfo field) =>
        !field.IsNotSerialized
        && (field.IsPublic
            || field.IsDefined(typeof(SerializeField), inherit: false)
            || field.IsDefined(typeof(SerializeReference), inherit: false));

    private static IEnumerable<object> Values(object? value, int depth)
    {
        switch (value)
        {
            case null:
            case Object asset when asset == null:
                yield break;
            case Object or UnityEventBase:
                yield return value;
                yield break;
            case IList list:
                foreach (var entry in list)
                {
                    foreach (var inner in Values(entry, depth + 1)) yield return inner;
                }

                yield break;
            default:
                if (value.GetType().Assembly != typeof(PlayerCharacter).Assembly || value.GetType().IsEnum) yield break;
                foreach (var inner in Fields(value, depth + 1)) yield return inner;
                yield break;
        }
    }
}

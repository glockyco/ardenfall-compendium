using System;
using System.Reflection;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads members that the game keeps private or that a tooltip names in its data.</summary>
internal static class Members
{
    private const BindingFlags Declared =
        BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;

    /// <summary>Throws when the game no longer has the field.</summary>
    public static T Field<T>(object target, string name) =>
        Find(target.GetType(), type => type.GetField(name, Declared)) is { } field
            ? (T)field.GetValue(target)
            : throw new MissingFieldException(target.GetType().FullName, name);

    /// <summary>
    /// The value of a field, or else of a property, as `StringTooltip.GetValueFromField` looks it up. Null
    /// when there is neither.
    /// </summary>
    public static object? Value(object target, string name) =>
        Find(target.GetType(), type => type.GetField(name, Declared))?.GetValue(target)
        ?? Find(target.GetType(), type => type.GetProperty(name, Declared))?.GetValue(target);

    // A lookup on the class itself leaves out the private members of its base classes.
    private static TMember? Find<TMember>(Type? type, Func<Type, TMember?> find)
        where TMember : MemberInfo
    {
        for (; type != null; type = type.BaseType)
        {
            if (find(type) is { } member) return member;
        }

        return null;
    }
}

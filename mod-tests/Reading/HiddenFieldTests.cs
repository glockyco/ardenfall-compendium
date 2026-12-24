using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading;

public sealed class HiddenFieldTests
{
    /// <summary>A reader looks its hidden fields up when its class is first used, which is late in an export.</summary>
    [Fact]
    public void TheGameHasEveryHiddenFieldThatAReaderNames()
    {
        const BindingFlags statics = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
        var readers = typeof(HiddenField<,>).Assembly.GetTypes()
            .Where(type => !type.IsGenericTypeDefinition && type.GetFields(statics).Any(field =>
                field.FieldType.IsGenericType && field.FieldType.GetGenericTypeDefinition() == typeof(HiddenField<,>)))
            .ToList();

        Assert.NotEmpty(readers);
        Assert.All(readers, reader => RuntimeHelpers.RunClassConstructor(reader.TypeHandle));
    }
}

using System;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Items;

public sealed class SpellActionTests
{
    private static readonly Ref Owner = new() { Kind = Kind.Spell, Id = "spell" };

    /// <summary>The page of the spell would say nothing about such an effect.</summary>
    [Fact]
    public void Effects_of_unknown_classes_stop_the_export_and_are_all_named()
    {
        var run = GameObjects.Run();
        var actions = new SpellActions(run, Owner);

        actions.Read(Effect<RunGraphSpellEffect>(), GameObjects.Alive<SpellData>());
        actions.Read(Effect<TriggerOnThrowingHitEnchantment>(), GameObjects.Alive<EnchantmentData>());

        var refusal = Assert.Throws<ExportRefusal>(() => SpellActions.RequireKnown(run));
        Assert.Contains($"{nameof(RunGraphSpellEffect)}, {nameof(TriggerOnThrowingHitEnchantment)}", refusal.Message);
    }

    [Fact]
    public void An_effect_that_only_makes_a_sound_is_known()
    {
        var run = GameObjects.Run();

        var action = new SpellActions(run, Owner).Read(Effect<SoundsSpellEffect>(), GameObjects.Alive<SpellData>());

        Assert.Equal(nameof(SoundsSpellEffect), action.GameClass);
        SpellActions.RequireKnown(run);
    }

    private class FrostProjectile : ProjectileSpellEffect
    {
    }

    [Fact]
    public void A_class_that_derives_from_a_known_one_counts_as_unknown()
    {
        Assert.True(SpellActions.IsVariant(typeof(FrostProjectile)));
        Assert.False(SpellActions.IsVariant(typeof(ProjectileSpellEffect)));
        // Its parent is only a part that several effects share.
        Assert.False(SpellActions.IsVariant(typeof(SummonDecoySpellEffect)));
    }

    private static T Effect<T>() => (T)System.Runtime.CompilerServices.RuntimeHelpers.GetUninitializedObject(typeof(T));
}

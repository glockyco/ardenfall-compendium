using Ardenfall;
using Ardenfall.ChemistryEngine;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class VinesReader : ISceneReader
{
    private static readonly HiddenField<DestructableVines, Element> Weakness = new("weakness");
    private static readonly HiddenField<DestructableVines, DamageType> WeaknessDamage = new("weaknessDamage");
    private static readonly HiddenField<DestructableVines, float> MaxHealth = new("maxHealth");
    private static readonly HiddenField<DestructableVines, int> GiveXp = new("giveXP");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Vines,
            rows.Vines,
            cell.All<DestructableVines>(),
            (vines, owner, placed) => new Vines
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                WeakTo = Weakness.Of(vines) is { } element && element != null ? element.name : null,
                HarmedBy = AttackReader.DamageTypeName(WeaknessDamage.Of(vines)),
                Health = MaxHealth.Of(vines),
                Experience = GiveXp.Of(vines),
            });
}

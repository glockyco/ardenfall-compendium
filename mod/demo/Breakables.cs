using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Reads what a player breaks for a reward. In the Demo one component stands for vines, which give experience,
/// and for pots, which drop items. Most pots name no list and give nothing.
/// </summary>
public sealed class BreakableReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var breakables = cell.All<SimpleDestructable>().ToLookup(breakable => breakable.giveXPOnDestroy != 0);
        cell.Each(run, Kind.Vines, rows.Vines, breakables[true], (vines, owner, placed) =>
        {
            run.LeftOut(PlacingComponents.Drops(vines), owner, "SimpleDestructable.dropItemLists of vines");
            run.LeftOut(vines.damageTypeBlacklist.Count > 0, owner, "SimpleDestructable.damageTypeBlacklist");
            run.LeftOut(vines.damageTypeWhitelist.Count > 1, owner, "SimpleDestructable.damageTypeWhitelist");
            return new Vines
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                WeakTo = null,
                HarmedBy = AttackReader.DamageTypeName(vines.damageTypeWhitelist.FirstOrDefault()),
                Health = vines.maxHealth.GetValue(vines.level.GetValue(vines.transform.position, cell.Map)),
                Experience = vines.giveXPOnDestroy,
            };
        });

        cell.Each(run, Kind.Container, rows.Containers, breakables[false].Where(PlacingComponents.Drops), (pot, owner, placed) =>
            new Contract.Container
            {
                Id = owner.Id,
                GameClass = pot.GetType().Name,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Name = Values.Text(pot.GetComponent<INamedObject>()?.GetName()),
                OpenText = null,
                Level = Values.Level(pot.dropItemsLevel),
                Lock = null,
                LootLists = run.Refs(pot.dropItemLists, owner, "SimpleDestructable.dropItemLists")
                    .Select(list => new CountedRef { Ref = list, Count = 1 }).ToList(),
                Items = Values.Counted(run, pot.dropAdditionalItems, owner, "SimpleDestructable.dropAdditionalItems"),
                Body = null,
                Shop = null,
                Owners = Array.Empty<Ref>(),
                IsOwned = false,
            });
    }
}

public static partial class PlacingComponents
{
    static partial void AddOwn()
    {
        Read.Add(typeof(SimpleDestructable));
        Idle.Remove(typeof(SimpleDestructable));
    }
}

using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the places where a player brews or cooks.</summary>
/// <remarks>
/// Only `AlchemyInteractive.OnInteract` opens the list of recipes with a button to brew. The journal opens it without
/// one unless an enchantment allows it.
/// </remarks>
public sealed class CraftingStationReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.CraftingStation,
            rows.CraftingStations,
            cell.All<AlchemyInteractive>(),
            (station, owner, placed) => new CraftingStation
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Name = Values.Text(station.alchemyName),
                Craft = station.isCooking ? Craft.Cooking : Craft.Alchemy,
            });
}

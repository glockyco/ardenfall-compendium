using System.Collections.Generic;
using Ardenfall;
using UnityEngine;

namespace ArdenfallCompendium.Export;

/// <summary>The authored world, as the main menu can reach it without a save.</summary>
public static class MenuWorld
{
    /// <summary>
    /// Loads the cell list of each map. `MapData.cells` loads it in one go on first use, with all that it
    /// refers to, so asking for the same resource ahead keeps that out of a single frame.
    /// </summary>
    public static IEnumerable<object?> Load()
    {
        foreach (var map in ArdenfallMasterData.Instance.worldData.maps)
        {
            var request = Resources.LoadAsync("generatedassets_" + map.id);
            while (!request.isDone) yield return FrameSlices.NextFrame;
            if (request.asset == null)
                throw new ExportRefusal("mapWithoutCells", $"Map '{map.id}' has no cell list in this build.");
            // The map keeps the list from here on.
            _ = map.cells;
            yield return null;
        }
    }
}

using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Demo;

/// <summary>Asks for the items of every definition at each level.</summary>
public sealed class LoadoutsReader : IReader<Loadout>
{
    public IEnumerable<Loadout> Read(ReadingRun run)
    {
        var lastLevel = Carried.LastLevelOfWeights();
        return CharacterRows.Of(
                run, BuiltLookupTable.GetAssetsOfType<CharacterData>(),
                (data, id) => new Steps(id, Carried.ByLevel(run, data, lastLevel, id)))
            .Where(steps => steps.Items.Count > 1)
            .SelectMany(steps => steps.Items.Select(step => new Loadout
            {
                Character = steps.Id,
                FromLevel = step.FromLevel,
                Carries = step.Items,
            }));
    }

    private sealed record Steps(Ref Id, IReadOnlyList<(int FromLevel, IReadOnlyList<CarriedItem> Items)> Items);
}

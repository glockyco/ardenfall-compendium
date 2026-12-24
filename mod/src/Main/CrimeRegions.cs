using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Crime;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class CrimeRegionReader : IReader<CrimeRegion>
{
    public IEnumerable<CrimeRegion> Read(ReadingRun run)
    {
        foreach (var region in BuiltLookupTable.GetAssetsOfType<CrimeRegionAsset>())
        {
            if (AssetIdentity.Of(region) is not { } owner) continue;
            var row = run.Row(owner, nameof(CrimeRegionAsset), () => new CrimeRegion
            {
                Id = owner.Id,
                Name = Values.Text(region.regionName),
                Subtext = Values.Text(region.regionSubtext),
                Prisons = region.crimePrisonLocations.Select(prison => new Prison
                {
                    Position = GameWorld.Position(prison.bountyPrisonPosition),
                    // `SceneLinks` drops the reference when no scene holds the container.
                    StolenGoods = prison.containerReference.IsValid()
                        ? new Ref { Kind = Kind.Container, Id = prison.containerReference.guid }
                        : null,
                }).ToList(),
            });
            if (row != null) yield return row;
        }
    }
}

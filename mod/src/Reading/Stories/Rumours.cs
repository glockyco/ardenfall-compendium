using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class RumoursReader : IReader<Rumour>
{
    public IEnumerable<Rumour> Read(ReadingRun run)
    {
        foreach (var rumour in BuiltLookupTable.GetAssetsOfType<RumorData>())
        {
            if (AssetIdentity.Of(rumour) is not { } id)
            {
                run.Report(ProblemKind.UnresolvedReference, null, nameof(RumorData), rumour.name);
                continue;
            }

            if (run.Row(id, nameof(RumorData), () => Read(run, rumour, id)) is { } row) yield return row;
        }
    }

    private static Rumour Read(ReadingRun run, RumorData rumour, Ref id)
    {
        var events = rumour.selfTriggerEvents.Where(start => start != null).ToList();
        return new Rumour
        {
            Id = id.Id,
            AlwaysActive = rumour.alwaysActive,
            StartedBy = Checks.Read(run, events, id),
            Duration = events.Count > 0 ? rumour.selfTriggerDuration.Seconds : null,
            FirstMatchOnly = rumour.pickFirstValid,
            // `RumorManager.TryGetRumorStatement` passes over a line without a text.
            Lines = rumour.dialogs.Where(line => line.statements.Count > 0).Select(line => new RumourLine
            {
                Texts = line.statements.Select(statement => statement.text ?? "").ToList(),
                Conditions = Checks.Read(run, line.npcConditions, ParticipantRole.Speaker, id)
                    .Concat(Checks.Read(run, line.playerConditions, ParticipantRole.Player, id))
                    .Concat(Checks.Read(run, line.globalConditions, id))
                    .ToList(),
            }).ToList(),
        };
    }
}

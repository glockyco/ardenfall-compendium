using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using KnowledgeEntry = ArdenfallCompendium.Contract.KnowledgeEntry;

namespace ArdenfallCompendium.Reading;

public sealed class KnowledgeReader : IReader<KnowledgeEntry>
{
    public IEnumerable<KnowledgeEntry> Read(ReadingRun run) =>
        CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<KnowledgeAsset>(), (knowledge, id) =>
        {
            // `KnowledgeManager.OnCharacterKill`.
            var defeats = knowledge.enableCharacterTarget && knowledge.characterKillCount > 0
                ? knowledge.characterTarget
                : null;
            run.LeftOut(!string.IsNullOrEmpty(knowledge.description), id, "KnowledgeAsset.description");
            run.LeftOut(knowledge.tutorial != null, id, "KnowledgeAsset.tutorial");
            return new KnowledgeEntry
            {
                Id = id.Id,
                Name = Values.Text(knowledge.knowledgeName),
                Category = knowledge.category.ToString(),
                Entries = knowledge.entries.Select(entry => entry.content).ToList(),
                UnlockedByDefeating = run.Refs(defeats?.whitelistCharacterDatas, id, "KnowledgeAsset.characterTarget"),
                ExceptDefeating = run.Refs(defeats?.blacklistCharacterDatas, id, "KnowledgeAsset.characterTarget"),
                DefeatsNeeded = defeats == null ? null : knowledge.characterKillCount,
            };
        });
}

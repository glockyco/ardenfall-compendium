using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class SpellsReader : IReader<Spell>
{
    public IEnumerable<Spell> Read(ReadingRun run)
    {
        foreach (var row in Rows(run)) yield return row;
        SpellActions.RequireKnown(run);
    }

    private static IEnumerable<Spell> Rows(ReadingRun run) =>
        AssetRows.Read<SpellData, Spell>(run, (spell, self) => new Spell
        {
            Id = self.Id,
            AssetName = spell.name,
            Name = Values.Text(spell.spellName),
            Icon = run.Icon(spell.icon, spell.Color?.IconColor),
            Skill = run.Ref(spell.statType, self, "SpellData.statType"),
            Illegal = spell.isIlligal,
            Tooltip = Tooltips.Read(spell.tooltip, spell.Spells),
            Slots = Levels.Slots(spell),
            Casts = spell.Spells
                .Select(effect => new SpellCast
                {
                    WhenEquipped = effect.castMode.HasFlag(SpellData.SpellCastMode.Equipped),
                    WhenQuickCast = effect.castMode.HasFlag(SpellData.SpellCastMode.Quickcast),
                    Action = new SpellActions(run, self).Read(effect, spell),
                })
                .ToList(),
        });
}

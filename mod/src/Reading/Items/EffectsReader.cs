using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using LifeMode = Ardenfall.StatusEffectData.StatusCharacterLifeMode;

namespace ArdenfallCompendium.Reading;

public sealed class EffectsReader : IReader<Contract.Effect>
{
    public IEnumerable<Contract.Effect> Read(ReadingRun run) =>
        AssetRows.Read<StatusEffectData, Contract.Effect>(run, (effect, self) => new Contract.Effect
        {
            Id = self.Id,
            Name = Values.Text(effect.statusEffectName),
            Icon = run.Icon(effect.statusEffectIcon, effect.Color?.IconColor),
            Hostile = effect.isHostile,
            Negative = effect.isNegative,
            Disease = effect.isDisease,
            MinLevel = effect.minLevel,
            Tooltip = Tooltips.Read(effect.tooltip, effect.effects),
            AppliesTo = Enum.GetValues(typeof(LifeMode))
                .Cast<LifeMode>()
                .Where(mode => (effect.onlyApplyToLifeMode & mode) != 0)
                .Select(mode => mode.ToString())
                .ToList(),
            ActionClasses = effect.effects.Select(action => action.GetType().Name).ToList(),
            Changes = Changes(run, effect, self),
        });

    private static IReadOnlyList<EffectChange> Changes(ReadingRun run, StatusEffectData effect, Ref owner)
    {
        var changes = new List<EffectChange>();
        foreach (var change in effect.modifyStatusEffects)
        {
            if (run.Ref(change.statusEffect, owner, "StatusEffectData.modifyStatusEffects") is not { } other) continue;
            changes.Add(new EffectChange
            {
                Effect = other,
                Added = Levels.Of(change.levelAdder),
                Multiplier = Levels.Of(change.levelMultiplier),
                MinLevel = change.minLevel,
                WhileActive = change.modifyWhileActive,
            });
        }

        return changes;
    }
}

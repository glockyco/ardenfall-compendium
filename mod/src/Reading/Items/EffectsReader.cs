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
        AssetRows.Read<StatusEffectData, Contract.Effect>(run, (effect, self) =>
        {
            run.LeftOut(effect.isDisease, self, "StatusEffectData.isDisease");
            return new Contract.Effect
            {
                Id = self.Id,
                Name = Values.Text(effect.statusEffectName),
                Icon = run.Icon(effect.statusEffectIcon, effect.Color?.IconColor),
                Hostile = effect.isHostile,
                Negative = effect.isNegative,
                MinLevel = effect.minLevel,
                Tooltip = Tooltips.Read(effect.tooltip, effect.effects),
                AppliesTo = Enum.GetValues(typeof(LifeMode))
                    .Cast<LifeMode>()
                    .Where(mode => (effect.onlyApplyToLifeMode & mode) != 0)
                    .Select(mode => mode.ToString())
                    .ToList(),
                ActionClasses = effect.effects.Select(action => action.GetType().Name).ToList(),
                Changes = Changes(run, effect, self),
                StatChanges = effect.effects.OfType<ModStatEffect>()
                    .Select(change => run.Ref(change.stat, self, "ModStatEffect.stat") is { } stat
                        ? new StatChange { Stat = stat, IsFactor = !change.addition, Amount = Levels.Of(change.modification) }
                        : null)
                    .OfType<StatChange>().ToList(),
                Touches = effect.effects.OfType<SpawnPrefabOnSelfEffect>()
                    .SelectMany(new SpellActions(run, self).Touches).ToList(),
            };
        });

    private static IReadOnlyList<EffectChange> Changes(ReadingRun run, StatusEffectData effect, Ref owner)
    {
        var changes = new List<EffectChange>();
        foreach (var change in effect.modifyStatusEffects)
        {
            // Without the flag, a change passes over an effect that starts later.
            run.LeftOut(!change.modifyWhileActive, owner, "StatusEffectData.modifyStatusEffects.modifyWhileActive");
            if (run.Ref(change.statusEffect, owner, "StatusEffectData.modifyStatusEffects") is not { } other) continue;
            changes.Add(new EffectChange
            {
                Effect = other,
                Added = Levels.Of(change.levelAdder),
                Multiplier = Levels.Of(change.levelMultiplier),
                MinLevel = change.minLevel,
            });
        }

        return changes;
    }
}

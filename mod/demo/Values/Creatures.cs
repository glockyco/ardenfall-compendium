using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Demo;

/// <summary>Asks for the health and the damage of every definition at every level that occurs.</summary>
public sealed class CreaturesReader : IReader<Creature>
{
    public IEnumerable<Creature> Read(ReadingRun run)
    {
        var levels = CreatureLevels.All();
        return CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<CharacterData>(), (data, id) => new Asked(run, data, id))
            .SelectMany(asked => levels.Select(level => asked.At(level)));
    }

    private sealed class Asked
    {
        private readonly Ref _id;
        private readonly CharAttributeDataList _attributes;
        private readonly IReadOnlyList<Attack> _attacks;
        private readonly WakingBlow? _waking;

        public Asked(ReadingRun run, CharacterData data, Ref id)
        {
            _id = id;
            _attributes = data.StartingAttributes;
            // The same attacks are in the facts of the character, which report what is wrong with them.
            var silent = new ReadingRun(_ => "", _ => "");
            _attacks = AttackReader.Read(silent, data, data.Race, id);
            _waking = RoutineReader.WakingBlow(silent, data, id);
        }

        public Creature At(int level) => new()
        {
            Character = _id,
            Level = level,
            Health = StatCalculations.CalculateMaxNPCHealth(level, _attributes.endurance, _attributes.healthMultiplier),
            Armor = _attributes.simpleArmor * StatCalculations.CalculateSimpleArmor(level),
            Attacks = _attacks.Where(attack => attack.DamageMultiplier != null).Select(attack => new CreatureAttack
            {
                AssetName = attack.AssetName,
                Damage = Damage(attack.DamageForm, attack.DamageMultiplier!.Value, level),
            }).ToList(),
            WakingDamage = _waking == null ? null : Damage(_waking.DamageForm, _waking.DamageMultiplier, level),
        };

        /// <summary>`CharacterAIUtility.CalculateSimpleDamage` without the character.</summary>
        private double Damage(string? form, double multiplier, int level) => StatCalculations.CalculateSimpleDamage(
            level,
            form == nameof(DamageForm.physical) ? _attributes.strength : _attributes.intelligence,
            (float)multiplier * _attributes.damageMultiplier);
    }
}

/// <summary>The levels at which the Demo creates anyone.</summary>
public static class CreatureLevels
{
    /// <summary>Each level that a player can have, and those of the areas and the people beyond.</summary>
    public static IReadOnlyList<int> All() =>
        Enumerable.Range(1, RPGBalance.Instance.levelCap)
            .Concat(GameWorld.Data.maps.SelectMany(GameWorld.Cells).Select(cell => new LevelValue().GetValue(cell)))
            .Concat(PeopleReader.StoredRecords()
                .Where(stored => stored.Record is NPCRecord { StoredCharacterData: not null })
                .Select(stored => (stored.Map, Npc: (NPCRecord)stored.Record))
                .Select(stored => stored.Npc.StoredCharacterData.startingLevel.Get()
                    .GetValue(stored.Npc.transform.position, stored.Map)))
            .Distinct().OrderBy(level => level).ToList();
}

/// <summary>Reports a spawner whose level has no rows among the creatures.</summary>
public sealed class CreatureLevelCheck : ISceneReader
{
    private HashSet<int>? _levels;

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        _levels ??= CreatureLevels.All().ToHashSet();
        foreach (var spawner in cell.All<NPCRandomSpawner>()) Check(spawner, spawner.level);
        foreach (var spawner in cell.All<LocalNPCSpawner>()) Check(spawner, spawner.npcSpawnerOverride.level);
        foreach (var spawner in cell.All<RuntimeNPCSpawner>()) Check(spawner, spawner.level);

        void Check(UnityEngine.MonoBehaviour spawner, LevelValue rule)
        {
            var level = rule.GetValue(spawner.transform.position, cell.Map);
            if (!_levels!.Contains(level))
                run.Report(
                    ProblemKind.ReadFailed, cell.CellRef, "DemoValues.Creatures",
                    $"'{spawner.name}' creates someone at level {level}, which has no rows.");
        }
    }
}

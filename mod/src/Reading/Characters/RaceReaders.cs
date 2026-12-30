using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

public sealed class RacesReader : IReader<Race>
{
    public IEnumerable<Race> Read(ReadingRun run) =>
        CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<CharacterRace>(), (race, id) => new Race
        {
            Id = id.Id,
            AssetName = race.name,
            Parent = run.Ref(race.parent, id, "CharacterRace.parent"),
            Name = Values.Text(race.raceName.Get()),
            ShortName = Values.Text(race.shortRaceName.Get()),
            Groups = (race.raceGroups.Get() ?? new List<RaceGroup>()).Where(group => group != null)
                .Select(group => Values.Text(group.groupName) ??
                                 throw new InvalidOperationException($"The race group '{group.name}' has no name."))
                .ToList(),
            LifeMode = race.lifeMode.Get().ToString(),
            // `NPCSensors.GetViewDistance` and `IsInViewAngle`.
            Sight = new Sight
            {
                Distance = race.viewDistance.Get(),
                DistanceOnceAware = race.viewDistanceFar.Get(),
                Angle = race.viewAngle.Get(),
                NearAngle = race.closeViewAngle.Get(),
                NearDistance = race.closeViewAngleDistance.Get(),
            },
            StaggerSeconds = ThisGame.StaggerSeconds(race),
        });
}

public sealed class PlayableRacesReader : IReader<PlayableRace>
{
    public IEnumerable<PlayableRace> Read(ReadingRun run) =>
        CharacterRows.Of(run, CreationScreen.Layer().bodyTab.RacePresets, (preset, id) => new PlayableRace
        {
            Id = id.Id,
            Name = Values.Text(preset.raceName),
            Description = Values.Text(preset.description),
            Character = run.Ref(preset.characterData, id, "RacePreset.characterData"),
            Races = Races(run, preset, id),
            SkillModifiers = preset.skillModifiers
                .Select(modifier => new StatValue { Stat = CharacterRows.Stat(modifier.stat), Value = modifier.modifier })
                .ToList(),
        });

    /// <summary>`CharacterCreationState.Race` picks one of the four by age and gender.</summary>
    private static IReadOnlyList<Ref> Races(ReadingRun run, RacePreset preset, Ref id)
    {
        var races = preset.characterData.ComplexRace;
        return run.Refs(
            new[] { races.maleAdult, races.femaleAdult, races.maleOld, races.femaleOld }.Distinct(),
            id, "CharacterData.ComplexRace");
    }
}

/// <summary>
/// The character creation of the main menu. Its scene holds the screen and its creator from the start,
/// so their fields can be read while the screen is closed.
/// </summary>
public static class CreationScreen
{
    /// <summary>The same search as `CharacterCreator.Init`.</summary>
    public static CharacterCreateUILayer Layer()
    {
        Creator();
        return Found(Object.FindObjectOfType<CharacterCreateUILayer>(includeInactive: true));
    }

    /// <summary>Exists only in the main menu. The world scene has a second screen without a creator.</summary>
    public static CharacterCreator Creator() => Found(Object.FindObjectOfType<CharacterCreator>(includeInactive: true));

    private static T Found<T>(T? found)
        where T : Object =>
        found == null
            ? throw new InvalidOperationException($"{typeof(T).Name} is not loaded. Read it in the main menu.")
            : found;
}

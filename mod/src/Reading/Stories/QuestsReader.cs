using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using ArdenfallCompendium.Contract;
using Contents = ArdenfallCompendium.Contract.QuestObject;
using Event = ArdenfallCompendium.Contract.QuestEvent;
using Object = UnityEngine.Object;
using Objective = ArdenfallCompendium.Contract.QuestObjective;
using Phase = ArdenfallCompendium.Contract.QuestPhase;
using Schedule = ArdenfallCompendium.Contract.Schedule;

namespace ArdenfallCompendium.Reading;

public sealed class QuestsReader : IReader<Quest>
{
    public IEnumerable<Quest> Read(ReadingRun run)
    {
        foreach (var (id, asset) in GameAssets.All<QuestData>())
        {
            run.LeftOut(QuestScript.GetScriptType(asset.questID) != null, id, "QuestScript, the code of a quest beside its graph");
            if (run.Row(id, "QuestData", () => new QuestReader(run, id, asset).Read()) is { } quest) yield return quest;
        }
    }
}

internal sealed class QuestReader
{
    private readonly ReadingRun _run;
    private readonly Ref _id;
    private readonly QuestData _quest;
    private readonly GraphReader _reader;

    public QuestReader(ReadingRun run, Ref id, QuestData quest)
    {
        _run = run;
        _id = id;
        _quest = quest;
        _reader = new GraphReader(run, id);
    }

    public Quest Read()
    {
        _run.LeftOut(!string.IsNullOrEmpty(_quest.questSubname), _id, "QuestData.questSubname");
        return new Quest
        {
            Id = _id.Id,
            Name = Values.Text(_quest.questName),
            Disabled = _quest.disabled,
            HiddenInJournal = _quest.hideInQuestUI,
            StartsByItself = _quest.autoStartQuest,
            JournalOnStart = Values.Text(_quest.simpleOnStartJournalEntry),
            JournalOnSuccess = Values.Text(_quest.simpleOnSucceedJournalEntry),
            JournalOnFailure = Values.Text(_quest.simpleOnFailureJournalEntry),
            RequiredPeople = Each(_quest.requiredCharacters, "QuestData.requiredCharacters", person => new RequiredPerson
            {
                Who = Who(person.characterReference, "QuestData.requiredCharacters"),
                FailsOnDeath = person.failQuestOnDeath,
                AlwaysTalks = person.willNotRefuseToSpeak,
                Needed = ((QuestData.RequiredCharacterType[])Enum.GetValues(typeof(QuestData.RequiredCharacterType)))
                    .Where(stage => person.type.HasFlag(stage)).Select(stage => stage.ToString()).ToList(),
            }),
            Objects = Each(_quest.objects, "QuestData.objects", Read),
            Phases = Each(_quest.phases, "QuestData.phases", Read),
            Variables = Each(_quest.variables, "QuestData.variables", variable =>
                GraphReader.Variable(variable.friendlyID, variable.type, variable.defaultValue)),
            Events = Each(_quest.events, "QuestData.events", entry => new Event
            {
                Number = entry.eventID,
                Name = Values.Text(entry.eventName),
            }),
            RewardSets = Each(_quest.rewardSets, "QuestData.rewardSets", set => new RewardSet
            {
                Number = set.rewardSetID,
                Name = Values.Text(set.rewardSetName),
                Given = set.rewardSetType.ToString(),
                EnabledAtStart = set.enabledByDefault,
                Rewards = Each(set.questRewards, "QuestRewardSet.questRewards", Read),
            }),
            Graph = _quest.flowGraph?.graph is { } graph && graph != null
                ? _run.Row(_id, "QuestData.flowGraph", () => _reader.Read(graph))
                : null,
        };
    }

    /// <summary>Reads the parts of a quest, so that one unreadable part does not take the quest with it.</summary>
    private IReadOnlyList<TRow> Each<TPart, TRow>(IEnumerable<TPart?>? parts, string member, Func<TPart, TRow> read)
        where TPart : class
        where TRow : class
    {
        var rows = new List<TRow>();
        if (parts == null) return rows;
        foreach (var part in parts)
        {
            if (part != null && _run.Row(_id, member, () => read(part)) is { } row) rows.Add(row);
        }

        return rows;
    }

    /// <summary>`QuestCharacterReference.GetRecord`.</summary>
    private Participant Who(QuestCharacterReference reference, string member)
    {
        switch (reference.referenceType)
        {
            case QuestCharacterReference.QuestCharacterReferenceType.Player:
                return Blank.Player;
            case QuestCharacterReference.QuestCharacterReferenceType.QuestObjectReference:
                return _reader.Who(_quest, reference.questObjectId, member);
            default:
                return reference.recordReference is not { } record || record.RecordID.IsNull()
                    ? throw new UnresolvedException("The reference names no character.")
                    : _reader.Person(record, member);
        }
    }

    private Phase Read(Ardenfall.Questing.QuestPhase phase) => new()
    {
        Number = phase.phaseID,
        Name = Values.Text(phase.phaseName),
        JournalEntry = Values.Text(phase.journalEntry),
        CompletedJournalEntry = Values.Text(phase.completedJournalEntry),
        Objectives = Each(phase.questObjectives, "QuestPhase.questObjectives", Read),
    };

    // The game never reads `onSucceedGoToPhase`, so an objective moves the quest on only through the graph.
    private Objective Read(Ardenfall.Questing.QuestObjective objective) => new()
    {
        Number = objective.objectiveID,
        Name = Values.Text(objective.objectiveName),
        Info = Values.Text(objective.objectiveInfo),
        JournalEntry = Values.Text(objective.journalEntry),
        SuccessJournalEntry = Values.Text(objective.successJournalEntry),
        FailureJournalEntry = Values.Text(objective.failureJournalEntry),
        Optional = objective.type == Ardenfall.Questing.QuestObjective.ObjectiveType.Optional,
        Hidden = objective.hidden,
        Markers = Markers(objective).ToList(),
    };

    /// <summary>
    /// `QuestObjective.CreateCoreMarker` and `CreateAdditionalMarkers`, without the markers that are never shown.
    /// </summary>
    private IEnumerable<QuestMarker> Markers(Ardenfall.Questing.QuestObjective objective)
    {
        if ((objective.enableMarker || objective.enableMapMarker) && _quest.GetQuestObject(objective.attachedObjectID) != null)
            yield return new QuestMarker
            {
                QuestObject = objective.attachedObjectID,
                OnMap = objective.enableMapMarker,
                InWorld = objective.enableMarker,
            };
        if (objective.additionalMarkers == null) yield break;
        foreach (var marker in objective.additionalMarkers)
        {
            if (!marker.enableMapMarker && !marker.enableSceneMarker) continue;
            yield return new QuestMarker
            {
                QuestObject = marker.attachedObjectID,
                OnMap = marker.enableMapMarker,
                InWorld = marker.enableSceneMarker,
            };
        }
    }

    private Contents Read(Ardenfall.Questing.QuestObject source)
    {
        var name = GraphReader.ClassName(source.GetType());
        var blank = new Contents
        {
            Number = source.objectID,
            GameClass = name,
            Name = Values.Text(source.objectName),
            People = Array.Empty<Ref>(),
            Members = null,
            Dialogues = Array.Empty<Ref>(),
            DialogueForm = null,
            Places = Array.Empty<QuestPlace>(),
            Radius = null,
            AnyHeight = null,
            JournalEntry = null,
            During = null,
            Schedule = null,
        };
        switch (source)
        {
            case CharacterQuestObject character:
                return WithDialogue(blank, character.dialogGraph) with { People = People(new[] { character.characterRecord }) };
            case CharacterGroupQuestObject group:
                return WithDialogue(blank, group.dialogGraph) with
                {
                    People = group.recordListMode ? People(group.characterRecords) : blank.People,
                    Members = group.recordListMode ? null : Members(group, name),
                };
            case SimpleDialogSceneQuestObject scene:
                return WithDialogue(blank, scene.dialogGraph) with { Places = new[] { Place(scene.staticObjectRef) } };
            case StaticReferenceQuestObject fixedObject:
                return blank with { Places = new[] { Place(fixedObject.reference) } };
            case ItemSpawnerReferenceQuestObject items:
                return blank with { Places = items.itemReferences.Select(Place).ToList() };
            case LocationQuestObject location:
                return blank with
                {
                    Places = new[] { Place(null, new WorldPosition(location.locationPosition, location.locationMap)) },
                    Radius = GraphValue.NumberOf(location.radius),
                    AnyHeight = location.ignoreY,
                };
            case MultiTeleportQuestObject teleport:
                return blank with
                {
                    Places = teleport.teleportPoints.Select(point => Place(
                        Who(point.characterReference, "MultiTeleportQuestObject.teleportPoints"),
                        new WorldPosition(point.locationPosition, point.locationMap))).ToList(),
                };
            case JournalQuestObject journal:
                return blank with { JournalEntry = Values.Text(journal.journalEntry) };
            case TimePeriodQuestObject period:
                return blank with { During = GraphReader.Hours(period.startTime, period.endTime) };
            case ScheduledEventQuestObject scheduled:
                return blank with
                {
                    Schedule = scheduled.enablePredefinedSchedule
                        ? new Schedule
                        {
                            Hours = (scheduled.isDateTime
                                ? scheduled.predefinedState.scheduledDateTime.Seconds
                                : scheduled.predefinedState.scheduledTime.Seconds) / 3600.0,
                            IsDate = scheduled.isDateTime,
                            Repeats = scheduled.enableRepeat,
                        }
                        : null,
                };
            // Nothing in the game reads this class.
            case SpawnPrefabQuestObject:
                return blank;
            default:
                _run.Report(ProblemKind.UnreadNode, _id, name, $"Object {source.objectID}");
                return blank;
        }
    }

    private Contents WithDialogue(Contents row, QuestDialogGraph? dialogue)
    {
        var graph = dialogue?.flowGraph?.graph;
        if (graph == null) return row;
        return row with
        {
            Dialogues = GraphReader.One(_run.Ref(graph, _id, row.GameClass + ".dialogGraph")),
            DialogueForm = dialogue!.form.ToString(),
        };
    }

    private IReadOnlyList<Ref> People(IEnumerable<Ardenfall.Questing.QuestObject.CharacterRecordContainer> records) =>
        records.Where(entry => entry.record is { } record && !record.RecordID.IsNull())
            .Select(entry => _run.Person(entry.record.RecordID.id, _id, "QuestData.objects"))
            .OfType<Ref>().ToList();

    /// <summary>`CharacterGroupQuestObject.PassesFilter`: every listed faction and race group, and none of the excluded.</summary>
    private Check? Members(CharacterGroupQuestObject group, string name)
    {
        return Logic.All(
            new[]
            {
                Factions(group.whitelistFactions, excluded: false),
                Factions(group.blacklistFactions, excluded: true),
                Races(group.whitelistRaceGroups, excluded: false),
                Races(group.blacklistRaceGroups, excluded: true),
            },
            name);

        Check? Factions(IReadOnlyCollection<global::Ardenfall.Faction> factions, bool excluded) => factions.Count == 0
            ? null
            : Listed(CheckKind.Faction, excluded) with { Subjects = _run.Refs(factions, _id, name) };

        Check? Races(IReadOnlyCollection<RaceGroup> races, bool excluded) => races.Count == 0
            ? null
            : Listed(CheckKind.Race, excluded) with { Names = GraphReader.Races(races) };

        Check Listed(CheckKind kind, bool excluded) => Blank.Check(kind, name) with
        {
            Comparison = excluded ? "containsAny" : "containsAll",
            Negated = excluded,
        };
    }

    /// <summary>A template of a quest can hold a point without a map.</summary>
    private static QuestPlace Place(Participant? who, WorldPosition position) => new()
    {
        ObjectId = null,
        ObjectName = null,
        Who = who,
        Position = GameWorld.Position(position),
    };

    /// <summary>
    /// The editor wrote down where the object stood when the author chose it. `SceneLinks` puts in where it
    /// stands now, because some have moved since, even to another map.
    /// </summary>
    private static QuestPlace Place(StaticObjectReference reference)
    {
        var map = string.IsNullOrEmpty(reference.lastKnownMap) ? null : GameWorld.Data.GetMapById(reference.lastKnownMap);
        return new QuestPlace
        {
            ObjectId = Values.Text(reference.guid),
            ObjectName = Values.Text(reference.friendlyName),
            Who = null,
            Position = map == null ? null : GameWorld.Position(map, reference.lastKnownPosition),
        };
    }

    private Reward Read(QuestReward source)
    {
        var name = GraphReader.ClassName(source.GetType());
        var blank = new Reward
        {
            GameClass = name,
            Amount = null,
            AmountName = null,
            Faction = null,
            QuestObject = null,
            Items = Array.Empty<CountedRef>(),
        };
        switch (source)
        {
            case GoldQuestReward gold:
                return blank with { Amount = gold.GetGoldAmount() };
            case XPQuestReward experience:
                return blank with { Amount = experience.GetXPAmount(), AmountName = experience.xpAmount.ToString() };
            case FactionRepQuestReward standing:
                return blank with
                {
                    Amount = standing.GetReputationDelta(),
                    AmountName = standing.amount.ToString(),
                    Faction = _run.Ref(standing.faction, _id, "FactionRepQuestReward.faction"),
                };
            case CharacterRepQuestReward relationship:
                return blank with
                {
                    Amount = relationship.GetReputationDelta(),
                    AmountName = relationship.amount.ToString(),
                    QuestObject = relationship.questObjectId,
                };
            case ItemsQuestReward items:
                _run.LeftOut(items.itemLists is { Count: > 0 }, _id, "ItemsQuestReward.itemLists");
                return blank with { Items = Values.Counted(_run, items.items, _id, "ItemsQuestReward.items") };
            default:
                _run.Report(ProblemKind.UnreadNode, _id, name, "reward");
                return blank;
        }
    }
}

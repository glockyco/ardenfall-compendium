using System;
using Ardenfall.Dialog;
using Ardenfall.Item;
using Ardenfall.Nodes;
using Ardenfall.Questing;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using FlowCanvas;
using QuestEventData = Ardenfall.Questing.QuestEvent;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>Resolves the ways a node points at a quest, a part of a quest or a character.</summary>
/// <remarks>
/// The game's own `GetQuest`, `GetObject` and `GetRecord` need a running game or `Graph.parentGraph`, which
/// an authored macro does not have. The rules here are copied from the class that each method names.
/// </remarks>
internal sealed partial class GraphReader
{
    // All of these enums are `Self`, `Custom`.
    private const int Self = 0;

    private static readonly HiddenField<QuestGraphRef, object> QuestMode = new("questSelectionType");
    private static readonly HiddenField<QuestGraphRef, QuestData?> QuestAsset = new("quest");
    private static readonly HiddenField<QuestObjectGraphRef, QuestData?> ObjectQuest = new("questAsset");
    private static readonly HiddenField<QuestObjectGraphRef, int> ObjectNumber = new("questObjectID");
    private static readonly HiddenField<QuestObjectiveGraphRef, QuestData?> ObjectiveQuest = new("questAsset");
    private static readonly HiddenField<QuestObjectiveGraphRef, int> ObjectivePhase = new("questPhaseID");
    private static readonly HiddenField<QuestObjectiveGraphRef, int> ObjectiveNumber = new("questObjectiveID");
    private static readonly HiddenField<QuestPhaseGraphRef, object> PhaseMode = new("questSelectionType");
    private static readonly HiddenField<QuestPhaseGraphRef, QuestData?> PhaseQuest = new("questAsset");
    private static readonly HiddenField<QuestPhaseGraphRef, int> PhaseNumber = new("questPhaseID");
    private static readonly HiddenField<QuestEventGraphRef, object> EventMode = new("questSelectionType");
    private static readonly HiddenField<QuestEventGraphRef, QuestData?> EventQuest = new("questAsset");
    private static readonly HiddenField<QuestEventGraphRef, int> EventNumber = new("questEventID");
    private static readonly HiddenField<QuestVariableGraphRef, object> VariableMode = new("questSelectionType");
    private static readonly HiddenField<QuestVariableGraphRef, QuestData?> VariableQuest = new("questAsset");
    private static readonly HiddenField<QuestVariableGraphRef, int> VariableNumber = new("questVariableID");
    private static readonly HiddenField<QuestRewardSetGraphRef, object> RewardMode = new("questSelectionType");
    private static readonly HiddenField<QuestRewardSetGraphRef, QuestData?> RewardQuest = new("questAsset");
    private static readonly HiddenField<QuestRewardSetGraphRef, int> RewardNumber = new("questRewardSettID");
    private static readonly HiddenField<CharacterGraphRef, QuestData?> CharacterQuest = new("questAsset");
    private static readonly HiddenField<CharacterGraphRef, int> CharacterObject = new("questObjectID");
    private static readonly HiddenField<CharacterGraphRef, RecordReference?> CharacterRecord = new("characterRecord");
    private static readonly HiddenField<CharacterGraphRef, ValueInput<CharacterRecord>?> CharacterInput = new("recordValueInput");

    public Ref? Reference(Object? asset, string member) => _run.Ref(asset, _owner, member);

    private Ref NeedQuest(QuestData? quest, string member)
    {
        if (quest == null) throw new InvalidOperationException($"{member} names no quest.");
        return Reference(quest, member) ?? throw new InvalidOperationException($"{member} names a quest without an identity.");
    }

    private static bool IsSelf(object mode) => Convert.ToInt32(mode) == Self;

    /// <summary>`QuestGraphRef.GetQuest`.</summary>
    private static QuestData? QuestOf(GraphScope scope, QuestGraphRef reference)
    {
        var self = IsSelf(QuestMode.Of(reference));
        var dialogue = scope.Nearest<DialogFlowGraph>();
        if (dialogue != null || !scope.KnowsQuest)
        {
            var attached = dialogue?.AttachedQuest;
            return attached != null && self ? attached : QuestAsset.Of(reference);
        }

        return self ? scope.Nearest<QuestFlowGraph>()?.AttachedQuest : QuestAsset.Of(reference);
    }

    public QuestPart Part(GraphScope scope, QuestGraphRef reference, string member) =>
        Blank.QuestPart(NeedQuest(QuestOf(scope, reference), member));

    /// <summary>
    /// `QuestObjectGraphRef.GetObject`. It tests the graph type for exactly `quest`, which `GetGraphType`
    /// never returns, so the authored quest always counts.
    /// </summary>
    public T? QuestObject<T>(QuestObjectGraphRef reference)
        where T : Ardenfall.Questing.QuestObject
    {
        var quest = ObjectQuest.Of(reference);
        return quest == null ? null : quest.GetQuestObject(ObjectNumber.Of(reference)) as T;
    }

    public QuestPart Part(QuestObjectGraphRef reference, string member)
    {
        var part = Blank.QuestPart(NeedQuest(ObjectQuest.Of(reference), member));
        var number = ObjectNumber.Of(reference);
        if (QuestObject<Ardenfall.Questing.QuestObject>(reference) == null) Dangling(member, "object", number, part);
        return part with { QuestObject = number };
    }

    /// <summary>`QuestObjectiveGraphRef.GetObjective`, which always uses the authored quest.</summary>
    public QuestPart Part(QuestObjectiveGraphRef reference, string member)
    {
        var quest = ObjectiveQuest.Of(reference);
        var part = Blank.QuestPart(NeedQuest(quest, member)) with
        {
            Phase = ObjectivePhase.Of(reference),
            Objective = ObjectiveNumber.Of(reference),
        };
        if (quest!.GetPhase(part.Phase.Value)?.GetObjectiveById(part.Objective.Value) == null)
            Dangling(member, $"phase {part.Phase} objective", part.Objective.Value, part);
        return part;
    }

    /// <summary>`QuestPhaseGraphRef.GetPhase`.</summary>
    public QuestPart Part(GraphScope scope, QuestPhaseGraphRef reference, string member)
    {
        var quest = Chosen(scope, PhaseMode.Of(reference), PhaseQuest.Of(reference));
        var part = Blank.QuestPart(NeedQuest(quest, member)) with { Phase = PhaseNumber.Of(reference) };
        if (quest!.GetPhase(part.Phase.Value) == null) Dangling(member, "phase", part.Phase.Value, part);
        return part;
    }

    /// <summary>`QuestEventGraphRef.GetEvent`.</summary>
    public (QuestPart Part, QuestEventData? Event) Event(GraphScope scope, QuestEventGraphRef reference, string member)
    {
        var quest = Chosen(scope, EventMode.Of(reference), EventQuest.Of(reference));
        var part = Blank.QuestPart(NeedQuest(quest, member)) with { Event = EventNumber.Of(reference) };
        var found = quest!.GetQuestEventByID(part.Event.Value);
        if (found == null) Dangling(member, "event", part.Event.Value, part);
        return (part, found);
    }

    /// <summary>`QuestRewardSetGraphRef.GetRewardSet`.</summary>
    public QuestPart Part(GraphScope scope, QuestRewardSetGraphRef reference, string member)
    {
        var quest = Chosen(scope, RewardMode.Of(reference), RewardQuest.Of(reference));
        var part = Blank.QuestPart(NeedQuest(quest, member)) with { RewardSet = RewardNumber.Of(reference) };
        if (quest!.GetQuestRewardSetByID(part.RewardSet.Value) == null)
            Dangling(member, "reward set", part.RewardSet.Value, part);
        return part;
    }

    /// <summary>`QuestVariableGraphRef.GetVariable`, or the quest and name that the node spells out.</summary>
    public (QuestPart Part, string? Name, Type? Type) Variable(
        GraphScope scope, bool custom, QuestGraphRef customQuest, string customName,
        Ardenfall.Questing.QuestVariable.QuestVariableType customType, QuestVariableGraphRef reference, string member)
    {
        if (custom)
            return (Part(scope, customQuest, member), Values.Text(customName), Ardenfall.Questing.QuestVariable.GetTypeFromQuestVarType(customType));
        return Variable(scope, reference, member);
    }

    public (QuestPart Part, string? Name, Type? Type) Variable(
        GraphScope scope, QuestVariableGraphRef reference, string member)
    {
        var quest = Chosen(scope, VariableMode.Of(reference), VariableQuest.Of(reference));
        var part = Blank.QuestPart(NeedQuest(quest, member));
        var variable = quest!.GetQuestVariableByID(VariableNumber.Of(reference));
        if (variable == null) Dangling(member, "variable", VariableNumber.Of(reference), part);
        return (part, Values.Text(variable?.friendlyID), variable?.type);
    }

    private static QuestData? Chosen(GraphScope scope, object mode, QuestData? asset) =>
        IsSelf(mode) && scope.KnowsQuest ? scope.AttachedQuest : asset;

    private void Dangling(string member, string what, int number, QuestPart part) =>
        _run.Report(ProblemKind.UnresolvedReference, _owner, member, $"Quest '{part.Quest.Id}' has no {what} {number}.");

    /// <summary>`CharacterGraphRef.GetRecordReference`.</summary>
    public Participant Who(GraphScope scope, CharacterGraphRef reference, string member)
    {
        switch (reference.CharacterSelection)
        {
            case GlobalCharacterSelection.Player:
                return Blank.Player;
            case GlobalCharacterSelection.DialogNPC:
                return Blank.Speaker;
            case GlobalCharacterSelection.QuestObject:
                var quest = scope.KnowsQuest ? scope.AttachedQuest : CharacterQuest.Of(reference);
                return Who(quest, CharacterObject.Of(reference), member);
            default:
                // Only a node that registers the port reads it. The others use the authored record.
                var input = CharacterInput.Of(reference);
                if (input != null && Connection(input) != null) return Person(scope, input);
                var record = CharacterRecord.Of(reference);
                return record is null || record.RecordID.IsNull()
                    ? throw new InvalidOperationException($"{member} names no character.")
                    : Person(record);
        }
    }

    public Participant Who(QuestData? quest, int number, string member)
    {
        var id = NeedQuest(quest, member);
        var questObject = quest!.GetQuestObject(number);
        if (questObject == null) Dangling(member, "object", number, Blank.QuestPart(id));
        var record = (questObject as CharacterQuestObject)?.CharacterRecordReference;
        return Blank.Participant(ParticipantRole.QuestObject) with
        {
            Quest = id,
            QuestObject = number,
            Ref = record is null || record.RecordID.IsNull() ? null : Person(record).Ref,
        };
    }

    public static Participant Person(RecordReference record) => Blank.Person(record.RecordID.id);
}

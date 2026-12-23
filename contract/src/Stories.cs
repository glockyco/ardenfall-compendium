using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

public sealed record Quest
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Subname { get; init; }
    public required bool Disabled { get; init; }
    public required bool HiddenInJournal { get; init; }
    public required bool StartsByItself { get; init; }
    public required string? JournalOnStart { get; init; }
    public required string? JournalOnSuccess { get; init; }
    public required string? JournalOnFailure { get; init; }
    public required IReadOnlyList<RequiredPerson> RequiredPeople { get; init; }
    public required IReadOnlyList<QuestObject> Objects { get; init; }
    public required IReadOnlyList<QuestPhase> Phases { get; init; }
    public required IReadOnlyList<QuestVariable> Variables { get; init; }
    public required IReadOnlyList<QuestEvent> Events { get; init; }
    public required IReadOnlyList<RewardSet> RewardSets { get; init; }
    public required Graph Graph { get; init; }
}

/// <summary>Someone the quest needs alive or willing to talk.</summary>
public sealed record RequiredPerson
{
    public required int QuestObject { get; init; }
    public required bool FailsOnDeath { get; init; }
    public required IReadOnlyList<string> Needed { get; init; }
}

/// <summary>A character, item, location or journal line that the quest refers to by number.</summary>
public sealed record QuestObject
{
    public required int Number { get; init; }
    public required string GameClass { get; init; }
    public required string? Name { get; init; }
    public required IReadOnlyList<Ref> Refs { get; init; }
    public required IReadOnlyList<Ref> Dialogues { get; init; }
    public required Position? Position { get; init; }
    public required double? Radius { get; init; }
    public required string? JournalEntry { get; init; }
}

public sealed record QuestPhase
{
    public required int Number { get; init; }
    public required string? Name { get; init; }
    public required string? JournalEntry { get; init; }
    public required string? CompletedJournalEntry { get; init; }
    public required IReadOnlyList<QuestObjective> Objectives { get; init; }
}

public sealed record QuestObjective
{
    public required int Number { get; init; }
    public required string? Name { get; init; }
    public required string? Info { get; init; }
    public required string? JournalEntry { get; init; }
    public required string? SuccessJournalEntry { get; init; }
    public required string? FailureJournalEntry { get; init; }
    public required bool Optional { get; init; }
    public required bool Hidden { get; init; }

    /// <summary>The quest objects that the game marks for this objective.</summary>
    public required IReadOnlyList<int> MarkedObjects { get; init; }

    /// <summary>The phase that starts when the objective succeeds.</summary>
    public required int? NextPhase { get; init; }
}

public sealed record QuestVariable
{
    public required string Name { get; init; }
    public required string ValueType { get; init; }
    public required string? StartValue { get; init; }
}

public sealed record QuestEvent
{
    public required int Number { get; init; }
    public required string? Name { get; init; }
}

public sealed record RewardSet
{
    public required int Number { get; init; }
    public required string? Name { get; init; }

    /// <summary>On success, on failure or by a step of the quest.</summary>
    public required string Given { get; init; }

    public required bool EnabledAtStart { get; init; }
    public required IReadOnlyList<Reward> Rewards { get; init; }
}

public sealed record Reward
{
    public required string GameClass { get; init; }
    public required double? Amount { get; init; }

    /// <summary>The game's word for an amount it computes, such as `Medium` experience.</summary>
    public required string? AmountName { get; init; }

    public required Ref? Subject { get; init; }
    public required int? QuestObject { get; init; }
    public required IReadOnlyList<CountedRef> Items { get; init; }
    public required IReadOnlyList<CountedRef> LootLists { get; init; }
}

public sealed record Dialogue
{
    public required string Id { get; init; }

    /// <summary>The people, creatures and scene objects that speak it, as far as the game says.</summary>
    public required IReadOnlyList<Speaker> Speakers { get; init; }

    public required Graph Graph { get; init; }
}

public sealed record Speaker
{
    public required Ref? Ref { get; init; }

    /// <summary>The name a player reads on a scene object that talks.</summary>
    public required string? ObjectName { get; init; }

    public required Position? Position { get; init; }

    /// <summary>The quest and the object number that attach the dialogue.</summary>
    public required Ref? Quest { get; init; }

    public required int? QuestObject { get; init; }
}

/// <summary>A dialogue or quest graph. Nodes that only pass control on are removed.</summary>
public sealed record Graph
{
    public required IReadOnlyList<Node> Nodes { get; init; }
    public required IReadOnlyList<Edge> Edges { get; init; }
}

public enum NodeRole
{
    /// <summary>Says something.</summary>
    Speech,

    /// <summary>Offers replies.</summary>
    Choice,

    /// <summary>Continues by the outcome of its checks.</summary>
    Branch,

    /// <summary>Changes something.</summary>
    Action,

    /// <summary>Starts a flow when something happens.</summary>
    Trigger,

    /// <summary>Ends the conversation or the flow.</summary>
    End,

    /// <summary>A type the mod does not read. Each one is also a Problem.</summary>
    Unread,
}

public sealed record Node
{
    public required int Id { get; init; }
    public required NodeRole Role { get; init; }
    public required string GameClass { get; init; }
    public required bool Entry { get; init; }

    /// <summary>What has to hold before the node is reached.</summary>
    public required Check? Condition { get; init; }

    /// <summary>The object whose name appears above the text, when it is not the main speaker.</summary>
    public required Participant? Speaker { get; init; }

    public required IReadOnlyList<string> Lines { get; init; }
    public required IReadOnlyList<Reply> Replies { get; init; }

    /// <summary>One check for each branch output, in order.</summary>
    public required IReadOnlyList<Check> Branches { get; init; }

    public required IReadOnlyList<Action> Actions { get; init; }
    public required Check? Trigger { get; init; }
}

public sealed record Reply
{
    public required string? Port { get; init; }
    public required string Text { get; init; }
    public required Check? Condition { get; init; }

    /// <summary>What the person says when the check fails.</summary>
    public required string? FailureText { get; init; }

    public required bool GivesExperience { get; init; }

    /// <summary>The game lowers the relationship when the check fails.</summary>
    public required bool FailureCostsReputation { get; init; }
}

public sealed record Edge
{
    public required int From { get; init; }
    public required int To { get; init; }
    public required string? Port { get; init; }
}

/// <summary>Who a check or action concerns, by role or by name.</summary>
public sealed record Participant
{
    public required ParticipantRole Role { get; init; }
    public required Ref? Ref { get; init; }
    public required Ref? Quest { get; init; }
    public required int? QuestObject { get; init; }
}

public enum ParticipantRole
{
    Player,
    Speaker,
    Named,
    QuestObject,
    Variable,
}

/// <summary>
/// A condition. `Any` and `All` combine other checks. Every other kind names all it compares, so a
/// check without a subject or value is a Problem, not a blank.
/// </summary>
public sealed record Check
{
    public required CheckKind Kind { get; init; }
    public required bool Negated { get; init; }

    /// <summary>The game's comparison, such as `GreaterOrEqualTo`.</summary>
    public required string? Comparison { get; init; }

    public required Participant? Who { get; init; }
    public required IReadOnlyList<Ref> Subjects { get; init; }
    public required QuestPart? QuestPart { get; init; }

    /// <summary>A number, for amounts and custom thresholds.</summary>
    public required double? Amount { get; init; }

    /// <summary>The game's word, such as a difficulty, a state or a relationship tier.</summary>
    public required string? Value { get; init; }

    /// <summary>The variable, flag or event that is read.</summary>
    public required string? Name { get; init; }

    public required IReadOnlyList<Check> Checks { get; init; }

    /// <summary>The game class that the check was read from.</summary>
    public required string GameClass { get; init; }
}

public enum CheckKind
{
    Any,
    All,
    Stat,
    Race,
    Trait,
    Perk,
    Faction,
    FactionStanding,
    Relationship,
    QuestState,
    QuestPhase,
    QuestObjective,
    QuestVariable,
    QuestEvent,
    GraphVariable,
    Item,
    Money,
    Dead,
    AlreadySpoken,
    Once,
    Chance,
    Time,
    Weather,
    Effect,
    BookRead,
    PlaceDiscovered,
    AtQuestLocation,
    NearQuestObject,
    AtHome,
    Detected,
    PackageFlag,
    CharacterGroup,
    RefusesToSpeak,
    Bounty,
    Level,
    Knowledge,
    Rumour,
    Damaged,
    Pickpocketed,
    Spawned,
    Started,
    Other,
}

/// <summary>A numbered part of a quest.</summary>
public sealed record QuestPart
{
    public required Ref Quest { get; init; }
    public required int? Phase { get; init; }
    public required int? Objective { get; init; }
    public required int? QuestObject { get; init; }
    public required int? RewardSet { get; init; }
    public required int? Event { get; init; }
}

public sealed record Action
{
    public required ActionKind Kind { get; init; }
    public required Participant? Who { get; init; }
    public required IReadOnlyList<Ref> Subjects { get; init; }
    public required QuestPart? QuestPart { get; init; }
    public required double? Amount { get; init; }

    /// <summary>The game's word for a computed amount or a state.</summary>
    public required string? Value { get; init; }

    /// <summary>The variable, flag, event, achievement or shop switch that changes.</summary>
    public required string? Name { get; init; }

    public required AppliedEffect? Effect { get; init; }
    public required Position? Position { get; init; }
    public required string GameClass { get; init; }
}

public enum ActionKind
{
    SetQuestState,
    SetQuestPhase,
    SetObjective,
    SetQuestVariable,
    SetGraphVariable,
    TriggerQuestEvent,
    AddJournalEntry,
    EnableRewards,
    GiveRewards,
    ChangeRelationship,
    ChangeFactionStanding,
    JoinFaction,
    LeaveFaction,
    GiveItem,
    TakeItem,
    ChangeMoney,
    GiveExperience,
    ApplyEffect,
    RemoveEffect,
    OpenShop,
    SwitchShopStock,
    AddDiscount,
    OpenTraining,
    OpenTravel,
    Travel,
    StartFight,
    Kill,
    Despawn,
    Spawn,
    Teleport,
    ChangeRoutine,
    AddMapMarker,
    RemoveMapMarker,
    GiveAchievement,
    Repair,
    Imprison,
    ChangeBounty,
    LearnRecipe,
    UnlockKnowledge,
    StartRumour,
    ShowMessage,
    ShowTutorial,
    PassTime,
    SwitchDialogueMember,
    StoreValue,
    Other,
}

public sealed record KnowledgeEntry
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Category { get; init; }
    public required string? Description { get; init; }
    public required IReadOnlyList<string> Entries { get; init; }
    public required Ref? Tutorial { get; init; }

    /// <summary>The creatures whose defeat unlocks the entries.</summary>
    public required IReadOnlyList<Ref> UnlockedByDefeating { get; init; }

    public required int? DefeatsNeeded { get; init; }
}

public sealed record Rumour
{
    public required string Id { get; init; }
    public required bool AlwaysActive { get; init; }
    public required IReadOnlyList<RumourLine> Lines { get; init; }
}

public sealed record RumourLine
{
    public required IReadOnlyList<string> Texts { get; init; }
    public required IReadOnlyList<Check> Conditions { get; init; }
}

public sealed record Tutorial
{
    public required string Id { get; init; }
    public required string? Title { get; init; }
    public required string? Text { get; init; }
    public required string? ImageSha256 { get; init; }
}

/// <summary>A name that the game links in its text, with the explanation it shows.</summary>
public sealed record LoreTerm
{
    public required string Term { get; init; }
    public required string? Definition { get; init; }
    public required string Category { get; init; }
}

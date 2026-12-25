using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

public sealed record Quest
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    /// <summary>The game never creates a disabled quest, so no player can start it.</summary>
    public required bool Disabled { get; init; }

    public required bool HiddenInJournal { get; init; }
    public required bool StartsByItself { get; init; }
    public required string? JournalOnStart { get; init; }
    public required string? JournalOnSuccess { get; init; }
    public required string? JournalOnFailure { get; init; }
    public required IReadOnlyList<RequiredPerson> RequiredPeople { get; init; }
    public required IReadOnlyList<QuestObject> Objects { get; init; }
    public required IReadOnlyList<QuestPhase> Phases { get; init; }
    public required IReadOnlyList<StoredVariable> Variables { get; init; }
    public required IReadOnlyList<QuestEvent> Events { get; init; }
    public required IReadOnlyList<RewardSet> RewardSets { get; init; }

    /// <summary>The rules that run the quest. Null when the game gives the quest none.</summary>
    public required Graph? Graph { get; init; }
}

/// <summary>Someone the quest needs alive or willing to talk.</summary>
public sealed record RequiredPerson
{
    public required Participant Who { get; init; }

    /// <summary>The quest fails when the person dies in one of the `Needed` stages.</summary>
    public required bool FailsOnDeath { get; init; }

    /// <summary>The person keeps talking to a player whom they would otherwise turn away.</summary>
    public required bool AlwaysTalks { get; init; }

    /// <summary>`BeforeQuest`, `DuringQuest` and `AfterQuest`.</summary>
    public required IReadOnlyList<string> Needed { get; init; }
}

/// <summary>A character, item, location or journal line that the quest refers to by number.</summary>
public sealed record QuestObject
{
    public required int Number { get; init; }
    public required string GameClass { get; init; }
    public required string? Name { get; init; }

    /// <summary>The people of a character or a listed group.</summary>
    public required IReadOnlyList<Ref> People { get; init; }

    /// <summary>What makes someone a member of a group that lists nobody.</summary>
    public required Check? Members { get; init; }

    public required IReadOnlyList<Ref> Dialogues { get; init; }

    /// <summary>When the dialogue is available, such as `EnableAlways`.</summary>
    public required string? DialogueForm { get; init; }

    public required IReadOnlyList<QuestPlace> Places { get; init; }

    /// <summary>In metres, for a location.</summary>
    public required double? Radius { get; init; }

    /// <summary>The height does not count when someone enters or leaves the location.</summary>
    public required bool? AnyHeight { get; init; }

    public required string? JournalEntry { get; init; }

    /// <summary>The hours of a time period.</summary>
    public required TimeRange? During { get; init; }

    /// <summary>The time an event is scheduled for from the start.</summary>
    public required Schedule? Schedule { get; init; }
}

/// <summary>A point, a scene object or the place someone is moved to.</summary>
public sealed record QuestPlace
{
    /// <summary>
    /// The scene object's GUID, which the row of a door, container, plant or placed item has as its id. Null
    /// when the quest names no object, or one that no longer exists.
    /// </summary>
    public required string? ObjectId { get; init; }

    public required string? ObjectName { get; init; }

    /// <summary>Who is moved here.</summary>
    public required Participant? Who { get; init; }

    /// <summary>
    /// Where the object stands, or null when the quest names neither an object that exists nor a point. When
    /// copies of an object share its GUID, this is the one that the author of the quest chose.
    /// </summary>
    public required Position? Position { get; init; }
}

public sealed record Schedule
{
    /// <summary>In game hours: since the first day when `IsDate`, else on the clock.</summary>
    public required double Hours { get; init; }

    public required bool IsDate { get; init; }
    public required bool Repeats { get; init; }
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

    /// <summary>The text the player reads in place of the name.</summary>
    public required string? Info { get; init; }

    public required string? JournalEntry { get; init; }
    public required string? SuccessJournalEntry { get; init; }
    public required string? FailureJournalEntry { get; init; }
    public required bool Optional { get; init; }
    public required bool Hidden { get; init; }
    public required IReadOnlyList<QuestMarker> Markers { get; init; }
}

public sealed record QuestMarker
{
    public required int QuestObject { get; init; }
    public required bool OnMap { get; init; }
    public required bool InWorld { get; init; }
}

/// <summary>A variable of a quest or of a graph.</summary>
public sealed record StoredVariable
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

    /// <summary>`OnSuccess`, `OnFailure`, or `Manual` for a set that a step of a graph gives.</summary>
    public required string Given { get; init; }

    public required bool EnabledAtStart { get; init; }
    public required IReadOnlyList<Reward> Rewards { get; init; }
}

public sealed record Reward
{
    public required string GameClass { get; init; }

    /// <summary>The number the game gives, negative for a loss.</summary>
    public required double? Amount { get; init; }

    /// <summary>
    /// The game's word for the amount, such as `Medium` or `Custom`. For a faction or a character, `VeryLow`
    /// is 5 points, `Low` 10, `Medium` 30 and `High` 50. Experience uses the words for other amounts.
    /// </summary>
    public required string? AmountName { get; init; }

    /// <summary>The faction whose standing changes.</summary>
    public required Ref? Faction { get; init; }

    /// <summary>The character whose relationship changes.</summary>
    public required int? QuestObject { get; init; }

    public required IReadOnlyList<CountedRef> Items { get; init; }
}

public sealed record Dialogue
{
    public required string Id { get; init; }

    /// <summary>
    /// The objects of an area that talk. Characters, quest objects, doors, containers, spawners and encounters
    /// list their dialogues in their own rows.
    /// </summary>
    public required IReadOnlyList<Speaker> Speakers { get; init; }

    /// <summary>The quest that `this quest` means in the graph.</summary>
    public required Ref? Quest { get; init; }

    public required Graph Graph { get; init; }
}

public sealed record Speaker
{
    public required string ObjectId { get; init; }

    /// <summary>The name a player reads on the object.</summary>
    public required string? ObjectName { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }
}

/// <summary>
/// A dialogue or quest graph. Nodes that only pass control on are removed, macros are put in place, and
/// nodes that nothing can reach are left out.
/// </summary>
public sealed record Graph
{
    public required IReadOnlyList<Node> Nodes { get; init; }
    public required IReadOnlyList<Edge> Edges { get; init; }
    public required IReadOnlyList<StoredVariable> Variables { get; init; }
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

    /// <summary>The game can start here without coming from another node.</summary>
    public required bool Entry { get; init; }

    /// <summary>
    /// Among greetings the game takes the highest that passes, and it lists topics from the highest down.
    /// </summary>
    public required int? Priority { get; init; }

    /// <summary>What has to hold before the game starts here.</summary>
    public required Check? Condition { get; init; }

    /// <summary>A greeting that the speaker starts when the player comes near.</summary>
    public required bool StartsByItself { get; init; }

    /// <summary>
    /// Whose name appears above the text. It holds several when the paths to this node leave different
    /// people in focus.
    /// </summary>
    public required IReadOnlyList<Participant> Speakers { get; init; }

    /// <summary>
    /// Said before the replies are offered. A choice that is an `Entry` is a topic, whose lines answer it.
    /// </summary>
    /// <remarks>
    /// The text is as the author wrote it, and `Statement.ApplyModifiers` fills it in when the game shows it:
    /// `[player]` with the suffixes `_full`, `_gender`, `_race`, `_shortrace` and `_age`, the same for `npc`,
    /// `[npc_1]` for a character of the quest, `[weather]`, `[weather_cat]`, `[time_...]`, `[0]` for an
    /// argument and the name of any variable of the graph. `[npc_full]` gives only the first name. In
    /// `<a = b ? "x" : "y">`, `!=` negates and `||` separates several values.
    /// </remarks>
    public required IReadOnlyList<string> Lines { get; init; }

    public required IReadOnlyList<Reply> Replies { get; init; }

    /// <summary>In the order the game tries them.</summary>
    public required IReadOnlyList<Branch> Branches { get; init; }

    public required IReadOnlyList<Action> Actions { get; init; }
    public required Check? Trigger { get; init; }

    /// <summary>
    /// The conversation closes here. When a path ends anywhere else, the game returns to the topics.
    /// </summary>
    public required bool ClosesConversation { get; init; }
}

public sealed record Branch
{
    /// <summary>The port of the edges that this branch takes.</summary>
    public required string Port { get; init; }

    /// <summary>Null for the branch taken when no other one holds.</summary>
    public required Check? Condition { get; init; }
}

public sealed record Reply
{
    /// <summary>The port of the edges that the reply takes.</summary>
    public required string Port { get; init; }

    public required string Text { get; init; }

    /// <summary>What has to hold for the reply to be offered, apart from its `Check`.</summary>
    public required Check? Condition { get; init; }

    /// <summary>
    /// The stat, race, trait, faction or relationship that decides about the reply. Passing it the first
    /// time gives experience.
    /// </summary>
    public required Check? Check { get; init; }

    /// <summary>The player sees neither the reply's check nor a loss of reputation.</summary>
    public required bool CheckIsSilent { get; init; }

    /// <summary>
    /// The port taken when the check fails. Null when a failing check hides the reply instead.
    /// </summary>
    public required string? FailurePort { get; init; }

    /// <summary>The words that replace the reply when the check would fail.</summary>
    public required string? FailureText { get; init; }

    /// <summary>What a failed check adds to the speaker's relationship to the player.</summary>
    public required int? ReputationOnFailure { get; init; }

    /// <summary>What picking the reply changes.</summary>
    public required IReadOnlyList<Action> Actions { get; init; }
}

public sealed record Edge
{
    public required int From { get; init; }
    public required int To { get; init; }

    /// <summary>The output that the flow leaves by, for a node with replies, branches or several outputs.</summary>
    public required string? Port { get; init; }
}

/// <summary>Who a check or action concerns, by role or by name.</summary>
public sealed record Participant
{
    public required ParticipantRole Role { get; init; }

    /// <summary>
    /// The person, for `Named` and for a quest object that is one person. Null for a `Named` person who no
    /// longer exists.
    /// </summary>
    public required Ref? Ref { get; init; }

    public required Ref? Quest { get; init; }
    public required int? QuestObject { get; init; }

    /// <summary>The variable, or the output of a node such as `OnCharacterDeath.Killer`.</summary>
    public required string? Name { get; init; }
}

public enum ParticipantRole
{
    Player,
    Speaker,
    Named,
    QuestObject,
    Variable,

    /// <summary>Someone that the graph finds while it runs.</summary>
    Computed,
}

/// <summary>
/// A condition, or a value that the game reads while it runs. `Any` and `All` combine other checks. Every
/// other kind names all it compares, so a check without a subject or value is a Problem, not a blank.
/// </summary>
public sealed record Check
{
    public required CheckKind Kind { get; init; }
    public required bool Negated { get; init; }

    /// <summary>
    /// The game's comparison, such as `GreaterOrEqualTo` or `containsAll`. Null for a value that is only read.
    /// </summary>
    public required string? Comparison { get; init; }

    public required Participant? Who { get; init; }

    /// <summary>The other side of a relationship, or the killer or attacker.</summary>
    public required Participant? Towards { get; init; }

    public required IReadOnlyList<Ref> Subjects { get; init; }

    /// <summary>Subjects that the export has no rows for, such as race groups, weathers and regions.</summary>
    public required IReadOnlyList<string> Names { get; init; }

    public required QuestPart? QuestPart { get; init; }

    /// <summary>A number, for amounts and custom thresholds.</summary>
    public required double? Amount { get; init; }

    /// <summary>The game's word, such as a difficulty, a state or a relationship tier.</summary>
    public required string? Value { get; init; }

    /// <summary>The variable, flag or event that is read.</summary>
    public required string? Name { get; init; }

    public required TimeRange? During { get; init; }

    /// <summary>The other side, when the game reads that too while it runs.</summary>
    public required Check? ComparedWith { get; init; }

    /// <summary>The combined checks, or the values that go into a computed one.</summary>
    public required IReadOnlyList<Check> Checks { get; init; }

    /// <summary>The game class that the check was read from.</summary>
    public required string GameClass { get; init; }
}

public enum CheckKind
{
    Any,
    All,

    /// <summary>Never holds, because the author switched it off or the game always answers no.</summary>
    Never,

    /// <summary>A fixed value among the inputs of a computed one.</summary>
    Constant,

    Stat,
    StatPercentage,
    Race,
    Trait,
    Faction,
    FactionStanding,
    FactionStance,
    Relationship,
    Hostility,
    Enemy,
    QuestState,
    QuestPhase,
    QuestObjective,
    QuestVariable,
    QuestEvent,
    RewardsEnabled,
    GraphVariable,
    GlobalVariable,
    Item,
    Equipped,
    Money,
    Dead,
    AreaCleared,
    AlreadySpoken,
    Once,
    Chance,
    Time,
    Weather,
    Effect,
    BookRead,
    TutorialSeen,
    RecipeLearned,
    Achievement,
    PlaceDiscovered,
    AtPlace,
    InCell,
    InRegion,
    AtQuestLocation,
    WithinDistance,
    AtHome,
    Detected,
    InCombat,
    Sneaking,
    Swimming,
    WeaponDrawn,
    PackageFlag,
    Character,
    CharacterTag,
    CharacterGroup,
    Bounty,
    GuardReaction,
    Level,
    Rumour,
    Shop,
    Discount,
    Lock,
    Damaged,
    Pickpocketed,
    Spawned,
    Conversation,
    Started,

    /// <summary>
    /// The game sets up a quest: the edge from the port `OnCreate` with a new game, before anything starts the
    /// quest, and the one from `OnLoad` with a saved game that knows it.
    /// </summary>
    QuestCreated,
    Message,

    /// <summary>A setting of the running program, such as its build profile.</summary>
    Program,

    /// <summary>C# written into the node. `Value` holds the code.</summary>
    Script,

    /// <summary>A computed value. `GameClass` and `Name` say how, and `Checks` holds its inputs.</summary>
    Other,

    /// <summary>A class the mod does not read. Each one is also a Problem.</summary>
    Unread,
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

    /// <summary>The other side of a relationship or a fight.</summary>
    public required Participant? Towards { get; init; }

    public required IReadOnlyList<Ref> Subjects { get; init; }
    public required QuestPart? QuestPart { get; init; }

    /// <summary>The number the game uses, negative for a loss.</summary>
    public required double? Amount { get; init; }

    /// <summary>The game's word for an amount or a state, or the text that is shown.</summary>
    public required string? Value { get; init; }

    /// <summary>The variable, flag, event, achievement or shop switch that changes.</summary>
    public required string? Name { get; init; }

    /// <summary>
    /// `Set`, `Add`, `Subtract`, `Multiply` or `Divide`, for a variable, for health and for a price from `From`.
    /// </summary>
    public required string? Operation { get; init; }

    /// <summary>
    /// Where the value or the subject comes from when the game reads it while it runs, or what the action
    /// needs when the game attaches a condition to it.
    /// </summary>
    public required Check? From { get; init; }

    public required AppliedEffect? Effect { get; init; }
    public required string GameClass { get; init; }
}

public enum ActionKind
{
    SetQuestState,
    SetQuestPhase,
    SetObjective,
    SetQuestVariable,
    SetGraphVariable,
    SetGlobalVariable,
    TriggerQuestEvent,
    ScheduleQuestEvent,
    AddJournalEntry,
    EnableRewards,
    GiveRewards,
    ChangeRelationship,
    ChangeFactionStanding,
    ChangeFactionStance,
    ChangeFactionEnemy,
    ChangeHostility,
    ChangeAlly,
    JoinFaction,
    LeaveFaction,
    GiveItem,
    TakeItem,
    ChangeContainer,
    ChangeMoney,
    GiveExperience,
    ChangeHealth,
    ApplyEffect,
    RemoveEffect,
    OpenShop,
    SwitchShopStock,
    SwitchDiscount,
    OpenTraining,
    OpenTravel,
    OpenInventory,
    Travel,
    StartFight,
    Kill,
    Despawn,
    Spawn,
    Teleport,
    ChangeRoutine,
    ChangeDialogue,
    ChangeLock,
    ChangeAppearance,
    ChangeScene,
    ChangeWeather,
    AddMapMarker,
    GiveAchievement,
    Repair,
    Imprison,
    ChangeBounty,
    LearnRecipe,
    UnlockKnowledge,
    SwitchRumour,
    ShowMessage,
    ShowTutorial,
    PassTime,
    StartConversation,
    AddConversationMember,

    /// <summary>The speaker tells a rumour that `From` lets through.</summary>
    TellRumour,

    /// <summary>Keeps a value for the graph itself, such as the number a line shows as `[0]`.</summary>
    StoreValue,

    /// <summary>C# written into the node. `Value` holds the code.</summary>
    Script,

    /// <summary>Another effect. `GameClass` and `Name` say which.</summary>
    Other,
}

public sealed record KnowledgeEntry
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Category { get; init; }
    /// <summary>Unlocked one at a time, in this order.</summary>
    public required IReadOnlyList<string> Entries { get; init; }

    /// <summary>The creatures, with all that inherit from them, whose defeat unlocks an entry.</summary>
    public required IReadOnlyList<Ref> UnlockedByDefeating { get; init; }

    /// <summary>The creatures among them that do not count.</summary>
    public required IReadOnlyList<Ref> ExceptDefeating { get; init; }

    /// <summary>For each entry. Null when no defeat unlocks anything.</summary>
    public required int? DefeatsNeeded { get; init; }
}

public sealed record Rumour
{
    public required string Id { get; init; }
    public required bool AlwaysActive { get; init; }

    /// <summary>The events that start the rumour. Any one is enough. A quest or dialogue can start it too.</summary>
    public required IReadOnlyList<Check> StartedBy { get; init; }

    /// <summary>How long those events keep it going, in game seconds. Null when there are none.</summary>
    public required double? Duration { get; init; }

    /// <summary>Only the first line whose conditions hold is told. Otherwise each such line may be.</summary>
    public required bool FirstMatchOnly { get; init; }

    public required IReadOnlyList<RumourLine> Lines { get; init; }
}

public sealed record RumourLine
{
    /// <summary>One is drawn at random.</summary>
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
    /// <summary>Regular expressions that the game matches with whole words, in upper or lower case.</summary>
    public required IReadOnlyList<string> Spellings { get; init; }

    /// <summary>With the note on the language that the game adds.</summary>
    public required string? Definition { get; init; }

    /// <summary>The asset name of the category.</summary>
    public required string Category { get; init; }

    /// <summary>The quest whose dialogues link the name, or null when every text does.</summary>
    public required Ref? Quest { get; init; }
}


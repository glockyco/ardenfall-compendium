using System;
using ArdenfallCompendium.Contract;
using Action = ArdenfallCompendium.Contract.Action;

namespace ArdenfallCompendium.Reading;

/// <summary>Records with every optional member empty, to fill with `with`.</summary>
internal static class Blank
{
    public static readonly Participant Player = Participant(ParticipantRole.Player);
    public static readonly Participant Speaker = Participant(ParticipantRole.Speaker);

    public static Check Check(CheckKind kind, string gameClass) => new()
    {
        Kind = kind,
        Negated = false,
        Comparison = null,
        Who = null,
        Towards = null,
        Subjects = Array.Empty<Ref>(),
        Names = Array.Empty<string>(),
        QuestPart = null,
        Amount = null,
        Value = null,
        Name = null,
        During = null,
        ComparedWith = null,
        Checks = Array.Empty<Check>(),
        GameClass = gameClass,
    };

    public static Action Action(ActionKind kind, string gameClass) => new()
    {
        Kind = kind,
        Who = null,
        Towards = null,
        Subjects = Array.Empty<Ref>(),
        QuestPart = null,
        Amount = null,
        Value = null,
        Name = null,
        Operation = null,
        From = null,
        Effect = null,
        GameClass = gameClass,
    };

    public static Participant Participant(ParticipantRole role) => new()
    {
        Role = role,
        Ref = null,
        Quest = null,
        QuestObject = null,
        Name = null,
    };

    public static EntryEffect EntryEffect(EntryEffectKind kind, string gameClass) => new()
    {
        Kind = kind,
        On = EntryMoment.Enter,
        When = null,
        After = null,
        Targets = Array.Empty<Position>(),
        Subjects = Array.Empty<Ref>(),
        Text = null,
        Node = null,
        GameClass = gameClass,
    };

    public static QuestPart QuestPart(Ref quest) => new()
    {
        Quest = quest,
        Phase = null,
        Objective = null,
        QuestObject = null,
        RewardSet = null,
        Event = null,
    };
}

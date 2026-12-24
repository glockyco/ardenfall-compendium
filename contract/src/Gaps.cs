using System;

namespace ArdenfallCompendium.Contract;

/// <summary>
/// A member that this game cannot fill. Never read it as an answer: a gap says nothing about the game's
/// things, and an empty list or a null in its place doesn't mean that there are none.
/// </summary>
/// <remarks>
/// A member of <see cref="Snapshot"/> with a gap has an empty file. A member of any other record is null in
/// every row. `contract/gaps.ts` checks both, and that nothing else is null which needs a gap to be.
/// </remarks>
public sealed record Gap
{
    /// <summary>The record of this contract, such as `Armor`, or `Snapshot` for a whole file.</summary>
    public required string Record { get; init; }

    /// <summary>The member as the files name it, such as `magicRating`.</summary>
    public required string Member { get; init; }

    public required GapReason Reason { get; init; }
}

public enum GapReason
{
    /// <summary>The game has no such thing.</summary>
    NotInGame,

    /// <summary>
    /// The game has it, but works in another way than the member describes. The results lie in files of that
    /// game's own.
    /// </summary>
    WorksDifferently,
}

/// <summary>Marks a member that is null only where a <see cref="Gap"/> names it. Anywhere else null is an error.</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class NullOnlyForGapAttribute : Attribute
{
}

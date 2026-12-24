using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.Questing;
using ArdenfallCompendium.Contract;
using ParadoxNotion;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the conditions and events that assets and components outside the graphs carry.</summary>
public static partial class Checks
{
    /// <summary>What a swapper of objects asks of its quest.</summary>
    public static Check Read(ReadingRun run, QuestSceneObjectSwapper swapper, Ref owner) =>
        ReadAll(run, new[] { swapper }, owner, (reader, asked) => Quest(
            reader, typeof(QuestSceneObjectSwapper).FullName!, asked.quest, asked.swapMode.ToString(), asked.phaseID,
            asked.state, asked.variableID) with
        {
            Negated = asked.invertValue,
        }).Single();

    private static IReadOnlyList<Check> ReadAll<T>(
        ReadingRun run, IEnumerable<T?>? sources, Ref owner, Func<GraphReader, T, Check?> read)
        where T : class
    {
        var checks = new List<Check>();
        if (sources == null) return checks;
        var reader = new GraphReader(run, owner);
        foreach (var source in sources)
        {
            if (source == null) continue;
            try
            {
                if (read(reader, source) is { } check) checks.Add(check);
            }
            catch (UnresolvedException missing)
            {
                reader.Report(missing, source.GetType().FullName!);
                checks.Add(Blank.Check(CheckKind.Never, source.GetType().FullName!));
            }
            catch (InvalidOperationException exception)
            {
                run.Report(ProblemKind.ReadFailed, owner, source.GetType().FullName!, exception.ToString());
                checks.Add(Blank.Check(CheckKind.Unread, source.GetType().FullName!));
            }
        }

        return checks;
    }

    /// <param name="mode">The name in one of the enums that the game keeps for it.</param>
    private static Check Quest(
        GraphReader reader, string name, QuestData quest, string mode, int phase, QuestState state, int variable)
    {
        var part = Blank.QuestPart(reader.Reference(quest, name) ?? throw new UnresolvedException("The quest has no identity."));
        switch (mode)
        {
            case "QuestPhase":
                if (quest.GetPhase(phase) == null) throw new UnresolvedException($"The quest has no phase {phase}.");
                return Blank.Check(CheckKind.QuestPhase, name) with { QuestPart = part with { Phase = phase } };
            case "QuestState":
                return reader.QuestIs(name, part, state.ToString());
            case "QuestVariableBool":
                return Blank.Check(CheckKind.QuestVariable, name) with
                {
                    QuestPart = part,
                    Name = quest.GetQuestVariableByID(variable)?.friendlyID
                        ?? throw new UnresolvedException($"The quest has no variable {variable}."),
                    Comparison = nameof(CompareMethod.EqualTo),
                    Value = "True",
                };
            default:
                throw new InvalidOperationException($"No reader knows the mode '{mode}'.");
        }
    }
}

using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Dialog;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the conversations that are loaded before any area is.</summary>
public sealed class DialoguesReader : IReader<Dialogue>
{
    public IEnumerable<Dialogue> Read(ReadingRun run)
    {
        foreach (var (id, graph) in GameAssets.All<DialogFlowGraph>())
        {
            if (Of(run, id, graph) is { } dialogue) yield return dialogue;
        }
    }

    internal static Dialogue? Of(ReadingRun run, Ref id, DialogFlowGraph graph) =>
        run.Row(id, "DialogFlowGraph", () => new Dialogue
        {
            Id = id.Id,
            Speakers = Array.Empty<Speaker>(),
            Quest = run.Ref(graph.AttachedQuest, id, "DialogFlowGraph.AttachedQuest"),
            Graph = new GraphReader(run, id).Read(graph),
        });
}

/// <summary>Reads the conversations that an area brings along, and the objects in it that talk.</summary>
/// <remarks>Characters, quest objects, doors, containers, spawners and encounters list theirs in their own rows.</remarks>
public sealed class SceneDialogueReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        // Several objects of one area can share a conversation.
        var read = new Dictionary<string, Dialogue?>();
        foreach (var talker in cell.All<SimpleDialogInteractable>())
        {
            var speaker = new Speaker
            {
                ObjectId = cell.IdOf(talker).Id,
                ObjectName = Values.Text(talker.dialogName),
                Position = cell.PositionOf(talker),
                PresentAtStart = talker.gameObject.activeInHierarchy,
            };
            cell.AddSpeaker(talker, speaker.ObjectId);
            foreach (var graph in talker.dialogs)
            {
                if (Dialogue(run, cell, graph, read) is not { } dialogue) continue;
                rows.Dialogues.Add(dialogue with { Speakers = new[] { speaker } });
                cell.AddMade(talker, new Ref { Kind = Kind.Dialogue, Id = dialogue.Id });
            }
        }

        foreach (var graph in ThisGame.DialoguesOf(cell).Distinct())
        {
            if (Dialogue(run, cell, graph, read) is { } dialogue) rows.Dialogues.Add(dialogue);
        }
    }

    private static Dialogue? Dialogue(
        ReadingRun run, CellScene cell, DialogFlowGraph? graph, Dictionary<string, Dialogue?> read)
    {
        if (run.Ref(graph, cell.CellRef, "DialogFlowGraph") is not { } id) return null;
        if (!read.TryGetValue(id.Id, out var dialogue)) read.Add(id.Id, dialogue = DialoguesReader.Of(run, id, graph!));
        return dialogue;
    }
}

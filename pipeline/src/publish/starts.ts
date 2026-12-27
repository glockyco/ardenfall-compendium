import type { Quest } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Ask } from "./asks.ts";
import type { Condition } from "./document.ts";
import { together } from "./gate.ts";
import { needsOf, type Speaker, type Step, type Story, stepsOf } from "./stories.ts";

/** A conversation that starts a quest. */
export interface Start {
  readonly speaker: Speaker;
  readonly needs: readonly Ask[];
  /** Set when we don't know whether it ever happens. */
  readonly marks: readonly Condition[];
}

/**
 * Every conversation that starts a quest. Many quests start themselves on an event of theirs, and then the
 * conversation triggers that event.
 */
export function startsOf(loaded: LoadedSnapshot, stories: readonly Story[], quest: Quest): Start[] {
  const steps = stepsOf(stories);
  const starting = steps.filter(
    ({ action: { kind, value, questPart }, story }) =>
      kind === "setQuestState" &&
      value === "started" &&
      (questPart?.quest.id ?? story.quest?.id) === quest.id,
  );
  const events = new Set(starting.flatMap((step) => eventBefore(step)));
  const triggering = steps.filter(
    ({ action: { kind, questPart } }) =>
      kind === "triggerQuestEvent" &&
      questPart !== null &&
      events.has(`${questPart.quest.id} ${questPart.event}`),
  );
  return [...starting, ...triggering].flatMap(({ story, speakers, nodeId, action, marks }) => {
    if (speakers === null) return [];
    const needs = needsOf(loaded, { story, nodeId, action });
    return needs === null
      ? []
      : speakers.map((speaker) => ({
          speaker,
          needs,
          marks: together(speaker.marks, marks),
        }));
  });
}

/** The events of the quest's rules from which the flow comes to a step. */
function eventBefore({ story: { graph, speakers }, nodeId }: Step): string[] {
  if (speakers !== null) return [];
  const before = new Set([nodeId]);
  // A set also visits what is added while it is walked.
  for (const id of before) {
    for (const { from, to } of graph.edges) if (to === id) before.add(from);
  }
  return graph.nodes.flatMap(({ id, entry, trigger }) =>
    before.has(id) && entry && trigger?.kind === "questEvent" && trigger.questPart !== null
      ? [`${trigger.questPart.quest.id} ${trigger.questPart.event}`]
      : [],
  );
}

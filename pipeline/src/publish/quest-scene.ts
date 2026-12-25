import type { Action, Check, Graph, Quest } from "../../../contract/generated/snapshot.ts";
import { CHANGING, QuestRules, type RunScope } from "../rules/quest-run.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Move, QuestScene } from "./quest-ways.ts";
import type { Story } from "./stories.ts";

/** What a player does in the world that the rules of a quest wait for. */
const DEEDS = new Set<Check["kind"]>([
  "atQuestLocation",
  "item",
  "equipped",
  "bookRead",
  "lock",
  "areaCleared",
  "damaged",
  "time",
]);

const actionsOf = ({ nodes }: Graph): Action[] =>
  nodes.flatMap(({ actions, replies }) => [
    ...actions,
    ...replies.flatMap((reply) => reply.actions),
  ]);

/** What of the game takes part in a quest. */
export function sceneOf(
  { loaded, stories }: { readonly loaded: LoadedSnapshot; readonly stories: readonly Story[] },
  quest: Quest,
  watching: readonly Check[],
  keepsAll: boolean,
): QuestScene {
  const { rows } = loaded;
  const possible = new Set(stories.flatMap(({ steps }) => steps.map(({ action }) => action)));
  const known = new Set(stories.map(({ graph }) => graph));
  const own = loaded.snapshot.dialogues.filter((one) => one.quest?.id === quest.id);
  // An object of a quest can stand elsewhere than the export says, so its conversation still counts.
  const lost = own.filter(({ graph, id }) => {
    const holder = quest.objects.find(({ dialogues }) => dialogues.some((one) => one.id === id));
    return !known.has(graph) && holder !== undefined && holder.people.length === 0;
  });
  for (const { graph } of lost) for (const action of actionsOf(graph)) possible.add(action);
  const changes = (graph: Graph, own: Quest | null, ids: ReadonlySet<string>): boolean =>
    actionsOf(graph).some(
      (action) =>
        possible.has(action) &&
        CHANGING.has(action.kind) &&
        action.kind !== "takeItem" &&
        ids.has(action.questPart?.quest.id ?? own?.id ?? ""),
    );
  // Some quests run a part of their rules in the rules of another one, and it answers with an event.
  const followed = new Set([quest.id]);
  const rulesOf = stories.filter(({ speakers }) => speakers === null);
  for (const story of rulesOf) {
    const other = story.quest;
    if (
      other === null ||
      other.id === quest.id ||
      (!other.hiddenInJournal && !(other.name ?? "").includes("_"))
    )
      continue;
    if (changes(story.graph, other, new Set([quest.id]))) followed.add(other.id);
  }
  const rules = new QuestRules(loaded, followed, (action) => possible.has(action), keepsAll);

  const talks: RunScope[] = [];
  const holders = new Map<string, readonly (readonly string[])[]>();
  for (const { graph, quest: own, speakers } of stories) {
    if (speakers === null || !changes(graph, own, followed)) continue;
    const id = loaded.snapshot.dialogues.find((dialogue) => dialogue.graph === graph)?.id;
    const scope = { key: `dialogue ${id}`, quest: own, graph };
    talks.push(scope);
    holders.set(
      scope.key,
      speakers.map(({ figure }) => (figure?.origin.kind === "person" ? [figure.origin.id] : [])),
    );
  }

  for (const { id, graph } of lost) {
    const scope = { key: `dialogue ${id}`, quest, graph };
    talks.push(scope);
    holders.set(scope.key, [[]]);
  }

  const needed = new Set(
    quest.requiredPeople.flatMap(({ who, failsOnDeath, needed: stages }) =>
      failsOnDeath && stages.includes("DuringQuest") ? rules.peopleIn(who, quest) : [],
    ),
  );
  const happenings: Move["act"][] = [];
  for (const id of followed) {
    const own = rows.quest.get(id);
    if (own?.graph == null) continue;
    const scope = { key: `quest ${id}`, quest: own, graph: own.graph };
    for (const node of own.graph.nodes) {
      const { trigger } = node;
      if (trigger === null) continue;
      if (trigger.kind === "dead") {
        const people = rules.peopleIn(trigger.who, own);
        if (people.length > 0 && !people.some((one) => needed.has(one)))
          happenings.push({ kind: "death", check: trigger, people });
      } else if (DEEDS.has(trigger.kind) && !leaves(own.graph, node.id))
        happenings.push({ kind: "trigger", scope, node });
    }
  }
  return {
    quest,
    rules,
    talks,
    watching,
    happenings,
    holdersOf: ({ key }) => (holders.get(key) ?? []).flat(),
    canTalk: ({ key }, run) =>
      (holders.get(key) ?? []).some((people) => !people.some((id) => run.isDead(id))),
  };
}

/** Whether the rules only wait for the player to walk away. */
const leaves = ({ edges }: Graph, nodeId: number): boolean =>
  edges.filter(({ from }) => from === nodeId).every(({ port }) => port === "On Leave");

import type {
  Action,
  Check,
  CheckKind,
  Graph,
  Node,
  Quest,
} from "../../../contract/generated/snapshot.ts";
import { CHANGING, isOver, QuestRules, type RunScope } from "../rules/quest-run.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Move, QuestScene } from "./quest-ways.ts";
import type { Story } from "./stories.ts";

/**
 * How the search treats a rule that waits for something:
 *
 * - `deed`: a player brings it about, so it is a move of its own.
 * - `rule`: a change of a quest sets it off, and the run follows it.
 * - `aside`: a player can bring it about, and the page tells it beside the step instead of as a way.
 * - `left`: nobody follows it. `unreadTriggers` stops the publication when something hangs on it.
 */
type Waiting = "deed" | "rule" | "aside" | "left";

const TRIGGERS: Partial<Record<CheckKind, Waiting>> = {
  atQuestLocation: "deed",
  item: "deed",
  equipped: "deed",
  bookRead: "deed",
  lock: "deed",
  areaCleared: "deed",
  damaged: "deed",
  dead: "deed",
  time: "deed",
  effect: "aside",
  questState: "rule",
  questPhase: "rule",
  questObjective: "rule",
  questVariable: "rule",
  questEvent: "rule",
  questCreated: "rule",
  started: "rule",
};

/** The game sends it when someone sees a player take what isn't theirs. */
const CAUGHT = "Ardenfall.CharacterDetectStealPickupMessage";

/** `spawned` also waits for the end of someone. */
const DEATH_PORT = "On Death";

/** A door that someone opens in whatever way. The rules look at its lock again and again. */
const waitsForDoor = ({ kind, checks }: Check): boolean =>
  kind === "all" &&
  checks.some(({ name, negated }) => name === "IsLocked" && negated) &&
  checks.every(({ name }) => name === "IsLocked" || name === "isloaded");

function waitingOf(trigger: Check): Waiting {
  if (waitsForDoor(trigger)) return "deed";
  if (trigger.kind === "message" && trigger.name === CAUGHT) return "aside";
  return TRIGGERS[trigger.kind] ?? "left";
}

/**
 * Whether a rule waits for a thing that somebody deleted from the world. The quest still has its name, but the export
 * finds neither the thing nor a position. The game never tells such a rule of anything, so a player who opens the lock
 * of what stands there now gets nowhere.
 */
function isBlind(trigger: Check, rules: QuestRules): boolean {
  const parts = [trigger, ...trigger.checks].flatMap(({ questPart }) => questPart ?? []);
  return parts.some((part) => {
    const places = rules.object(part)?.places ?? [];
    return places.length > 0 && places.every(({ objectId, position }) => objectId === null && position === null); // prettier-ignore
  });
}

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
    holders.set(scope.key, holdersIn(speakers));
  }

  // Some people only pay once the quest has ended, in a conversation that changes nothing about it.
  const later: RunScope[] = [];
  for (const { graph, quest: own, speakers } of stories) {
    if (speakers === null || talks.some((talk) => talk.graph === graph)) continue;
    if (!looksAtEnd(graph, own, quest.id)) continue;
    const id = loaded.snapshot.dialogues.find((dialogue) => dialogue.graph === graph)?.id;
    const scope = { key: `dialogue ${id}`, quest: own, graph };
    later.push(scope);
    holders.set(scope.key, holdersIn(speakers));
  }
  rules.countGiftsIn(later);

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
  const asides: { readonly scope: RunScope; readonly node: Node }[] = [];
  const deaths = new Set<string>();
  for (const id of followed) {
    const own = rows.quest.get(id);
    if (own?.graph == null) continue;
    const scope = { key: `quest ${id}`, quest: own, graph: own.graph };
    for (const node of own.graph.nodes) {
      const { trigger } = node;
      if (trigger === null) continue;
      const isDeath =
        trigger.kind === "dead" ||
        (trigger.kind === "spawned" &&
          own.graph.edges.some(({ from, port }) => from === node.id && port === DEATH_PORT));
      if (isDeath) {
        const people = rules.peopleIn(trigger.who, own);
        const key = people.join();
        if (people.length === 0 || people.some((one) => needed.has(one)) || deaths.has(key))
          continue;
        deaths.add(key);
        happenings.push({ kind: "death", people });
      } else if (isBlind(trigger, rules)) continue;
      else if (waitingOf(trigger) === "aside") asides.push({ scope, node });
      else if (waitingOf(trigger) === "deed" && !leaves(own.graph, node.id))
        happenings.push({ kind: "trigger", scope, node });
    }
  }
  // No rule waits for a death that a player only tells someone about.
  for (const { graph, quest: own } of talks)
    for (const { who } of graph.nodes.flatMap(({ replies }) =>
      replies.flatMap(({ condition }) => deathsIn(condition)),
    )) {
      const people = rules.peopleIn(who, own);
      const [first] = people;
      if (first === undefined || people.some((one) => needed.has(one)) || deaths.has(people.join()))
        continue;
      deaths.add(people.join());
      happenings.push({ kind: "death", people });
    }
  // Who no longer talks to a player says so in a check that changes nothing about the quest.
  const refusals = talks.flatMap(({ graph }) =>
    graph.nodes.flatMap(({ gameClass, condition }) =>
      gameClass.endsWith("RefuseToSpeakFlowNode") && condition !== null ? [condition] : [],
    ),
  );
  return {
    quest,
    rules,
    talks,
    later,
    watching: [...watching, ...refusals],
    happenings,
    asides,
    holdersOf: ({ key }) => (holders.get(key) ?? []).flat(),
    canTalk: ({ key }, run) =>
      (holders.get(key) ?? []).some(
        (people) =>
          !people.some((id) => (isOver(run.stateOf(quest.id)) ? run.isAway(id) : run.isDead(id))),
      ),
  };
}

const holdersIn = (speakers: NonNullable<Story["speakers"]>): string[][] =>
  speakers.map(({ figure }) => (figure?.origin.kind === "person" ? [figure.origin.id] : []));

/** The deaths that a check asks for. */
const deathsIn = (check: Check | null): Check[] =>
  check === null || check.negated
    ? []
    : check.kind === "dead"
      ? [check]
      : check.checks.flatMap(deathsIn);

/** Whether a conversation has something to say only after the good end of a quest. */
function looksAtEnd({ nodes }: Graph, own: Quest | null, questId: string): boolean {
  const looks = (check: Check | null): boolean =>
    check !== null &&
    ((check.kind === "questState" &&
      (check.value === "succeeded" || check.value === "completed") &&
      (check.questPart?.quest.id ?? own?.id) === questId) ||
      check.checks.some(looks));
  return nodes.some(
    ({ condition, replies, branches }) =>
      looks(condition) ||
      replies.some((reply) => looks(reply.condition)) ||
      branches.some((branch) => looks(branch.condition)),
  );
}

/** Whether the rules only wait for the player to walk away. */
const leaves = ({ edges }: Graph, nodeId: number): boolean =>
  edges.filter(({ from }) => from === nodeId).every(({ port }) => port === "On Leave");

/**
 * The rules that wait for something which the search doesn't follow, although a part of the quest hangs on them:
 * a task, a phase, an end, an event or a variable that something else asks for.
 */
export function unreadTriggers({ rules, talks, later }: QuestScene): string[] {
  const graphs = [
    ...rules.running.flatMap((quest) =>
      quest.graph === null ? [] : [{ quest, graph: quest.graph }],
    ),
    ...[...talks, ...later].map(({ quest, graph }) => ({ quest, graph })),
  ];
  const open: { quest: Quest; node: Node; behind: ReadonlySet<Node>; known: ReadonlySet<Node> }[] = []; // prettier-ignore
  for (const quest of rules.running)
    for (const node of quest.graph?.nodes ?? []) {
      const { trigger } = node;
      if (trigger === null || quest.graph === null) continue;
      const behind = nodesBehind(quest.graph, node);
      // What follows the death of someone is known.
      const dead =
        trigger.kind === "spawned" ? nodesBehind(quest.graph, node, DEATH_PORT) : new Set<Node>();
      if (waitingOf(trigger) === "left" && !(trigger.kind in EXCUSED))
        open.push({ quest, node, behind, known: dead });
    }
  const isAsked = ({ name, questPart }: Action, own: Quest, behind: ReadonlySet<Node>): boolean => {
    const asks = (check: Check | null, quest: Quest | null): boolean =>
      check !== null &&
      ((check.kind === "questVariable" &&
        check.name === name &&
        (check.questPart?.quest.id ?? quest?.id) === (questPart?.quest.id ?? own.id)) ||
        check.checks.some((one) => asks(one, quest)));
    return graphs.some(({ quest, graph }) =>
      graph.nodes.some(
        (node) =>
          !behind.has(node) &&
          [
            node.condition,
            node.trigger,
            ...node.branches.map(({ condition }) => condition),
            ...node.replies.flatMap(({ condition, check }) => [condition, check]),
          ].some((check) => asks(check, quest)),
      ),
    );
  };
  return open.flatMap(({ quest, node, behind, known }) => {
    const lost = [...behind]
      .filter((one) => !known.has(one))
      .flatMap(({ actions }) => actions)
      .filter(
        (one) =>
          DECIDING.has(one.kind) &&
          rules.canHappen(one) &&
          (one.kind !== "setQuestVariable" || isAsked(one, quest, behind)),
      );
    if (lost.length === 0) return [];
    const { kind, name } = node.trigger ?? {};
    const what = [...new Set(lost.map((one) => [one.kind, one.name].filter(Boolean).join(" ")))];
    return [`node ${node.id} waits for ${[kind, name].filter(Boolean).join(" ")} and brings ${what.join(", ")}`]; // prettier-ignore
  });
}

/** The waits that nobody follows although something hangs on them, each with the reason why no page misses it. */
const EXCUSED: Partial<Record<CheckKind, string>> = {
  hostility: "it comes with a fight, and the page warns of what starts the fight",
};

/** What a quest can't go on or end without. */
const DECIDING = new Set<Action["kind"]>([
  "setQuestState",
  "setQuestPhase",
  "setObjective",
  "setQuestVariable",
  "triggerQuestEvent",
  "enableRewards",
  "giveRewards",
]);

/** The nodes that follow a rule, and itself. With `first`, only those behind that port of it. */
function nodesBehind({ nodes, edges }: Graph, start: Node, first?: string): ReadonlySet<Node> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const seen = new Set<Node>([start]);
  for (const one of seen)
    for (const { from, to, port } of edges) {
      if (from !== one.id || (one === start && first !== undefined && port !== first)) continue;
      const next = byId.get(to);
      if (next !== undefined) seen.add(next);
    }
  return seen;
}

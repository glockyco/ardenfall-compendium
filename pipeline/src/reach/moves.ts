import type { Action, Dialogue, Position, Quest } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { Checks } from "./checks.ts";

/** Where a quest puts someone before a new game begins. */
export interface Placement {
  readonly quest: Quest;
  readonly position: Position;
  /** Whether they talk only about the quest there, so that nobody can trade with them. */
  readonly isKept: boolean;
}

/**
 * The people whom a quest moves when the game creates it. `QuestManager` creates every quest that isn't switched
 * off with a new game, before anything starts it. A saved game that already knows the quest only loads it.
 */
export function placementsOf(loaded: LoadedSnapshot): Map<string, Placement> {
  const placements = new Map<string, Placement>();
  const checks = new Checks(loaded);
  for (const quest of loaded.snapshot.quests) {
    if (quest.disabled) continue;
    const created = nodesAtCreation(quest);
    if (created.size === 0) continue;
    for (const { id, actions } of quest.graph?.nodes ?? []) {
      if (!created.has(id)) continue;
      for (const action of actions) {
        if (!isMove(action)) continue;
        const target = quest.objects.find(({ number }) => number === action.questPart?.questObject);
        const position = target?.places.find((place) => place.position !== null)?.position;
        if (position == null) continue;
        for (const person of peopleIn(action.who, quest))
          placements.set(person, {
            quest,
            position,
            isKept: keepsToItself(loaded, checks, quest, person),
          });
      }
    }
  }
  return placements;
}

/**
 * The nodes that always run when the game creates a quest. The other exit of the same node runs when a saved game
 * is loaded. What asks for something isn't certain, so the way ends there.
 */
export function nodesAtCreation({ graph }: Quest): ReadonlySet<number> {
  const { nodes, edges } = graph ?? { nodes: [], edges: [] };
  const rows = new Map(nodes.map((node) => [node.id, node]));
  const isPlain = (id: number): boolean => {
    const node = rows.get(id);
    return node !== undefined && node.condition === null;
  };
  const found = new Set(
    edges.flatMap(({ from, to, port }) =>
      port === "OnCreate" &&
      rows.get(from)?.gameClass.endsWith("OnQuestLoadState") === true &&
      isPlain(to)
        ? [to]
        : [],
    ),
  );
  // A set also visits what is added while it is walked.
  for (const id of found) {
    const node = rows.get(id);
    if (node === undefined || node.branches.length > 0 || node.replies.length > 0) continue;
    for (const { from, to } of edges) if (from === id && isPlain(to)) found.add(to);
  }
  return found;
}

/**
 * Whether each conversation that the quest gives someone closes in the end, as long as nothing in the quest has
 * changed. `DialogController` shows the topics of their own conversations, such as the shop, only after a
 * conversation that returns to them.
 */
function keepsToItself(
  { rows }: LoadedSnapshot,
  checks: Checks,
  quest: Quest,
  personId: string,
): boolean {
  const own = quest.objects
    .filter(({ people }) => people.some(({ id }) => id === personId))
    .flatMap(({ dialogues }) => dialogues.flatMap(({ id }) => rows.dialogue.get(id) ?? []));
  return own.length > 0 && own.every((dialogue) => alwaysCloses(dialogue, checks));
}

function alwaysCloses({ graph: { nodes, edges } }: Dialogue, checks: Checks): boolean {
  const rows = new Map(nodes.map((node) => [node.id, node]));
  const next = Map.groupBy(edges, ({ from }) => from);
  const greetings = nodes.filter(
    ({ entry, condition }) => entry && checks.ofAny(condition).atStart !== false,
  );
  const seen = new Set(greetings.map(({ id }) => id));
  for (const id of seen) {
    const node = rows.get(id);
    if (node === undefined || node.closesConversation === true) continue;
    // Whoever attacks doesn't talk on.
    if (node.actions.some(({ kind }) => kind === "startFight")) continue;
    const following = next.get(id) ?? [];
    if (following.length === 0) return false;
    for (const { to } of following) seen.add(to);
  }
  return greetings.length > 0;
}

/** The steps of the quests that move someone after the start of the game, with the node that they belong to. */
export function movesOf(
  quests: readonly Quest[],
): { readonly quest: Quest; readonly nodeId: number; readonly action: Action }[] {
  return quests.flatMap((quest) => {
    const created = nodesAtCreation(quest);
    return (quest.graph?.nodes ?? [])
      .filter(({ id }) => !created.has(id))
      .flatMap(({ id: nodeId, actions, replies }) =>
        [...actions, ...replies.flatMap((reply) => reply.actions)]
          .filter((action) => isMove(action) && action.who !== null && action.who.role !== "player")
          .map((action) => ({ quest, nodeId, action })),
      );
  });
}

/** The steps of a quest that bring someone to a spot. */
export function stepsTo(quest: Quest, personId: string, position: Position): number[] {
  return (quest.graph?.nodes ?? []).flatMap(({ id, actions, replies }) =>
    [...actions, ...replies.flatMap((reply) => reply.actions)].some((action) => {
      if (!isMove(action)) return false;
      const target = quest.objects.find(({ number }) => number === action.questPart?.questObject);
      const place = target?.places.find((one) => one.position === position);
      if (place === undefined) return false;
      // A step for several people names each of them at their own spot.
      return place.who?.ref?.kind === "person"
        ? place.who.ref.id === personId
        : peopleIn(action.who, quest).includes(personId);
    })
      ? [id]
      : [],
  );
}

/** Whether a quest that keeps someone from the start of the game lets them go with a move of its own. */
export function isReturn(placement: Placement | undefined, quest: Quest): boolean {
  return placement?.isKept === true && placement.quest === quest;
}

/** The people that a step is about. */
export function peopleIn(who: Action["who"], quest: Quest): string[] {
  if (who?.ref?.kind === "person") return [who.ref.id];
  const object = quest.objects.find(({ number }) => number === who?.questObject);
  return who === null ? [] : (object?.people ?? []).map(({ id }) => id);
}

/** Whether a step moves a character or a thing somewhere. */
export function isMove({ kind, value }: Action): boolean {
  return (kind === "teleport" || kind === "travel") && value !== "PreviousPoint";
}

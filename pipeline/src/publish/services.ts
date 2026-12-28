import type { Check, Graph, Quest } from "../../../contract/generated/snapshot.ts";
import type { Standings } from "../rules/standings.ts";
import type { PersonService } from "./document.ts";
import { type Asks, reachedAt } from "./gates.ts";
import type { Appearance } from "./cast.ts";
import type { OfferContext } from "./merchants.ts";
import { mostLiked } from "./most-liked.ts";
import type { SourceContext } from "./sources.ts";
import type { Step } from "./stories.ts";
import { listed } from "./text.ts";

/** `RepairUILayer.CalculateNPCRepairCost`: so much for each missing point of durability. */
const REPAIR_COST = 1;

const personal: Asks = ({ kind, who, towards }) =>
  kind === "relationship" && who?.role === "speaker" && towards?.role === "player";

/** What someone does for a player in a conversation besides trading, training and traveling, with its price. */
export function servicesOf(
  context: Pick<SourceContext, "loaded" | "world" | "stories">,
  steps: readonly Step[],
  appearances: readonly Appearance[],
): PersonService[] {
  const own = steps.filter(({ speakers }) =>
    speakers?.some(({ figure }) => appearances.some((one) => one.figure === figure)),
  );
  const offers = own.flatMap(
    (step): { kind: PersonService["kind"]; step: Step; isPaid: boolean }[] => {
      const { action, nodeId } = step;
      const { graph } = step.story;
      if (action.kind === "repair") return [{ kind: "repair", step, isPaid: true }];
      if (action.kind !== "changeHealth" || action.who?.role !== "player" || action.value !== "Percentage") return []; // prettier-ignore
      // The night can pass before or after the healing.
      const { ids } = before(graph, nodeId);
      const isBed = [...graph.nodes.filter(({ id }) => ids.has(id)).flatMap(({ actions }) => actions), ...following(graph, nodeId)].some(({ kind }) => kind === "passTime"); // prettier-ignore
      return [{ kind: isBed ? "bed" : "heal", step, isPaid: isPaid(graph, nodeId) }]; // prettier-ignore
    },
  );
  return [...Map.groupBy(offers, ({ kind }) => kind)].map(([kind, ways]): PersonService => {
    const paid = ways.find((way) => way.isPaid);
    const free = ways.find((way) => !way.isPaid);
    const { nodeId, story } = (paid ?? free)!.step;
    const { standings } = context.loaded.rules;
    const asked = standingFor(standings, story.graph, nodeId);
    const service: PersonService = {
      kind,
      price: paid === undefined ? 0 : kind === "repair" ? REPAIR_COST : priceIn(story.graph),
      free: paid === undefined || free === undefined ? null : questsBefore(context, free.step),
      ...asked,
    };
    if (service.free === null || asked.from === null) return service;
    // Before the quests that make it free, a player may have no way to the standing that the price asks for.
    const { from } = standings.steps.find(({ name }) => name === asked.from)!;
    const quests = service.free.quests.filter(({ isAnyEnd }) => isAnyEnd).map(({ name }) => name);
    const isNeverPaid = mostLiked(context, appearances, new Set(quests)) < from!;
    return isNeverPaid ? { ...service, price: 0, from: null, upTo: null } : service;
  });
}

/** The standings at which someone does it: from which on, when a new character doesn't have it, and up to which. */
function standingFor(
  standings: Standings,
  graph: Graph,
  nodeId: number,
): Pick<PersonService, "from" | "upTo"> {
  const isDoneAt = (step: number) =>
    reachedAt(graph, { asks: personal, standings, step }).has(nodeId);
  const { steps, neutral } = standings;
  const better = steps.map((_, step) => step).filter((step) => step >= neutral);
  const first = better.find(isDoneAt);
  if (first === undefined) return { from: null, upTo: null };
  // In one conversation, nobody has written an answer for the best standing.
  const end = better.find((step) => step > first && !isDoneAt(step));
  return {
    from: first === neutral ? null : (steps[first]?.name ?? null),
    upTo: end === undefined ? null : (steps[end - 1]?.name ?? null),
  };
}

/** The actions after a node to which a conversation gets without another word of the player. */
function following(graph: Graph, nodeId: number) {
  const seen = new Set([nodeId]);
  for (const id of seen)
    for (const { from, to } of graph.edges)
      if (from === id && graph.nodes.some((node) => node.id === to && node.replies.length === 0))
        seen.add(to);
  return graph.nodes.filter(({ id }) => seen.has(id)).flatMap(({ actions }) => actions);
}

/** The nodes before one, with the checks of the branches that lead to it. */
function before(graph: Graph, nodeId: number): { ids: Set<number>; checks: Check[] } {
  const ids = new Set([nodeId]);
  const checks: Check[] = [];
  for (const id of ids)
    for (const { from, to, port } of graph.edges) {
      if (to !== id) continue;
      ids.add(from);
      const node = graph.nodes.find((one) => one.id === from);
      const ways = [...(node?.branches ?? []), ...(node?.replies ?? [])];
      for (const way of ways) if (way.port === port && way.condition !== null) checks.push(way.condition); // prettier-ignore
    }
  return { ids, checks };
}

const isPaid = (graph: Graph, nodeId: number) =>
  before(graph, nodeId).checks.some((check) => [...moneyIn(check)].length > 0);

/**
 * The quests after which something is free, such as `once you complete "Light" or after some choices in "Dark"`. A
 * variable of a quest holds only for some of its ends.
 */
function questsBefore(
  { loaded, world }: Pick<OfferContext, "loaded" | "world">,
  { story, nodeId }: Step,
): PersonService["free"] {
  // prettier-ignore
  const asked = before(story.graph, nodeId).checks.flatMap((check) => [...questsIn(check)]);
  const quests = [...Map.groupBy(asked, ({ quest }) => quest)].flatMap(([id, checks]) => {
    const quest: Quest | null = loaded.rows.quest.get(id) ?? null;
    const name = world.questName(quest);
    if (name === null) return [];
    const isAny = checks.some(({ isEnd }) => isEnd);
    return [{ name, isAnyEnd: isAny }];
  });
  if (quests.length === 0) return null;
  const words = quests.map(({ name, isAnyEnd }, at) => {
    const isSaid = at > 0 && quests[at - 1]!.isAnyEnd;
    return isAnyEnd
      ? `${isSaid ? "" : "once you complete "}"${name}"`
      : `after some choices in "${name}"`;
  });
  return { text: listed(words, "or"), quests };
}
function* questsIn(check: Check): Iterable<{ quest: string; isEnd: boolean }> {
  if (check.negated) return;
  const { kind, questPart, value, checks } = check;
  if (questPart !== null && kind === "questState")
    yield { quest: questPart.quest.id, isEnd: value === "succeeded" };
  if (questPart !== null && kind === "questVariable")
    yield { quest: questPart.quest.id, isEnd: false };
  for (const part of checks) yield* questsIn(part);
}

/** What a player has to have in a conversation that sells one thing. */
export function priceIn({ nodes }: Graph): number | null {
  const asked = nodes.flatMap(({ replies, branches }) =>
    [...replies, ...branches].flatMap(({ condition }) => [...moneyIn(condition)]),
  );
  return new Set(asked).size === 1 ? asked[0]! : null;
}

function* moneyIn(check: Check | null): Iterable<number> {
  if (check === null) return;
  if (check.kind === "money" && check.amount !== null) yield check.amount;
  for (const part of check.checks) yield* moneyIn(part);
}

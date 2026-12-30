import type { Action, Check, Faction, Graph, Reply } from "../../../contract/generated/snapshot.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import { type Standings, tradeFactor } from "../rules/standings.ts";
import type {
  CastLink,
  ChangedStanding,
  FactionDocument,
  Link,
  PersonDocument,
  StandingEffect,
  StandingsDocument,
  WornStanding,
} from "./document.ts";
import { type Asks, asksPersonal, type AtStep, reachedAt } from "./gates.ts";
import { isHouseKey } from "./keys.ts";
import type { PublishedItems } from "./items.ts";
import type { PublishedCast } from "./people.ts";
import type { PublishedPlaces } from "./places.ts";
import { grouped } from "./numbers.ts";
import { priceIn } from "./services.ts";
import { CheckWording, keepsMoney, type Step, type Story } from "./stories.ts";
import { atPlace } from "./at-place.ts";
import { shownText, slug } from "./text.ts";

export interface PublishedFactions {
  readonly factions: readonly FactionDocument[];
  readonly standings: StandingsDocument;
}

/** The factions that the game shows to a player, and what a standing does with each of them. */
export function publishFactions(
  items: PublishedItems,
  places: PublishedPlaces,
  cast: PublishedCast,
): PublishedFactions {
  const publisher = new FactionPublisher(items, places, cast);
  const { snapshot } = items.context.loaded;
  return {
    factions: snapshot.factions
      .filter(({ shownToPlayer }) => shownToPlayer)
      .flatMap((faction) => publisher.document(faction) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
    standings: publisher.standings(),
  };
}

/** What happens at a step, before it is known at which one. */
type What = Omit<StandingEffect, "step" | "isPersonal">;
/** The steps at which something happens, by their place in `Standings.steps`. */
type At = readonly boolean[];

class FactionPublisher {
  readonly #wording: CheckWording;
  readonly #standings: Standings;

  constructor(
    private readonly items: PublishedItems,
    private readonly places: PublishedPlaces,
    private readonly cast: PublishedCast,
  ) {
    this.#wording = new CheckWording(items.context.loaded, 1);
    this.#standings = items.context.loaded.rules.standings;
  }

  /** Null for a faction whose members nobody meets. */
  document(faction: Faction): FactionDocument | null {
    const name = shownText(faction.name);
    if (name === null)
      throw new Error(`The faction ${faction.id} has no name, and players see it.`);
    const members = this.cast.people.filter(
      ({ groups, unconfirmed }) => unconfirmed === null && groups.includes(name),
    );
    if (members.length === 0) return null;
    const effects = this.#effects(faction);
    const address = homeOf(members);
    const place = this.places.documents.find((document) => document.address === address);
    const home = place === undefined ? null : { kind: "place" as const, name: place.name, address: place.address }; // prettier-ignore
    return {
      kind: "faction",
      address: slug(name),
      name,
      icon: faction.icon,
      about: [],
      home,
      gains: effects.filter(({ isGain }) => isGain).map(({ effect }) => effect),
      losses: effects.filter(({ isGain }) => !isGain).map(({ effect }) => effect),
      ...this.#changes(faction),
      worn: this.#worn(faction.id),
      members: members.map(linkOf),
      traders: members.filter(({ sells }) => sells.length > 0).map(linkOf),
    };
  }

  standings(): StandingsDocument {
    const { balance } = this.items.context.loaded.snapshot;
    const { steps, neutral } = this.#standings;
    return {
      steps: steps.map(({ name, from }, at) => {
        // Each step starts at the number that is nearest to Neutral.
        const edge = at < neutral ? (steps[at + 1]?.from ?? 0) - 1 : at === neutral ? 0 : from!;
        const end = at < neutral ? from : (steps[at + 1]?.from ?? BEST + 1) - 1;
        const pricesAt = (standing: number) => share(1 / tradeFactor(balance, standing));
        return { name, from, edge, prices: pricesAt(edge), pricesAtEnd: end && pricesAt(end) };
      }),
      worn: this.#worn(this.#everyone()),
    };
  }

  /** The hidden faction to which people belong whatever else they belong to. */
  #everyone(): string | null {
    const { appearances } = this.items.context.cast;
    const people = appearances.filter(({ facts }) => facts.humanoid);
    const counts = new Map<string, number>();
    for (const { facts } of people)
      for (const { id } of facts.factions) counts.set(id, (counts.get(id) ?? 0) + 1);
    const [most] = [...counts].sort((a, b) => b[1] - a[1]);
    return most !== undefined && most[1] > people.length / 2 ? most[0] : null;
  }

  /** What clothes do as long as they are worn. Those that change most stand first. */
  #worn(factionId: string | null): WornStanding[] {
    const { snapshot } = this.items.context.loaded;
    return snapshot.itemTags
      .flatMap(({ id, name: written, reputation }): WornStanding[] => {
        const amount = reputation
          .filter(({ factions }) => factions.some((faction) => faction.id === factionId))
          .reduce((sum, one) => sum + one.amount, 0);
        if (amount === 0) return [];
        const pages = new Map<string, Link>();
        for (const item of snapshot.items) {
          if (!item.tags.some((tag) => tag.id === id)) continue;
          const page = this.items.pageOf.get(item.id);
          if (page === undefined || page.version.unconfirmed !== null) continue;
          const { address, name } = page.document;
          pages.set(address, { name, address });
        }
        if (pages.size === 0) return [];
        const name = shownText(written);
        if (name === null) throw new Error(`The clothes ${id} change what people think and have no name.`); // prettier-ignore
        const items = [...pages.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
        return [{ name, items, amount }];
      })
      .sort(
        (a, b) => Math.abs(b.amount) - Math.abs(a.amount) || a.name.localeCompare(b.name, "en"),
      );
  }

  /** What a player gets or loses at a step, from every conversation that asks for the standing. */
  #effects(faction: Faction): { readonly isGain: boolean; readonly effect: StandingEffect }[] {
    const { stories, cast } = this.items.context;
    const { steps, neutral } = this.#standings;
    const found = new Map<string, { isGain: boolean; at: number; effect: StandingEffect }>();
    /** Of two texts for one key the shorter one stays. */
    const add = (at: At, isPersonal: boolean, what: What | null, key = what?.text): void => {
      const first = at.indexOf(true);
      // A new character gets what is there at Neutral, so only its end is worth a word.
      const isGain = !at[neutral] && first > neutral && at.lastIndexOf(true) === at.length - 1;
      const isLoss = at[neutral] === true && first > 0;
      if (what === null || key === undefined || (!isGain && !isLoss)) return;
      const known = found.get(key);
      if (known !== undefined && known.effect.text.length <= what.text.length) return;
      const step = steps[isGain ? first : first - 1]!.name;
      found.set(key, { isGain, at: first, effect: { ...what, step, isPersonal } });
    };
    for (const story of stories) {
      const { graph, speakers, quest } = story;
      if (speakers === null) continue;
      const isMember = speakers.some(({ figure }) =>
        cast.appearances.some(
          (one) => one.figure === figure && one.facts.factions.some(({ id }) => id === faction.id),
        ),
      );
      const own: Asks = ({ kind, subjects }) =>
        kind === "factionStanding" && subjects.some(({ id }) => id === faction.id);
      for (const [asks, isPersonal] of [
        [own, false],
        [asksPersonal, true],
      ] as const) {
        // prettier-ignore
        if (isPersonal && !isMember) continue;
        const ways = steps.map((_, step): AtStep => ({ asks, standings: this.#standings, step }));
        const reached = ways.map((way) => reachedAt(graph, way));
        const at = (nodeId: number): At => reached.map((nodes) => nodes.has(nodeId));
        for (const step of story.steps)
          if (step.marks.length === 0) add(at(step.nodeId), isPersonal, this.#gift(step));
        if (isPersonal) continue;
        for (const node of graph.nodes) {
          for (const reply of node.replies) {
            const { check } = reply;
            if (check === null || !own(check)) continue;
            const passed = ways.map(
              (way) => reached[way.step]!.has(node.id) && passes(graph, node.id, reply, way),
            );
            // One answer that holds from a step on says more than one for each step.
            add(passed, false, this.#answer(story, reply, quest !== null));
          }
          const question = askedBefore(graph, node.id);
          // Who sells or gives nothing any more says so too, and that has a line of its own.
          if (node.role === "speech" && question !== null && !at(node.id)[neutral])
            add(at(node.id), false, this.#told(story, question), `answer: ${node.lines.join()}`);
        }
      }
    }
    return [...found.values()].sort((a, b) => a.at - b.at);
  }

  /** What someone does for a player. Null for a step that brings a player nothing. */
  #gift({ action, story, speakers }: Step): What | null {
    // Whole crowds have the same rumors.
    if (action.kind === "tellRumour")
      return {
        page: null,
        item: null,
        quests: [],
        brief: null,
        text: "Its people tell you rumors.",
        only: "Its people only tell you rumors",
        without: "Its people no longer tell you rumors.",
      };
    const page = this.#pageOf(speakers);
    if (page === null) return null;
    const { name } = page;
    const none = { page, item: null, quests: [] };
    switch (action.kind) {
      case "openShop":
        return {
          ...none,
          brief: "a shop",
          text: `${name} sells to you.`,
          only: `${name} only sells to you`,
          without: `${name} no longer sells to you.`,
        };
      case "repair":
        return {
          ...none,
          brief: "repairs",
          text: `${name} repairs your things.`,
          only: `${name} only repairs your things`,
          without: `${name} no longer repairs your things.`,
        };
      case "passTime": {
        const { services = [] } = this.cast.people.find(({ address }) => address === page.address) ?? {}; // prettier-ignore
        const { price, free } = services.find(({ kind }) => kind === "bed") ?? {};
        // It comes with a quest and with no standing.
        if (price === 0 && free) return null;
        const cost = price ? ` for ${grouped(price)} ${this.#wording.currency()}` : "";
        const isFree = free ? ", and for free after some quests" : "";
        return {
          ...none,
          brief: "a bed for the night",
          text: `${name} rents you a bed for the night${cost}${isFree}.`,
          only: `${name} only rents you a bed`,
          without: `${name} no longer rents you a bed.`,
        };
      }
      case "giveItem": {
        const [subject] = action.subjects;
        const known = this.items.pageOf.get(subject?.id ?? "");
        if (known === undefined || action.who?.role !== "player") return null;
        const { document, version } = known;
        const price = priceIn(story.graph);
        const [door] = document.uses.opens;
        const brief = isHouseKey(version.name) && door !== undefined ? "a house" : `the ${version.name}`; // prettier-ignore
        const what = brief === "a house" && door !== undefined ? `${brief} ${atPlace(door.place.name)}` : brief; // prettier-ignore
        const money = price === null ? "" : `${grouped(price)} ${this.#wording.currency()}`;
        const isKept = price !== null && keepsMoney(this.items.context.loaded, story.graph);
        const verb = price === null || isKept ? "gives" : "sells";
        const cost = money === "" ? "." : isKept ? `. You need ${money} with you, but you keep them.` : ` for ${money}.`; // prettier-ignore
        return {
          ...none,
          item: { name: version.name, address: document.address },
          brief,
          text: `${name} ${verb} you ${what}${cost}`,
          only: `${name} only ${verb} you ${what}`,
          without: `${name} keeps the ${version.name}.`,
        };
      }
      default:
        return null;
    }
  }

  #answer({ speakers, quest }: Story, reply: Reply, isQuest: boolean): What | null {
    const page = this.#pageOf(speakers);
    const named = isQuest ? this.items.context.world.questName(quest) : null;
    if (page === null || lineOf(reply.text) === null || named === null) return null;
    // What to say would give the quest away, and the game marks the reply when the time comes.
    const words = `${page.name} gives you another option in the quest "${named}".`;
    const only = `${page.name} only gives you another option in the quest "${named}"`;
    return { page, item: null, quests: [named], brief: null, text: words, without: words, only };
  }

  #told({ speakers }: Story, question: string): What | null {
    const page = this.#pageOf(speakers);
    if (page === null) return null;
    return {
      page,
      item: null,
      quests: [],
      brief: null,
      text: `${page.name} answers your question "${question}"`,
      only: `${page.name} only answers your question "${question}"`,
      without: `${page.name} doesn't answer your question "${question}"`,
    };
  }

  #pageOf(speakers: Step["speakers"]): CastLink | null {
    const names = [...new Set((speakers ?? []).flatMap(({ name, marks }) => (marks.length === 0 ? (name ?? []) : [])))]; // prettier-ignore
    const [name] = names;
    // What a whole crowd says belongs to nobody.
    return names.length === 1 && name !== undefined ? this.items.context.cast.linkOf(name) : null;
  }

  #changes(faction: Faction): Pick<FactionDocument, "raises" | "lowers"> {
    const { stories, world, loaded } = this.items.context;
    const isIt = ({ kind, subjects }: Action) =>
      kind === "changeFactionStanding" && subjects.some(({ id }) => id === faction.id);
    const changes = new Map<string, { change: ChangedStanding; amounts: Set<number> }>();
    const plain = { quest: null, page: null, reply: null, object: null, place: null, note: null };
    const add = (amount: number, change: Omit<ChangedStanding, "amounts">): void => {
      const key = JSON.stringify([
        amount > 0,
        change.quest,
        change.reply,
        change.page?.address,
        change.object,
      ]);
      const known = changes.get(key) ?? { change: { ...change, amounts: [] }, amounts: new Set() };
      known.amounts.add(amount);
      changes.set(key, known);
    };
    for (const story of stories) {
      const quest = world.questName(story.quest);
      if (story.quest !== null) {
        // What to say would give the quest away. Its own page tells which end it takes.
        const shown = story.steps.filter(
          ({ action, marks }) => isIt(action) && (story.speakers === null || marks.length === 0),
        );
        const byNode = Map.groupBy(shown, ({ nodeId }) => nodeId);
        const amounts = new Map([...byNode].map(([id, own]) => [id, own.reduce((sum, { action }) => sum + (action.amount ?? 0), 0)])); // prettier-ignore
        // The journal doesn't show every quest.
        if (quest !== null)
          for (const total of totalsOf(story.graph, amounts))
            if (total !== 0) add(total, { ...plain, quest });
        continue;
      }
      for (const { action, nodeId, speakers, marks } of story.steps) {
        // Some amounts come out of a variable, which only the running game knows.
        if (!isIt(action) || action.amount === null || action.amount === 0) continue;
        const reply = replyBefore(story.graph, nodeId);
        const page = this.#pageOf(speakers);
        if (marks.length > 0 || reply === null) continue;
        if (page !== null) add(action.amount, { ...plain, page, reply });
        const [thing, ...others] = speakers ?? [];
        if (page !== null || thing === undefined || thing.isPerson || thing.name === null) continue;
        const hours = others.length === 0 ? hoursBetween(story.graph) : null;
        // Without a pause, we don't know whether it works a second time.
        if (hours === null) continue;
        const note = `You can do it again after ${hours} hours.`;
        const place = world.link(thing.position);
        add(action.amount, { ...plain, reply, object: thing.name, place, note });
      }
    }
    for (const quest of loaded.snapshot.quests) {
      const name = world.questName(quest);
      if (quest.disabled || name === null) continue;
      const enabled = new Set(
        stories.flatMap(({ steps }) =>
          steps.flatMap(({ action: { kind, questPart, value } }) =>
            kind === "enableRewards" && value === "True" && questPart?.quest.id === quest.id
              ? (questPart.rewardSet ?? [])
              : [],
          ),
        ),
      );
      for (const set of quest.rewardSets) {
        if (!set.enabledAtStart && !enabled.has(set.number)) continue;
        for (const paid of paidBy(quest, set))
          if (paid.kind === "faction" && paid.faction.id === faction.id && paid.amount !== 0)
            add(paid.amount, { ...plain, quest: name });
      }
    }
    const all = [...changes.values()]
      .map(({ change, amounts }) => ({
        ...change,
        amounts: [...amounts].sort((a, b) => Math.abs(b) - Math.abs(a)),
      }))
      .sort(
        (a, b) =>
          Number(a.page !== null) - Number(b.page !== null) ||
          Math.abs(b.amounts[0]!) - Math.abs(a.amounts[0]!) ||
          (a.quest ?? "").localeCompare(b.quest ?? "", "en"),
      );
    return {
      raises: all.filter(({ amounts }) => amounts[0]! > 0),
      lowers: all.filter(({ amounts }) => amounts[0]! < 0),
    };
  }
}

/** `RelationshipUtility.RelationshipMax`: the best standing that the game lets anyone have. */
const BEST = 399;

/** The hours that a conversation waits before it offers a reply again. Null when it doesn't. */
function hoursBetween({ nodes }: Graph): number | null {
  const waits = function* (check: Check | null): Iterable<string> {
    if (check === null) return;
    if (check.kind === "graphVariable" && check.comparison === "GreaterThan")
      yield check.value ?? "";
    for (const part of check.checks) yield* waits(part);
  };
  const [first] = nodes.flatMap(({ replies }) =>
    replies.flatMap(({ condition }) =>
      [...waits(condition)].flatMap((value) => /^(\d+):00:00$/.exec(value)?.[1] ?? []),
    ),
  );
  return first === undefined ? null : Number(first);
}

const linkOf = ({ name, address }: PersonDocument): CastLink => ({ kind: "person", name, address });

/** By how many percent something differs from the price at Neutral. */
const share = (factor: number) => Math.round((factor - 1) * 100);

/** The place where most of them live. Null when they live in many. */
function homeOf(members: readonly PersonDocument[]): string | null {
  const counts = new Map<string, number>();
  for (const { places } of members)
    for (const address of new Set(places.map(({ place }) => place.address)))
      counts.set(address, (counts.get(address) ?? 0) + 1);
  const [most] = [...counts].sort((a, b) => b[1] - a[1]);
  return most !== undefined && most[1] > members.length / 2 ? most[0] : null;
}

/** Whether a reply leads on at one of the steps. */
function passes(graph: Graph, nodeId: number, reply: Reply, at: AtStep): boolean {
  const alone: Graph = {
    ...graph,
    nodes: [
      ...graph.nodes
        .filter(({ id }) => id === nodeId)
        .map((node) => ({ ...node, entry: true, condition: null, replies: [reply] })),
      ...graph.nodes
        .filter(({ id }) => id !== nodeId)
        .map((node) => ({ ...node, entry: false, condition: null })),
    ],
    edges: graph.edges.filter(({ from, port }) => from === nodeId && port === reply.port),
  };
  return reachedAt(alone, at).size > 1;
}

/** The game's own words with the quotes of a keyboard. Null when the game fills something in while it runs. */
function lineOf(text: string): string | null {
  const line = shownText(text)
    ?.replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, "'")
    .replace(/\u2026/g, "...")
    .replace(/[\u2013\u2014]/g, "-")
    // What the player does stands between stars.
    .replace(/ ?\*[^*]*\*/g, "");
  return line === undefined || /[{<]|\[[a-z]/.test(line) ? null : line;
}

/** The reply that a step follows, without another one between them. */
/**
 * What the changes on each way through a graph add up to. An ending can take something at once and more after a
 * check, so its single steps say too little.
 */
function totalsOf({ nodes, edges }: Graph, amounts: ReadonlyMap<number, number>): Set<number> {
  const after = Map.groupBy(edges, ({ from }) => from);
  const before = Map.groupBy(edges, ({ to }) => to);
  const branches = new Map(nodes.map((node) => [node.id, node.branches]));
  const isLater = (id: number, seen = new Set([id])): boolean =>
    (before.get(id) ?? []).some(({ from }) => {
      if (seen.has(from)) return false;
      seen.add(from);
      return amounts.has(from) || isLater(from, seen);
    });
  const from = (id: number, way: ReadonlySet<number>): Set<number> => {
    if (way.has(id)) return new Set([0]);
    const next = new Set([...way, id]);
    // What hangs on one port happens together, and of several ports only one is taken.
    const ports = [...Map.groupBy(after.get(id) ?? [], ({ port }) => port).values()].map((same) =>
      same.reduce((sums, { to }) => plus(sums, from(to, next)), new Set([0])),
    );
    // A check can also lead nowhere.
    const isOpen = ports.length === 0 || (branches.get(id) ?? []).some(({ port }) => !(after.get(id) ?? []).some((edge) => edge.port === port)); // prettier-ignore
    const rest = new Set([...(isOpen ? [0] : []), ...ports.flatMap((sums) => [...sums])]);
    return plus(new Set([amounts.get(id) ?? 0]), rest);
  };
  const starts = nodes.filter(({ id }) => amounts.has(id) && !isLater(id));
  return new Set(starts.flatMap(({ id }) => [...from(id, new Set())]));
}
const plus = (some: ReadonlySet<number>, others: ReadonlySet<number>): Set<number> =>
  new Set([...some].flatMap((one) => [...others].map((other) => one + other)));

function replyBefore({ nodes, edges }: Graph, nodeId: number): string | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const seen = new Set<number>([nodeId]);
  const open = [nodeId];
  for (let id = open.shift(); id !== undefined; id = open.shift()) {
    for (const { from, port } of edges.filter(({ to }) => to === id)) {
      const node = byId.get(from);
      const reply = node?.replies.find((one) => one.port === port || one.failurePort === port);
      if (reply !== undefined) return lineOf(reply.text);
      if (node === undefined || seen.has(from) || node.replies.length > 0) continue;
      seen.add(from);
      open.push(from);
    }
  }
  return null;
}

/** The question that a line answers. */
function askedBefore(graph: Graph, nodeId: number): string | null {
  const reply = replyBefore(graph, nodeId);
  return reply?.endsWith("?") === true ? reply : null;
}

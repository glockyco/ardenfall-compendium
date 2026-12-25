import type { Action, Check, Faction, Graph, Reply } from "../../../contract/generated/snapshot.ts";
import { type Standings, tradeFactor } from "../rules/standings.ts";
import type {
  CastLink,
  ChangedStanding,
  FactionDocument,
  PersonDocument,
  StandingEffect,
  StandingsDocument,
  WornStanding,
} from "./document.ts";
import { type Asks, type AtStep, reachedAt } from "./gates.ts";
import type { PublishedItems } from "./items.ts";
import type { PublishedCast } from "./people.ts";
import type { PublishedPlaces } from "./places.ts";
import { grouped } from "./numbers.ts";
import { CheckWording, keepsMoney, type Step, type Story } from "./stories.ts";
import { atPlace, shownText, slug } from "./text.ts";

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
    const asked = new Set(effects.flatMap(({ effect: { page } }) => page?.address ?? []));
    const others = this.cast.people.filter(
      (person) =>
        person.unconfirmed === null &&
        person.sells.length > 0 &&
        !members.includes(person) &&
        // Whoever only passes by has no price that a player would remember.
        person.places.every(({ most }) => most === 1) &&
        (asked.has(person.address) ||
          person.places.some(
            ({ place }) => place.address === home?.address && place.name === home.name,
          )),
    );
    return {
      kind: "faction",
      address: slug(name),
      name,
      icon: faction.icon,
      home,
      gains: effects.filter(({ isGain }) => isGain).map(({ effect }) => effect),
      losses: effects.filter(({ isGain }) => !isGain).map(({ effect }) => effect),
      ...this.#changes(faction),
      worn: this.#worn(faction.id),
      members: members.map(linkOf),
      traders: members.filter(({ sells }) => sells.length > 0).map(linkOf),
      otherTraders: others.map(linkOf),
    };
  }

  standings(): StandingsDocument {
    const { balance } = this.items.context.loaded.snapshot;
    const { steps, neutral } = this.#standings;
    return {
      steps: steps.map(({ name, from }, at) => {
        // Each step starts at the number that is nearest to Neutral.
        const edge = at < neutral ? (steps[at + 1]?.from ?? 0) - 1 : at === neutral ? 0 : from!;
        return { name, from, edge, prices: share(1 / tradeFactor(balance, edge)) };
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

  /** What clothes do as long as they are worn. */
  #worn(factionId: string | null): WornStanding[] {
    const { snapshot } = this.items.context.loaded;
    const found = new Map<string, WornStanding>();
    for (const { id, reputation } of snapshot.itemTags) {
      const amount = reputation
        .filter(({ factions }) => factions.some((faction) => faction.id === factionId))
        .reduce((sum, one) => sum + one.amount, 0);
      if (amount === 0) continue;
      for (const item of snapshot.items) {
        if (!item.tags.some((tag) => tag.id === id)) continue;
        const page = this.items.pageOf.get(item.id);
        if (page === undefined || page.version.unconfirmed !== null) continue;
        const { name } = page.version;
        found.set(name, { item: { name, address: page.document.address }, amount });
      }
    }
    return [...found.values()].sort(
      (a, b) => b.amount - a.amount || a.item.name.localeCompare(b.item.name, "en"),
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
      const personal: Asks = ({ kind, who, towards }) =>
        kind === "relationship" && who?.role === "speaker" && towards?.role === "player";
      for (const [asks, isPersonal] of [
        [own, false],
        [personal, true],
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
        quest: null,
        text: "Its people tell you rumors.",
        without: "Its people tell you no rumors.",
      };
    const page = this.#pageOf(speakers);
    if (page === null) return null;
    const { name } = page;
    const none = { page, item: null, quest: null };
    switch (action.kind) {
      case "openShop":
        return { ...none, text: `${name} sells to you.`, without: `${name} doesn't sell to you.` };
      case "repair":
        return {
          ...none,
          text: `${name} repairs your things.`,
          without: `${name} doesn't repair your things.`,
        };
      case "passTime":
        return {
          ...none,
          text: `${name} lets you sleep over for money.`,
          without: `${name} doesn't let you sleep over.`,
        };
      case "giveItem": {
        const [subject] = action.subjects;
        const known = this.items.pageOf.get(subject?.id ?? "");
        if (known === undefined || action.who?.role !== "player") return null;
        const { document, version } = known;
        const price = priceIn(story.graph);
        const [door] = document.uses.opens;
        const what = / House Key$/.test(version.name) && door !== undefined ? `a house ${atPlace(door.place.name)}` : `the ${version.name}`; // prettier-ignore
        const money = price === null ? "" : `${grouped(price)} ${this.#wording.currency()}`;
        const isKept = price !== null && keepsMoney(this.items.context.loaded, story.graph);
        const verb = price === null || isKept ? "gives" : "sells";
        const cost = money === "" ? "" : isKept ? ` if you have ${money}, and you keep them` : ` for ${money}`; // prettier-ignore
        return {
          ...none,
          item: { name: version.name, address: document.address },
          text: `${name} ${verb} you ${what}${cost}.`,
          without: `${name} keeps the ${version.name}.`,
        };
      }
      default:
        return null;
    }
  }

  #answer({ speakers, quest }: Story, reply: Reply, isQuest: boolean): What | null {
    const page = this.#pageOf(speakers);
    const text = lineOf(reply.text);
    const named = isQuest ? this.items.context.world.questName(quest) : null;
    if (page === null || text === null || named === null) return null;
    const words = `${page.name} believes you when you say: "${text}"`;
    return { page, item: null, quest: named, text: words, without: words };
  }

  #told({ speakers }: Story, question: string): What | null {
    const page = this.#pageOf(speakers);
    if (page === null) return null;
    return {
      page,
      item: null,
      quest: null,
      text: `${page.name} answers your question "${question}"`,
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
      for (const { action, nodeId, speakers, marks } of story.steps) {
        // Some amounts come out of a variable, which only the running game knows.
        if (!isIt(action) || action.amount === null || action.amount === 0) continue;
        if (story.speakers === null) {
          // The journal doesn't show every quest.
          if (quest !== null) add(action.amount, { ...plain, quest });
          continue;
        }
        if (story.quest !== null) {
          // What to say would give the quest away. Its own page tells which end it takes.
          if (marks.length === 0 && quest !== null) add(action.amount, { ...plain, quest });
          continue;
        }
        const reply = replyBefore(story.graph, nodeId);
        const page = this.#pageOf(speakers);
        if (marks.length > 0 || reply === null) continue;
        if (page !== null) add(action.amount, { ...plain, page, reply });
        const [thing, ...others] = speakers ?? [];
        if (page !== null || thing === undefined || thing.isPerson || thing.name === null) continue;
        const hours = others.length === 0 ? hoursBetween(story.graph) : null;
        // Without a pause, we don't know whether it works a second time.
        if (hours === null) continue;
        const best = -share(1 / tradeFactor(loaded.snapshot.balance, BEST));
        const note = `You can do it again after ${hours} hours. The better your reputation, the less the merchants ask, up to ${best}% less.`;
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
      for (const { number, enabledAtStart, rewards } of quest.rewardSets) {
        if (!enabledAtStart && !enabled.has(number)) continue;
        for (const { faction: whom, amount } of rewards)
          if (whom?.id === faction.id && amount !== null && amount !== 0)
            add(amount, { ...plain, quest: name });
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

/** What a player has to have in a conversation that sells one thing. */
function priceIn({ nodes }: Graph): number | null {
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

import { isDeepStrictEqual } from "node:util";
import { since, sinceMoment } from "./since.ts";
import type { Wording } from "./wording.ts";
import type {
  Door,
  Check,
  Container,
  Graph,
  Lock,
  Quest,
  TimeRange,
} from "../../../contract/generated/snapshot.ts";
import type { WayThere } from "../reach/plays.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type {
  AppearCondition,
  Condition,
  Link,
  LockCondition,
  Moment,
  MomentCondition,
  NeedCondition,
} from "./document.ts";
import { atPlace } from "./at-place.ts";
import { reachedAfter } from "./gates.ts";
import { bodyOf } from "./nameless.ts";
import type { Moments, Way } from "./moments.ts";
import type { World } from "./world.ts";
import { needsOf, type Step, type Story, stepsOf } from "./stories.ts";
import {
  capitalized,
  headOf,
  listed,
  shownText,
  uncapitalized,
  unique,
  withArticle,
} from "./text.ts";
import { theOwn } from "./roles.ts";
import { type Ask, eitherOf, needCondition, textOf } from "./asks.ts";
import { UNNAMED } from "./unnamed.ts";

export const THEFT: Condition = {
  kind: "theft",
  text: "Owned by someone, so taking it is stealing.",
  short: "Theft",
  ...UNNAMED,
};

/** What it means to open and empty something with an owner. Each try at the lock counts, if someone sees it. */
export function theftOf(lock: Lock | null): Condition {
  if (lock === null || lock.state === "Unlocked" || !lock.canBePicked) return THEFT;
  return {
    ...THEFT,
    text: `${THEFT.text} Picking the lock is a crime too, if someone sees it.`,
  };
}

/** For something that a player neither walks, jumps nor swims to. */
export const wayCondition = (
  { text, items }: WayThere,
  link: (itemId: string) => Link | null,
): Condition => ({
  kind: "way",
  text,
  short: text.replace(/\..*$/, ""),
  // Creatures and people are read before the items have their addresses, so this looks them up only when asked.
  get items() {
    return items.flatMap((id) => link(id) ?? []);
  },
  factions: [],
  quests: [],
  people: [],
});

/** The same for what the way itself asks for, by the name of the item. */
export const wayForItself = (itemName: string): Condition => ({
  kind: "itself",
  text: `You need one of these ${headOf(itemName).toLowerCase()}s to get there.`,
  short: "Needs one to get there",
  ...UNNAMED,
});

type Named = Pick<Condition, "short" | "quests" | "people">;

/** Words a condition from its moment and its quest. */
export function momentCondition(
  kind: MomentCondition["kind"],
  moment: Moment | null,
  during: string | null,
  { short, quests, people }: Named,
): MomentCondition {
  const phrase = phraseOf({ moment, during });
  const isOffer = moment === null || moment.relation === "once";
  const text = isOffer ? `${/^During /.test(phrase) ? "Only" : "Available"} ${uncapitalized(phrase)}.` : `${phrase}.`; // prettier-ignore
  return { ...UNNAMED, kind, text, short, quests, people, moment, during };
}

/** The sentence of a moment without its full stop, for one that goes on around it. */
export function phraseOf({ moment, during }: Pick<MomentCondition, "moment" | "during">): string {
  if (moment === null) return `During the quest "${during}"`;
  const { relation, clause } = moment;
  const when = sinceMoment(moment);
  if (when === null) return "Not there at the start of the game";
  switch (relation) {
    case "until":
      return `Appears ${when}`;
    case "after":
      return `Moves here ${when}`;
    case "once":
      return during === null ? capitalized(when) : `During the quest "${during}", ${when}`;
    case "sale":
      return `For sale ${clause}`;
  }
}

/** For something that the game brings in after the start. */
const LATER = momentCondition("later", { relation: "until", clause: null, secret: null }, null, {
  ...UNNAMED,
  short: "Not at the start",
});

/** The hour of a day, such as `6:00` or `midnight`. */
export function clock(hours: number): string {
  if (hours % 24 === 0) return "midnight";
  const minutes = Math.round((hours % 1) * 60);
  return `${Math.floor(hours)}:${String(minutes).padStart(2, "0")}`;
}

/** For something that comes and goes every day, or null when the check asks for more than the time. */
function atHours({ kind, during, negated }: Check): Condition | null {
  if (kind !== "time" || during === null) return null;
  const [from, to] = negated ? [during.to, during.from] : [during.from, during.to];
  return appearsAt({ from, to }, "Only there");
}

/** For something that a player gets only at some hours. The first word fits the sentences around it. */
export function appearsAt(during: TimeRange, start: "Only there" | "Only"): AppearCondition {
  const hours = hoursOf(during);
  return {
    ...UNNAMED,
    kind: "appears",
    text: `${start} from ${hours}.`,
    short: hours,
    hours,
    share: null,
  };
}

/** What brings something in: the time of the day, or the quests that the checks ask about. */
export function laterBy(moments: Moments, checks: readonly Check[], nameOf: QuestNames): Condition {
  const [only, ...others] = checks;
  const daily = only === undefined || others.length > 0 ? null : atHours(only);
  if (daily !== null) return daily;
  const known = checks
    .map((check) => until(moments.before(check), nameOf, moments.wording))
    .filter((words) => words !== null);
  const questsOf = ({ questPart, checks: parts }: Check): Quest[] => [
    ...moments.quest(questPart?.quest.id),
    ...parts.flatMap(questsOf),
  ];
  return notUntil(known.at(-1) ?? broughtBy(checks.flatMap(questsOf), nameOf));
}

/** For what a quest brings in without a step that a player would notice. */
export function broughtBy(quests: readonly Quest[], nameOf: QuestNames): Until | null {
  const names = [...new Set(quests.flatMap((quest) => nameOf(quest) ?? []))];
  if (names.length === 0) return null;
  const named = names.map((name) => `"${name}"`);
  const text = `the quest${names.length > 1 ? "s" : ""} ${listed(named, "and")} ${names.length > 1 ? "bring" : "brings"} it about`;
  return { text, secret: null, short: `Quest: ${names.join(", ")}`, quests: names, people: [] };
}

/** The name of a quest that a page may name, or null. */
export type QuestNames = (quest: Quest | null) => string | null;

export function notUntil(words: Until | null): Condition {
  if (words === null) return LATER;
  const { text: clause, secret } = words;
  return momentCondition("later", { relation: "until", clause, secret }, null, words);
}

/** What has to have happened, such as `you complete "Find the lamp" in the quest "The Long Night"`. */
interface Until {
  readonly text: string;
  /** What the text keeps to itself, as `Moment` explains it. */
  readonly secret: string | null;
  readonly short: string;
  /** The quests and the people that the text or its secret names. */
  readonly quests: readonly string[];
  readonly people: readonly string[];
}

/** The same when a player also has to talk to someone afterwards. */
export const sinceTalk = (before: Pick<Until, "text" | "secret">, who: string): string =>
  before.secret === null
    ? `${since(before.text, null)} and you've talked to ${who} again`
    : `${since(before.text, before.secret)} and another talk with ${who}`;

/**
 * Whether the ways name what the page of a quest keeps closed until a reader asks for it: something to choose in a
 * conversation, or a task that a player can leave out and that nothing else stands in for.
 */
const tellsChoice = (ways: readonly Way[], nameOf: QuestNames): boolean =>
  ways.some((way) =>
    way.some(
      (deed) =>
        nameOf(deed.quest) !== null &&
        ((deed.kind === "talk" && deed.reply !== null) ||
          (deed.kind === "step" && deed.isOptional && ways.length === 1)),
    ),
  );

/** Null when we can't tell, or when the pages don't name the quest. What gives a quest away stays in `secret`. */
export function until(ways: readonly Way[], nameOf: QuestNames, wording: Wording): Until | null {
  const words = wordsOf(ways, nameOf);
  if (words === null) return null;
  if (!tellsChoice(ways, nameOf))
    return {
      ...words,
      text: wording.of(
        words.text,
        words.quests,
        ways.flat().some(({ kind }) => kind === "step"),
      ),
    };
  const names = listed(words.quests.map((name) => `"${name}"`), "and"); // prettier-ignore
  const quests = `the quest${words.quests.length > 1 ? "s" : ""} ${names}`;
  // Of several ways each leads there, so the quest brings it whatever a player chooses among them.
  const text = ways.length === 1 ? `a choice in ${quests}` : `a step of ${quests}`;
  const [only, ...others] = words.quests;
  const secret = others.length > 0 || only === undefined ? words.text : inQuest(words.text, only);
  return { ...words, text, secret };
}

function wordsOf(ways: readonly Way[], nameOf: QuestNames): Until | null {
  const names: string[] = [];
  const clauses: string[] = [];
  // What is said in a quest tells more than that the same quest is over, and a mere conversation tells less.
  const told = ways.map((way) => {
    const talk = way.find((deed) => deed.kind === "talk");
    const rest = way.filter((deed) => deed !== talk);
    if (talk === undefined || !rest.some(({ quest }) => quest === talk.quest)) return way;
    return talk.reply === null ? rest : [talk];
  });
  const isMixed = (way: Way) => new Set(way.map(({ kind }) => kind)).size > 1;
  for (const way of told.filter(isMixed)) {
    const parts = way.map((deed) => wordsOf([[deed]], nameOf));
    if (parts.includes(null)) return null;
    clauses.push(listed(parts.flatMap((part) => part?.text ?? []), "and")); // prettier-ignore
    names.push(...way.flatMap(({ quest }) => nameOf(quest) ?? []));
  }
  const kills = told
    .filter((way) => !isMixed(way))
    .flatMap((way) => way.flatMap((deed) => (deed.kind === "kill" ? [deed] : [])));
  for (const kill of kills) clauses.push(`you kill ${killedOf(kill)}`);
  const plain = told.filter((way) => !isMixed(way) && way.every(({ kind }) => kind !== "kill"));
  for (const [quest, own] of Map.groupBy(plain, (way) => way.at(-1)?.quest ?? null)) {
    const name = nameOf(quest);
    if (name !== null) names.push(name);
    const [only] = own.length === 1 ? own[0]! : [];
    if (only !== undefined && name !== null && only.kind in STATES)
      clauses.push(`the quest "${name}" ${STATES[only.kind as keyof typeof STATES]}`);
    else {
      const deeds = verbsOf(own, name);
      if (deeds === null) return null;
      clauses.push(`you ${deeds}`);
    }
  }
  if (clauses.length === 0) return null;
  const [kill] = kills;
  const short =
    names.length > 0
      ? `Quest: ${[...new Set(names)].join(", ")}`
      : kill === undefined
        ? "After a conversation"
        : `After you kill ${killedOf(kill)}`;
  const text = listed(clauses, "or");
  const talks = told.flat().flatMap((deed) => (deed.kind === "talk" ? (deed.who ?? []) : []));
  return {
    text,
    secret: null,
    short,
    // A clause that several ways share can leave a name out.
    quests: [...new Set(names)].filter((name) => text.includes(`"${name}"`)),
    people: [...new Set(talks)].filter((name) => text.includes(name)),
  };
}

/** So many places fit into the sentence. */
const FEW_PLACES = 2;
/** Such as `5 Marsh Rats in Westford` or `5 of the Bandits and Dogs`. */
function killedOf({ who, count, total, places }: Extract<Way[number], { kind: "kill" }>): string {
  const names = listed(
    who.map((name) => `${name}s`),
    "and",
  );
  const some =
    who.length === 1
      ? count === 1
        ? withArticle(who[0]!)
        : `${count} ${names}`
      : count === total
        ? `the ${count} ${names}`
        : `${count} of the ${names}`;
  const where = places.length > FEW_PLACES ? [] : places.map(atPlace);
  return where.length === 0 ? some : `${some} ${listed(where, "and")}`;
}

const STATES = { start: "has started", end: "is over", failure: "has failed" } as const;
const VERBS = { start: "start it", end: "complete it", failure: "fail it" } as const;

/** What a player can do in one quest, such as `complete "Find the lamp" or talk to Ann in the quest "Light"`. */
function verbsOf(ways: readonly Way[], quest: string | null): string | null {
  const tasks = ways.filter((way) => way.every(({ kind }) => kind === "step"));
  const titles = tasks.map(
    (way) =>
    listed(way.flatMap((deed) => (deed.kind === "step" ? `"${deed.title}"` : [])), "and"), // prettier-ignore
  );
  const talks = ways.flat().filter((deed) => deed.kind === "talk");
  // The same reply can go to several people.
  const said = [...Map.groupBy(talks, ({ reply }) => reply)].map(([reply, same]) =>
    talkOf(reply, [...new Set(same.map(({ who }) => who))]),
  );
  if (said.includes(null) || (quest === null && talks.length < ways.length)) return null;
  const within = [...(titles.length > 0 ? [`complete ${listed(titles, "or")}`] : []), ...said];
  const states = ways.flat().flatMap(({ kind }) => (kind in VERBS ? VERBS[kind as keyof typeof VERBS] : [])); // prettier-ignore
  if (within.length === 0)
    return `${listed(states, "or").replaceAll(" it", "")} the quest "${quest}"`;
  const during = quest === null ? "" : ` in the quest "${quest}"`;
  return listed([`${listed(within.flatMap((one) => one ?? []), "or")}${during}`, ...states], "or"); // prettier-ignore
}

function talkOf(reply: string | null, people: readonly (string | null)[]): string | null {
  const names = people.filter((who) => who !== null);
  const who = listed(names, "or");
  // What a player does stands in brackets before what they say.
  const deed = /^\[([^\]]+)\]/.exec(reply ?? "")?.[1];
  if (deed !== undefined)
    return `choose "${deed}"${names.length === 0 ? "" : ` when talking to ${who}`}`;
  if (names.length < people.length) return null;
  return reply === null ? `talk to ${who}` : `tell ${who} "${reply.replaceAll('"', "'")}"`;
}

export function duringQuest(name: string): MomentCondition {
  return momentCondition("quest", null, name, {
    short: `Quest: ${name}`,
    quests: [name],
    people: [],
  });
}

/** Of someone who trades only as long as a quest hasn't succeeded. */
function sellsUntil(name: string): NeedCondition {
  return {
    ...UNNAMED,
    kind: "needs",
    text: `Sells to you only until you complete "${name}".`,
    short: `Until the end of ${name}`,
    quests: [name],
    ask: null,
    until: name,
  };
}

/** The quests after which no answer in a conversation opens the shop anymore. */
function endsOf({ snapshot }: LoadedSnapshot, world: World, { graph }: Story): string[] {
  const shops = graph.nodes.filter(({ actions, replies }) =>
    [...actions, ...replies.flatMap((reply) => reply.actions)].some(
      ({ kind }) => kind === "openShop",
    ),
  );
  const opens = (questId: string | null) => {
    const reached = reachedAfter(graph, questId);
    return shops.some(({ id }) => reached.has(id));
  };
  // Nothing ends that this walk never comes to at all.
  if (!opens(null)) return [];
  const names = snapshot.quests.flatMap((quest) => {
    const name = quest.disabled ? null : world.questName(quest);
    return name === null || opens(quest.id) ? [] : [name];
  });
  return [...new Set(names)];
}

/** What has to happen before someone offers something in a conversation. Null when nobody ever does. */
export function offerConditions(
  loaded: LoadedSnapshot,
  link: (itemId: string) => Link | null,
  world: World,
  step: Pick<Step, "story" | "nodeId" | "action">,
): {
  readonly needs: readonly Ask[];
  readonly asks: Condition[];
  readonly when: Condition[];
} | null {
  const needs = needsOf(loaded, step);
  if (needs === null) return null;
  const { graph, quest } = step.story;
  const isShop = step.action.kind === "openShop";
  const ends = isShop ? endsOf(loaded, world, step.story) : [];
  const nameOf: QuestNames = (other) => world.questName(other);
  const name = nameOf(quest);
  const ways = world.moments.beforeTalk(graph, step.nodeId, step.action);
  // The start of the quest itself says no more than its name.
  const isStart = ways.every((way) =>
    way.every((deed) => deed.kind === "start" && deed.quest === quest),
  );
  const words = isStart ? null : until(ways, nameOf, world.moments.wording);
  const isPassing = quest !== null && name !== null && endsInside(graph, step.nodeId, quest);
  const when: Condition[] =
    words !== null
      ? [
          momentCondition(
            name === null ? "later" : "quest",
            {
              relation: "once",
              clause: isPassing ? inQuest(words.text, name) : words.text,
              secret: words.secret,
            },
            isPassing ? name : null,
            {
              short: words.short,
              quests: isPassing ? [...new Set([name, ...words.quests])] : words.quests,
              people: words.people,
            },
          ),
        ]
      : name === null
        ? []
        : [duringQuest(name)];
  return {
    needs,
    asks: [
      ...needs.map((ask) => needCondition(ask, isShop ? "Sells to you" : "Offers it", link)),
      ...ends.map(sellsUntil),
    ],
    when,
  };
}

/**
 * The same for a step to which a conversation gets by several branches, such as a merchant whom a player persuades or
 * helps first. `offerConditions` only sees what every way asks for.
 */
export function offerWays(
  loaded: LoadedSnapshot,
  link: (itemId: string) => Link | null,
  world: World,
  step: Pick<Step, "story" | "nodeId" | "action">,
): Condition[] | null {
  const { story, nodeId } = step;
  const ways = routesTo(withoutNever(story.graph), nodeId).flatMap((graph) => {
    const offer = offerConditions(loaded, link, world, { ...step, story: { ...story, graph } });
    return offer === null ? [] : [[...offer.asks, ...offer.when]];
  });
  // What a player may have already comes before what they have to do.
  const isDone = (way: readonly Condition[]) => Number(way.some(({ kind }) => kind !== "needs"));
  ways.sort((a, b) => isDone(a) - isDone(b));
  const [first] = ways;
  if (first === undefined) return null;
  if (ways.some(({ length }) => length === 0)) return [];
  const own = [...new Map(ways.map((way) => [JSON.stringify(way), way])).values()];
  if (own.length === 1) return first;
  const isShared = (one: Condition) =>
    own.every((way) => way.some((other) => isDeepStrictEqual(one, other)));
  const shared = first.filter(isShared);
  const rest = own.map((way) => way.filter((one) => !isShared(one)));
  return rest.some(({ length }) => length === 0) ? shared : [eitherOf(rest), ...shared];
}

/** A conversation without the replies that nobody ever gets to say. */
function withoutNever(graph: Graph): Graph {
  const isNever = (check: Check | null) => check?.kind === "never" && !check.negated;
  const shut = new Set(
    graph.nodes.flatMap(({ id, condition, replies }) => {
      const closed = replies.filter((reply) => isNever(reply.condition));
      const isOpen = (port: string) => replies.some((reply) => reply.port === port && !closed.includes(reply)); // prettier-ignore
      const ports = isNever(condition) ? null : closed.flatMap(({ port }) => (port === null || isOpen(port) ? [] : [port])); // prettier-ignore
      return graph.edges.filter(({ from, port }) => from === id && (ports === null || (port !== null && ports.includes(port)))); // prettier-ignore
    }),
  );
  return { ...graph, edges: graph.edges.filter((edge) => !shut.has(edge)) };
}

/** One conversation for each choice of branches by which it gets to a node. */
function routesTo(graph: Graph, nodeId: number): Graph[] {
  const leads = (from: number, port: string | null): boolean => {
    const seen = new Set([from]);
    const open = graph.edges.filter((edge) => edge.from === from && edge.port === port);
    for (const { to } of open) {
      if (to === nodeId) return true;
      if (seen.has(to)) continue;
      seen.add(to);
      open.push(...graph.edges.filter((edge) => edge.from === to));
    }
    return false;
  };
  for (const { id, branches } of graph.nodes) {
    const ports = [...new Set(branches.map(({ port }) => port))].filter((port) => leads(id, port));
    if (id === nodeId || ports.length < 2) continue;
    return ports.flatMap(
      (port) =>
      routesTo({ ...graph, edges: graph.edges.filter((edge) => edge.from !== id || edge.port === port) }, nodeId), // prettier-ignore
    );
  }
  return [graph];
}

/** A clause for a sentence that has named the quest already. */
const inQuest = (clause: string, name: string): string =>
  clause.replace(` in the quest "${name}"`, "").replace(` of the quest "${name}"`, "");

/** Whether a conversation only gets to a step while its quest is in a state that the quest itself ends again. */
function endsInside({ nodes, edges }: Graph, nodeId: number, quest: Quest): boolean {
  const before = new Set([nodeId]);
  for (const id of before) for (const { from, to } of edges) if (to === id) before.add(from);
  const ended = new Set(
    (quest.graph?.nodes ?? []).flatMap(
      ({ actions }) =>
      actions.flatMap(({ kind, name, value }) => kind === "setQuestVariable" && value === "False" ? (name ?? []) : []), // prettier-ignore
    ),
  );
  const asks = (check: Check | null): boolean =>
    check !== null &&
    !check.negated &&
    ((check.kind === "questVariable" &&
      check.questPart?.quest.id === quest.id &&
      check.value === "True" &&
      ended.has(check.name ?? "")) ||
      (check.kind === "all" && check.checks.some(asks)));
  const entries = nodes.filter(({ id, entry }) => entry && before.has(id));
  return entries.length > 0 && entries.every(({ condition, trigger }) => asks(condition) || asks(trigger)); // prettier-ignore
}

export function containerName(rows: RowIndex, { name, body, gameClass }: Container): string {
  const own = shownText(name);
  if (own !== null) return own;
  if (gameClass === "SimpleDestructable") return "Breakable pot";
  if (body === null) return "Container";
  const facts = rows.character.get(body.character.id)?.facts;
  const whose = facts?.randomName ? null : shownText(facts?.name ?? null);
  if (whose === null) return "Dead body";
  // Some characters are bodies already.
  return /skeleton|corpse|body/i.test(whose) ? whose : bodyOf(whose);
}

interface LockContext {
  readonly loaded: LoadedSnapshot;
  readonly stories: readonly Story[];
  readonly link: (itemId: string) => Link | null;
}

/** What the closed doors ask for that someone has to pass to get to a thing. */
export function behindDoors(context: LockContext, doors: readonly Door[]): Condition[] {
  const closed = doors.flatMap((door): ClosedDoor[] => {
    const ways = waysToOpen(context, door.lock);
    // The crime belongs to the door. Whether taking the thing is one too depends on who owns the thing.
    return ways === null ? [] : [{ ways, hours: door.lockedDuring, isCrime: isCrimeToOpen(door) }];
  });
  const locked = closed.filter(({ hours }) => hours === null);
  const daily = closed.flatMap(({ ways, hours: during }) =>
    during === null ? [] : [{ ways, hours: hoursOf(during) }],
  );
  const [only] = daily;
  // Two sentences about locked doors would leave open whether they mean the same one.
  if (only !== undefined && locked.length > 0) return [behindMixed(only.hours, daily.length, locked)]; // prettier-ignore
  return [
    ...daily.map(({ ways, hours }): LockCondition => ({
      ...lockOf(`Behind a door that is locked from ${hours}`, null, ways),
      of: "door",
      isByHours: true,
      short: `Behind a door that is locked from ${hours}`,
      items: [],
    })),
    ...(locked.length > 1 ? [behindSeveral(locked)] : locked.map(behindOne)),
  ];
}

interface ClosedDoor {
  readonly ways: WaysToOpen;
  readonly hours: TimeRange | null;
  readonly isCrime: boolean;
}
const keyNames = ({ keys }: WaysToOpen) => keys.map(({ name }) => theOwn(name));

const levelIn = ({ level }: WaysToOpen) => (level === null ? "" : ` (${level})`);
/** All that opens it, for a sentence that has said nothing yet: `You need the Mill Key or a lockpick (Hard).` */
function neededFor(ways: WaysToOpen): string {
  const all = [...keyNames(ways), ...ways.others];
  return all.length === 0 ? NOTHING_OPENS : `You need ${listed(all, "or")}.`;
}
/** What else opens it, for a sentence that has said how hard it is to pick: `The Mill Key opens it too.` */
function besides(ways: WaysToOpen): string[] {
  if (ways.level === null) return [neededFor(ways)];
  return [
    ...(ways.keys.length > 0 ? [`${capitalized(listed(keyNames(ways), "or"))} opens it too.`] : []),
    ...(ways.asked.length > 0 ? [`You can also open it with ${listed(ways.asked, "or")}.`] : []),
  ];
}
const CRIME = "Opening it is a crime.";

function behindOne({ ways, isCrime }: ClosedDoor): LockCondition {
  const where = `Behind a locked door${levelIn(ways)}`;
  const opens = [neededFor(ways), ...(isCrime ? [CRIME] : [])].join(" ");
  const text = [`${where}.`, ...(isCrime ? [CRIME] : []), ...besides(ways)].join(" ");
  return { ...lockOf(where, opens, ways), text, of: "door", isCrime };
}

/** Doors of which one is open by day, such as that of a shop before the one of a back room. */
function behindMixed(hours: string, daily: number, locked: readonly ClosedDoor[]): LockCondition {
  const count = daily + locked.length;
  const where = `Behind ${NUMBERS[count] ?? count} doors`;
  const [only, ...others] = locked;
  const rest = others.length > 0 ? behindSeveral(locked) : behindOne(only!);
  const daytime = daily === 1 ? `One is only locked from ${hours}.` : `${capitalized(NUMBERS[daily] ?? `${daily}`)} are only locked from ${hours}.`; // prettier-ignore
  const always =
    others.length > 0
      ? `The others are always locked.${rest.text.slice(rest.where.length + 1)}`
      : `The other one is always locked${levelIn(only!.ways)}.${rest.text.slice(rest.where.length + 1)}`;
  return { ...rest, where, short: where, opens: `${daytime} ${always}`, text: `${where}. ${daytime} ${always}` }; // prettier-ignore
}

/** In the order of the game, which counts them from 0. */
export const LOCK_LEVELS = ["Very Easy", "Easy", "Medium", "Hard", "Very Hard"] as const;

const NUMBERS = ["", "one", "two", "three", "four"];
const ORDINALS = ["first", "second", "third", "fourth"];

/** Several locked doors in a row as one condition, such as `Behind two locked doors (Easy, then Hard).` */
function behindSeveral(doors: readonly ClosedDoor[]): LockCondition {
  const asked = doors.map(({ ways }) => {
    const all = [...(ways.level === null ? [] : [ways.level]), ...keyNames(ways), ...ways.asked];
    return all.length === 0 ? "nothing opens it" : listed(all, "or");
  });
  const where = `Behind ${NUMBERS[doors.length] ?? doors.length} locked doors (${asked.join(", then ")})`;
  const crimes = doors.flatMap(({ isCrime }, at) =>
    isCrime ? [ORDINALS[at] ?? `${at + 1}th`] : [],
  );
  const opens =
    crimes.length === 0
      ? null
      : crimes.length === doors.length
        ? "Opening them is a crime."
        : `Opening the ${listed(crimes, "and")} one is a crime.`;
  const all = doors.map(({ ways }) => ways);
  const hardest = LOCK_LEVELS.findLast((level) => all.some((ways) => ways.level === level)) ?? null;
  const joint: WaysToOpen = {
    keys: unique(all.flatMap(({ keys }) => keys), ({ name }) => name), // prettier-ignore
    level: hardest,
    others: all.flatMap(({ others }) => others),
    asked: all.flatMap(({ asked: own }) => own),
  };
  return {
    ...lockOf(where, opens, joint),
    of: "door",
    isCrime: crimes.length > 0,
    isOpenable: all.every(({ keys, others }) => keys.length + others.length > 0),
  };
}

export const isBehindDoor = (condition: Condition): condition is LockCondition =>
  condition.kind === "locked" && condition.of === "door";

/** Whether someone breaks the law on the way to a thing, whoever owns the thing itself. */
export const isBreakIn = (condition: Condition): boolean =>
  condition.kind === "locked" && condition.isCrime;

/** `Door` reports the use of a key like that of a lockpick, to everyone who sees it. */
export const isCrimeToOpen = ({ owners, lock }: Door): boolean =>
  owners.length > 0 && (lock.canBePicked || lock.keys.length > 0);

/** Such as `22:00 to 6:30`. */
const hoursOf = ({ from, to }: TimeRange): string => `${clock(from)} to ${clock(to)}`;

/** What opens a lock. */
interface WaysToOpen {
  readonly keys: readonly Link[];
  /** How hard it is to pick. Null when no lockpick opens it. */
  readonly level: string | null;
  /** Such as `a lockpick (Hard)` and what a conversation asks for. */
  readonly others: readonly string[];
  /** What a conversation asks for alone. */
  readonly asked: readonly string[];
}

/** Null for a lock that is open. */
function waysToOpen({ loaded, stories, link }: LockContext, lock: Lock): WaysToOpen | null {
  if (lock.state === "Unlocked" && lock.dialogue === null) return null;
  const { rows } = loaded;
  const keys = lock.keys.flatMap(({ id }) => link(id) ?? []);
  const others: string[] = [];
  let asked: string[] = [];
  if (lock.canBePicked) others.push(`a lockpick (${lock.levelName})`);
  if (lock.dialogue !== null) {
    const story = stories.find(
      ({ graph }) => graph === rows.dialogue.get(lock.dialogue?.id ?? "")?.graph,
    );
    const skills =
      story === undefined
        ? []
        : stepsOf([story])
            .filter(({ action }) => action.kind === "changeLock" && action.value === "Unlock")
            .flatMap((step) => (needsOf(loaded, step) ?? []).map(textOf));
    asked = [...new Set(skills)];
    others.push(...asked);
  }
  return {
    keys,
    level: lock.canBePicked ? lock.levelName : null,
    others,
    asked,
  };
}

const NOTHING_OPENS = "No key or lockpick opens it.";

/** The condition of a lock from its two sentences. */
function lockOf(where: string, opens: string | null, ways: WaysToOpen): LockCondition {
  return {
    ...UNNAMED,
    kind: "locked",
    text: opens === null ? `${where}.` : `${where}. ${opens}`,
    short: where,
    items: ways.keys,
    of: "itself",
    where,
    opens,
    isOpenable: ways.keys.length + ways.others.length > 0,
    level: ways.level,
    isByHours: false,
    isCrime: false,
  };
}

/** What opens the lock of a thing. Nothing for one that is open. */
export function lockConditions(
  context: LockContext,
  lock: Lock,
  /** The door that has it. Null for a container. */
  door: Pick<Door, "lockedDuring" | "opensFromInside"> | null,
): LockCondition[] {
  const ways = waysToOpen(context, lock);
  if (ways === null) return [];
  const isShut = ways.keys.length + ways.others.length === 0;
  const inside = door?.opensFromInside !== true ? [] : [isShut ? "It only opens from the inside." : "From the inside, it opens without a key."]; // prettier-ignore
  const opens = [neededFor(ways), ...inside].join(" ");
  const textOfLock = (where: string) => [`${where}.`, ...besides(ways), ...inside].join(" ");
  if (!door?.lockedDuring) {
    const where = `Locked${levelIn(ways)}`;
    return [{ ...lockOf(where, opens, ways), text: textOfLock(where) }];
  }
  const hours = hoursOf(door.lockedDuring);
  const where = `Locked from ${hours}${levelIn(ways)}`;
  return [{ ...lockOf(where, opens, ways), text: textOfLock(where), isByHours: true, short: `Locked ${hours}` }]; // prettier-ignore
}

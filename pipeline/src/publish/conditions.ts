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
import type { Condition, Link, LockCondition, Moment, MomentCondition } from "./document.ts";
import { reachedAfter } from "./gates.ts";
import type { Moments, Way } from "./moments.ts";
import type { World } from "./world.ts";
import { type Needs, needsOf, type Step, type Story, stepsOf } from "./stories.ts";
import { capitalized, headOf, listed, shownText } from "./text.ts";
import { UNNAMED } from "./unnamed.ts";

export const THEFT: Condition = {
  kind: "theft",
  text: "Owned by someone, so taking it is theft.",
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
  const text = textAt(moment, during);
  return { ...UNNAMED, kind, text, short, quests, people, moment, during };
}

function textAt(moment: Moment | null, during: string | null): string {
  if (moment === null) return `During the quest "${during}".`;
  const { relation, clause } = moment;
  if (clause === null) return "Not there at the start of the game.";
  switch (relation) {
    case "until":
      return `Not there until ${clause}.`;
    case "after":
      return `Moves here after ${clause}.`;
    case "once":
      return during === null ? `Once ${clause}.` : `During the quest "${during}", once ${clause}.`;
    case "sale":
      return `For sale ${clause}.`;
  }
}

/** For something that the game brings in after the start. */
const LATER = momentCondition("later", { relation: "until", clause: null }, null, {
  ...UNNAMED,
  short: "Not at the start",
});

/** The hour of a day, such as `6:00`. */
export function clock(hours: number): string {
  const minutes = Math.round((hours % 1) * 60);
  return `${Math.floor(hours)}:${String(minutes).padStart(2, "0")}`;
}

/** For something that comes and goes every day, or null when the check asks for more than the time. */
function atHours({ kind, during, negated }: Check): Condition | null {
  if (kind !== "time" || during === null) return null;
  const [from, to] = negated ? [during.to, during.from] : [during.from, during.to];
  const hours = hoursOf({ from, to });
  return {
    kind: "appears",
    text: `Available from ${hours}.`,
    short: hours,
    ...UNNAMED,
  };
}

/** What brings something in: the time of the day, or the quests that the checks ask about. */
export function laterBy(moments: Moments, checks: readonly Check[], nameOf: QuestNames): Condition {
  const [only, ...others] = checks;
  const daily = only === undefined || others.length > 0 ? null : atHours(only);
  if (daily !== null) return daily;
  const known = checks
    .map((check) => until(moments.before(check), nameOf))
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
  return { text, short: `Quest: ${names.join(", ")}`, quests: names, people: [] };
}

/** The name of a quest that a page may name, or null. */
export type QuestNames = (quest: Quest | null) => string | null;

export function notUntil(words: Until | null): Condition {
  if (words === null) return LATER;
  return momentCondition("later", { relation: "until", clause: words.text }, null, words);
}

/** What has to have happened, such as `you've done "Find the lamp" in the quest "The Long Night"`. */
export interface Until {
  readonly text: string;
  readonly short: string;
  /** The quests and the people that the text names. */
  readonly quests: readonly string[];
  readonly people: readonly string[];
}

/** Null when we can't tell, or when the pages don't name the quest. */
export function until(ways: readonly Way[], nameOf: QuestNames): Until | null {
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
    const parts = way.map((deed) => until([[deed]], nameOf));
    if (parts.includes(null)) return null;
    clauses.push(listed(parts.flatMap((part) => part?.text ?? []), "and")); // prettier-ignore
    names.push(...way.flatMap(({ quest }) => nameOf(quest) ?? []));
  }
  const plain = told.filter((way) => !isMixed(way));
  for (const [quest, own] of Map.groupBy(plain, (way) => way.at(-1)?.quest ?? null)) {
    const name = nameOf(quest);
    if (name !== null) names.push(name);
    const [only] = own.length === 1 ? own[0]! : [];
    if (only !== undefined && name !== null && only.kind in STATES)
      clauses.push(`the quest "${name}" ${STATES[only.kind as keyof typeof STATES]}`);
    else {
      const deeds = verbsOf(own, name);
      if (deeds === null) return null;
      clauses.push(`you've ${deeds}`);
    }
  }
  if (clauses.length === 0) return null;
  const short =
    names.length === 0 ? "After a conversation" : `Quest: ${[...new Set(names)].join(", ")}`;
  const text = listed(clauses, "or");
  const talks = told.flat().flatMap((deed) => (deed.kind === "talk" ? (deed.who ?? []) : []));
  return {
    text,
    short,
    // A clause that several ways share can leave a name out.
    quests: [...new Set(names)].filter((name) => text.includes(`"${name}"`)),
    people: [...new Set(talks)].filter((name) => text.includes(name)),
  };
}

const STATES = { start: "has started", end: "is over", failure: "has failed" } as const;
const VERBS = { start: "started it", end: "completed it", failure: "failed it" } as const;

/** What a player can do in one quest, such as `done "Find the lamp" or talked to Ann in the quest "Light"`. */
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
  const within = [...(titles.length > 0 ? [`done ${listed(titles, "or")}`] : []), ...said];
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
    return `chosen "${deed}"${names.length === 0 ? "" : ` when talking to ${who}`}`;
  if (names.length < people.length) return null;
  return reply === null ? `talked to ${who}` : `told ${who} "${reply.replaceAll('"', "'")}"`;
}

export function duringQuest(name: string): MomentCondition {
  return momentCondition("quest", null, name, {
    short: `Quest: ${name}`,
    quests: [name],
    people: [],
  });
}

const SELLS_UNTIL = "Sells to you only until ";
/** Whether a condition names the end of a shop. */
export const isEnd = ({ text }: Condition): boolean => text.startsWith(SELLS_UNTIL);

/** Of someone who trades only as long as a quest hasn't succeeded. */
export function sellsUntil(name: string): Condition {
  return {
    kind: "needs",
    text: `${SELLS_UNTIL}you complete "${name}".`,
    short: `Until the end of ${name}`,
    ...UNNAMED,
    quests: [name],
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

export function needConditions(
  rows: RowIndex,
  { texts, itemIds, factionIds }: Needs,
  link: (itemId: string) => Link | null,
  /** What someone does who does it for everyone but a few, such as `Sells to you`. */
  does: string,
): Condition[] {
  const factions = [...new Set(factionIds)].flatMap(
    (id) => shownText(rows.faction.get(id)?.name ?? null) ?? [],
  );
  return texts.map((text) => {
    const named = factions.filter((name) => text.includes(name));
    return {
      kind: "needs",
      text: text.startsWith("unless ")
        ? `${does} ${text}.`
        : `Needs ${text}.`.replace("Needs you hand over", "You hand over"),
      short: capitalized(text.replace("you hand over", "hand over").replace(/^the /, "")),
      items: itemIds.flatMap((asked) => link(asked) ?? []),
      factions: named,
      quests: [],
      people: [],
    };
  });
}

/** Several sets of demands, one of which is enough, such as `Needs Speech 40 or Strength 12.` */
export function eitherOf(ways: readonly (readonly Condition[])[]): Condition {
  const all = ways.flat();
  const isPlain = all.every(({ text }) => /^Needs [^.]+\.$/.test(text));
  const texts = isPlain
    ? ways.map((way) => way.map(({ text }) => text.slice("Needs ".length, -1)).join(" and "))
    : ways.map((way) => way.map(({ text }) => text).join(" "));
  const shorts = ways.map((way) => way.map(({ short }) => short).join(", "));
  const said = [...new Set(texts)];
  return {
    kind: "needs",
    text: isPlain ? `Needs ${listed(said, "or")}.` : said.join(" Or: "),
    short: [...new Set(shorts)].join(" or "),
    items: all.flatMap(({ items }) => items),
    factions: all.flatMap(({ factions }) => factions),
    quests: all.flatMap(({ quests }) => quests),
    people: all.flatMap(({ people }) => people),
  };
}

/** What has to happen before someone offers something in a conversation. Null when nobody ever does. */
export function offerConditions(
  loaded: LoadedSnapshot,
  link: (itemId: string) => Link | null,
  world: World,
  step: Pick<Step, "story" | "nodeId" | "action">,
): { readonly needs: Needs; readonly asks: Condition[]; readonly when: Condition[] } | null {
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
  const words = isStart ? null : until(ways, nameOf);
  const isPassing = quest !== null && name !== null && endsInside(graph, step.nodeId, quest);
  const when: Condition[] =
    words !== null
      ? [
          momentCondition(
            name === null ? "later" : "quest",
            { relation: "once", clause: isPassing ? inQuest(words.text, name) : words.text },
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
      ...needConditions(loaded.rows, needs, link, isShop ? "Sells to you" : "Offers it"),
      ...ends.map(sellsUntil),
    ],
    when,
  };
}

/** A clause for a sentence that has named the quest already. */
const inQuest = (clause: string, name: string): string =>
  clause.replace(` in the quest "${name}"`, "");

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
  return /skeleton|corpse|body/i.test(whose) ? whose : `Body of ${whose}`;
}

export interface LockContext {
  readonly loaded: LoadedSnapshot;
  readonly stories: readonly Story[];
  readonly link: (itemId: string) => Link | null;
}

/** What the closed doors ask for that someone has to pass to get to a thing. */
export function behindDoors(context: LockContext, doors: readonly Door[]): Condition[] {
  let locked = 0;
  return doors.flatMap((door) =>
    behindDoor(context, door, door.lockedDuring === null ? (ORDINALS[locked++] ?? "further ") : ""),
  );
}

/** Two locked doors in a row can ask for different things. */
const ORDINALS = ["", "second ", "third "];

function behindDoor(context: LockContext, door: Door, which: string): LockCondition[] {
  const { lock, lockedDuring } = door;
  const ways = waysToOpen(context, lock);
  if (ways === null) return [];
  if (lockedDuring !== null) {
    const hours = hoursOf(lockedDuring);
    const where = `Behind a door that is locked from ${hours}`;
    return [
      { ...lockOf(where, null, ways), of: "door", isByHours: true, short: `Locked ${hours}`, items: [] }, // prettier-ignore
    ];
  }
  // The crime belongs to the door. Whether taking the thing is one too depends on who owns the thing.
  const isCrime = isCrimeToOpen(door);
  const where = `Behind a ${which}locked door`;
  const names = ways.keys.map(({ name }) => (/'s |^The /.test(name) ? name : `the ${name}`));
  const all = [...names, ...ways.others];
  const opens =
    all.length === 0
      ? NOTHING_OPENS
      : `You can open the ${which}door with ${listed(all, "or")}${isCrime ? ", but that is a crime" : ""}.`;
  const level = ways.level === null ? "" : ` (${ways.level})`;
  return [{ ...lockOf(where, opens, ways), of: "door", isCrime, short: `${where}${level}` }];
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
export const hoursOf = ({ from, to }: TimeRange): string => `${clock(from)} to ${clock(to)}`;

/** What opens a lock. */
interface WaysToOpen {
  readonly keys: readonly Link[];
  /** How hard it is to pick. Null when no lockpick opens it. */
  readonly level: string | null;
  /** Such as `a lockpick (Hard)` and what a conversation asks for. */
  readonly others: readonly string[];
  /** All of it in a few words. */
  readonly short: string;
}

/** Null for a lock that is open. */
function waysToOpen({ loaded, stories, link }: LockContext, lock: Lock): WaysToOpen | null {
  if (lock.state === "Unlocked" && lock.dialogue === null) return null;
  const { rows } = loaded;
  const keys = lock.keys.flatMap(({ id }) => link(id) ?? []);
  const others: string[] = [];
  const short: string[] = [];
  if (lock.canBePicked) {
    others.push(`a lockpick (${lock.levelName})`);
    short.push(`${keys.length > 0 ? "Key or lockpick" : "Lockpick"}: ${lock.levelName}`);
  } else if (keys.length > 0) short.push("Key");
  if (lock.dialogue !== null) {
    const story = stories.find(
      ({ graph }) => graph === rows.dialogue.get(lock.dialogue?.id ?? "")?.graph,
    );
    const skills =
      story === undefined
        ? []
        : stepsOf([story])
            .filter(({ action }) => action.kind === "changeLock" && action.value === "Unlock")
            .flatMap((step) => needsOf(loaded, step)?.texts ?? []);
    const asked = [...new Set(skills)];
    others.push(...asked);
    short.push(...asked);
  }
  return {
    keys,
    level: lock.canBePicked ? lock.levelName : null,
    others,
    short: short.length === 0 ? "Locked" : listed(short, "or"),
  };
}

const NOTHING_OPENS = "No key or lockpick opens it.";

/** The condition of a lock from its two sentences. */
function lockOf(where: string, opens: string | null, ways: WaysToOpen): LockCondition {
  return {
    ...UNNAMED,
    kind: "locked",
    text: opens === null ? `${where}.` : `${where}. ${opens}`,
    short: ways.short,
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
  const all = [...ways.keys.map(({ name }) => name), ...ways.others];
  const how = all.length === 0 ? NOTHING_OPENS : `Opens with ${listed(all, "or")}.`;
  const opens = `${how}${door?.opensFromInside ? " Opens from the inside." : ""}`;
  if (!door?.lockedDuring) return [lockOf("Locked", opens, ways)];
  const hours = hoursOf(door.lockedDuring);
  const own = lockOf(`Locked from ${hours}`, opens, ways);
  return [{ ...own, isByHours: true, short: `Locked ${hours}` }];
}

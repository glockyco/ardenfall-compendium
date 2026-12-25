import type { Door, Check, Container, Lock, Quest } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Condition, Link } from "./document.ts";
import { type Needs, needsOf, type Step, type Story, stepsOf } from "./stories.ts";
import { capitalized, listed, shownText } from "./text.ts";

export const THEFT: Condition = {
  kind: "theft",
  text: "Owned by someone, so taking it is theft.",
  short: "Theft",
  items: [],
  factions: [],
};

/** For something that the game brings in after the start. */
export const LATER: Condition = {
  kind: "later",
  text: "Not there at the start of the game.",
  short: "Not at the start",
  items: [],
  factions: [],
};

/** The hour of a day, such as `6:00`. */
export function clock(hours: number): string {
  const minutes = Math.round((hours % 1) * 60);
  return `${Math.floor(hours)}:${String(minutes).padStart(2, "0")}`;
}

/** For something that comes and goes every day, or null when the check asks for more than the time. */
function atHours({ kind, during, negated }: Check): Condition | null {
  if (kind !== "time" || during === null) return null;
  const [from, to] = negated ? [during.to, during.from] : [during.from, during.to];
  const hours = `${clock(from)} to ${clock(to)}`;
  return {
    kind: "appears",
    text: `Available from ${hours}.`,
    short: hours,
    items: [],
    factions: [],
  };
}

/** What brings something in: the time of the day, or the quests that the checks ask about. */
export function laterBy(
  rows: RowIndex,
  checks: readonly Check[],
  nameOf: (quest: Quest | null) => string | null,
): Condition {
  const [only, ...others] = checks;
  const daily = only === undefined || others.length > 0 ? null : atHours(only);
  if (daily !== null) return daily;
  const questsOf = ({ questPart, checks: parts }: Check): string[] => {
    const quest = questPart === null ? undefined : rows.quest.get(questPart.quest.id);
    return [...[nameOf(quest ?? null)].flatMap((name) => name ?? []), ...parts.flatMap(questsOf)];
  };
  return laterIn([...new Set(checks.flatMap(questsOf))]);
}

/** How the text begins that names the quests that bring something in. */
export const DEPENDS_ON = "Not there at the start. Depends on the quest ";

export function laterIn(quests: readonly string[]): Condition {
  if (quests.length === 0) return LATER;
  const named = listed(
    quests.map((name) => `"${name}"`),
    "and",
  );
  return {
    kind: "later",
    text: `${DEPENDS_ON}${named}.`,
    short: `Quest: ${quests.join(", ")}`,
    items: [],
    factions: [],
  };
}

export function duringQuest(name: string): Condition {
  return {
    kind: "quest",
    text: `During the quest "${name}".`,
    short: `Quest: ${name}`,
    items: [],
    factions: [],
  };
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
  };
}

export const EARLIER: Condition = {
  kind: "later",
  text: "Something else has to happen first.",
  short: "Not right away",
  items: [],
  factions: [],
};

/** What has to happen before someone offers something in a conversation. Null when nobody ever does. */
export function offerConditions(
  loaded: LoadedSnapshot,
  link: (itemId: string) => Link | null,
  nameOf: (quest: Quest | null) => string | null,
  step: Pick<Step, "story" | "nodeId" | "action">,
): { readonly needs: Needs; readonly asks: Condition[]; readonly when: Condition[] } | null {
  const needs = needsOf(loaded, step);
  if (needs === null) return null;
  const name = nameOf(step.story.quest);
  const isLater = needs.isLater || step.story.quest !== null;
  const when = name !== null ? [duringQuest(name)] : isLater ? [EARLIER] : [];
  return {
    needs,
    asks: needConditions(
      loaded.rows,
      needs,
      link,
      step.action.kind === "openShop" ? "Sells to you" : "Offers it",
    ),
    when,
  };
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

/** What opens a lock. Nothing for one that is open. */
/** The lock of a door that someone has to pass to get to a thing. */
export function behindDoor(context: LockContext, door: Door): Condition[] {
  return lockConditions(context, door.lock).map((condition) => ({
    ...condition,
    text: `${BEHIND}. ${condition.text.replace(/^Locked\. Opens/, "The door opens").replace(/^Locked\. /, "")}`,
    short: `Locked door, ${condition.short.charAt(0).toLowerCase()}${condition.short.slice(1)}`,
  }));
}

/** How the text begins that says that a thing is behind a door. */
export const BEHIND = "Behind a locked door";

export function lockConditions({ loaded, stories, link }: LockContext, lock: Lock): Condition[] {
  if (lock.state === "Unlocked" && lock.dialogue === null) return [];
  const { rows } = loaded;
  const keys = lock.keys.flatMap(({ id }) => link(id) ?? []);
  const ways = keys.map(({ name }) => `with ${name}`);
  const short: string[] = [];
  if (lock.canBePicked) {
    ways.push(`with a lockpick (${lock.levelName})`);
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
    if (asked.length > 0) ways.push(`with ${listed(asked, "or")}`);
    short.push(...asked);
  }
  const text =
    ways.length === 0
      ? "Locked. No key or lockpick opens it."
      : `Locked. Opens ${listed(ways, "or")}.`;
  return [
    {
      kind: "locked",
      text,
      short: short.length === 0 ? "Locked" : listed(short, "or"),
      items: keys,
      factions: [],
    },
  ];
}

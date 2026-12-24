import type { Container, Lock } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Condition, Link } from "./document.ts";
import { type Needs, needsOf, type Story, stepsOf } from "./stories.ts";
import { capitalized, listed, shownText } from "./text.ts";

export const THEFT: Condition = {
  kind: "theft",
  text: "It belongs to someone. Taking it is stealing.",
  short: "Theft",
  items: [],
};

export function duringQuest(name: string): Condition {
  return { kind: "quest", text: `During the quest "${name}".`, short: `Quest: ${name}`, items: [] };
}

export function needConditions(
  { texts, itemIds }: Needs,
  link: (itemId: string) => Link | null,
): Condition[] {
  return texts.map((text) => ({
    kind: "needs",
    text: `Needs ${text}.`.replace("Needs you hand over", "You hand over"),
    short: capitalized(text.replace("you hand over", "hand over").replace(/^the /, "")),
    items: itemIds.flatMap((asked) => link(asked) ?? []),
  }));
}

export function containerName(rows: RowIndex, { name, body }: Container): string {
  const own = shownText(name);
  if (own !== null) return own;
  const facts = body === null ? undefined : rows.character.get(body.character.id)?.facts;
  const whose = facts?.randomName ? null : shownText(facts?.name ?? null);
  return whose === null ? "Dead body" : `Body of ${whose}`;
}

export interface LockContext {
  readonly loaded: LoadedSnapshot;
  readonly stories: readonly Story[];
  readonly link: (itemId: string) => Link | null;
}

/** What opens a lock. Nothing for one that is open. */
export function lockConditions({ loaded, stories, link }: LockContext, lock: Lock): Condition[] {
  if (lock.state === "Unlocked" && lock.dialogue === null) return [];
  const { rows, snapshot } = loaded;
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
            .flatMap(({ nodeId }) => needsOf(rows, snapshot.balance, story, nodeId)?.texts ?? []);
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
    },
  ];
}

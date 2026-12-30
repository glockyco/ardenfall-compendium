import schema from "../../../contract/generated/snapshot.schema.json";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import type { Finding } from "../snapshot/findings.ts";
import { isRecord } from "../snapshot/load.ts";

interface Members {
  /** Members whose words say what kind of thing a row is or how it works. */
  readonly telling: readonly string[];
  /** The record that a member holds. */
  readonly inner: readonly (readonly [member: string, record: string])[];
}

/** Texts that the contract doesn't limit, but that the calculation or the words of a page depend on. */
const WORDS = new Set([
  "gameClass",
  "actionClasses",
  "trigger",
  "comparison",
  "operation",
  "given",
  "droppedBy",
  "placeType",
]);
/** What the mod did, and how fights work, which decides nothing about where a player gets. */
const LEFT_OUT = new Set([
  "build",
  "problems",
  "gaps",
  "gameAnswers",
  "grounds",
  "crossings",
  "images",
  "Attack",
]);

/** What a person has to find out about a new kind, by the member that has it. */
const QUESTIONS: Readonly<Record<string, string>> = {
  spells: "Does the page of the spell say what it does?",
  enchantments: "Does the page of the enchantment say what it does?",
  effects: "Does the page of the effect say what it does?",
  things: "Does the site tell of it, or does a player need nothing from it?",
};
const QUESTION = "Does the calculation read it rightly?";

const RECORDS: ReadonlyMap<string, Members> = new Map(
  Object.entries(schema.$defs).map(([record, definition]) => {
    const telling: string[] = [];
    const inner: (readonly [string, string])[] = [];
    const members = "properties" in definition ? Object.entries(definition.properties) : [];
    for (const [member, shape] of members) {
      const target = /"#\/\$defs\/(\w+)"/.exec(JSON.stringify(shape))?.[1];
      if (WORDS.has(member)) telling.push(member);
      else if (target === undefined || target === "Ref") continue;
      else if (isRecord(schema.$defs[target as "Kind"]) && "enum" in schema.$defs[target as "Kind"])
        telling.push(member);
      else inner.push([member, target]);
    }
    return [record, { telling, inner }];
  }),
);

interface Kind {
  readonly records: Set<string>;
  readonly question: string;
  count: number;
}

/** Each kind of thing, such as `kind "item"`, with the records that have it. One class can be in several. */
function kindsOf(snapshot: Snapshot, members: ReadonlySet<string>): Map<string, Kind> {
  const kinds = new Map<string, Kind>();
  const visit = (value: unknown, record: string, question: string): void => {
    if (Array.isArray(value)) for (const entry of value) visit(entry, record, question);
    if (!isRecord(value) || LEFT_OUT.has(record)) return;
    const { telling, inner } = RECORDS.get(record) ?? { telling: [], inner: [] };
    for (const member of telling) {
      for (const word of [value[member]].flat()) {
        if (typeof word !== "string") continue;
        const isClass = member === "gameClass" || member === "actionClasses";
        const name = isClass ? `The class ${word}` : `The ${member} "${word}" of ${record}`;
        const kind = kinds.get(name) ?? { records: new Set(), question, count: 0 };
        kinds.set(name, kind);
        kind.records.add(record);
        kind.count++;
      }
    }
    for (const [member, target] of inner) visit(value[member], target, question);
  };
  for (const [member, target] of RECORDS.get("Snapshot")?.inner ?? [])
    if (!LEFT_OUT.has(member) && members.has(member))
      visit(
        (snapshot as unknown as Record<string, unknown>)[member],
        target,
        QUESTIONS[member] ?? QUESTION,
      );
  return kinds;
}

/**
 * Components, checks, steps, ways to travel and effects of magic that the last export didn't have. A member that only
 * one of the exports has says nothing about what is new in the game.
 */
export function newKinds(before: Snapshot, after: Snapshot): Finding[] {
  const older = new Set(Object.keys(before));
  const both = new Set(Object.keys(after).filter((member) => older.has(member)));
  const known = kindsOf(before, both);
  return [...kindsOf(after, both)].flatMap(([kind, { records, question, count }]) => {
    if (known.has(kind)) return [];
    const times = count === 1 ? "once" : `${count} times`;
    const where = `${[...records].join(", ")}, ${times}`;
    const message = `${kind} is new (${where}). ${question}`;
    return [{ rule: "update newKind", subject: kind, message }];
  });
}

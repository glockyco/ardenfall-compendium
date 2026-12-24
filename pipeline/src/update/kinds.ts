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

/** Texts that the contract doesn't limit, but that the calculation switches on. */
const WORDS = new Set(["gameClass", "comparison", "operation", "given", "droppedBy", "placeType"]);
/** What the mod did, and how magic and fights work, which decides nothing about where a player gets. */
const LEFT_OUT = new Set([
  "build",
  "problems",
  "gaps",
  "gameAnswers",
  "grounds",
  "crossings",
  "images",
  "spells",
  "enchantments",
  "effects",
  "Attack",
]);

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
  count: number;
}

/** Each kind of thing, such as `kind "item"`, with the records that have it. One class can be in several. */
function kindsOf(snapshot: Snapshot): Map<string, Kind> {
  const kinds = new Map<string, Kind>();
  const visit = (value: unknown, record: string): void => {
    if (Array.isArray(value)) for (const entry of value) visit(entry, record);
    if (!isRecord(value) || LEFT_OUT.has(record)) return;
    const { telling, inner } = RECORDS.get(record) ?? { telling: [], inner: [] };
    for (const member of telling) {
      const word = value[member];
      if (typeof word !== "string") continue;
      const name =
        member === "gameClass" ? `The class ${word}` : `The ${member} "${word}" of ${record}`;
      const kind = kinds.get(name) ?? { records: new Set(), count: 0 };
      kinds.set(name, kind);
      kind.records.add(record);
      kind.count++;
    }
    for (const [member, target] of inner) visit(value[member], target);
  };
  for (const [member, target] of RECORDS.get("Snapshot")?.inner ?? [])
    if (!LEFT_OUT.has(member) && Object.hasOwn(snapshot, member))
      visit((snapshot as unknown as Record<string, unknown>)[member], target);
  return kinds;
}

/** Components, checks, steps and ways to travel that the last export didn't have. */
export function newKinds(before: Snapshot, after: Snapshot): Finding[] {
  const known = kindsOf(before);
  return [...kindsOf(after)].flatMap(([kind, { records, count }]) => {
    if (known.has(kind)) return [];
    const times = count === 1 ? "once" : `${count} times`;
    const where = `${[...records].join(", ")}, ${times}`;
    const message = `${kind} is new (${where}). Does the calculation read it rightly?`;
    return [{ rule: "update newKind", subject: kind, message }];
  });
}

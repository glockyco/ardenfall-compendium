import { isGap } from "../../../contract/gaps.ts";
import schema from "../../../contract/generated/snapshot.schema.json";
import type { CountedRef, LootEntry, Ref, Snapshot } from "../../../contract/generated/snapshot.ts";
import type { Finding } from "./findings.ts";
import { isRecord, isRef, type Member, readMembers, validateMember } from "./load.ts";
import { nameOf } from "./names.ts";

/**
 * The last accepted snapshot. Its files may follow an older contract, so they are compared by the
 * members both have.
 */
export type Baseline = ReadonlyMap<Member, unknown>;

export async function readBaseline(folder: string): Promise<Baseline> {
  const { members } = await readMembers(folder);
  if (members.size === 0) throw new Error(`${folder} holds no member of a snapshot.`);
  return members;
}

/** The differences that point to a broken reader. Without a baseline, only the signs in the snapshot itself. */
export function compareSnapshots(current: Snapshot, baseline: Baseline | null): Finding[] {
  const findings: Finding[] = [];
  const before = new Map(tablesOf(baseline ?? new Map()));
  for (const [table, rows] of tablesOf(new Map(Object.entries(current) as [Member, unknown][]))) {
    if (isGap(current, table as Member)) continue;
    findings.push(...compareTable(table, rows, before.get(table)));
  }
  findings.push(...singleValues(current));
  findings.push(...compareRelations(current, baseline));
  return findings;
}

/** The members that have a gate of their own, or no rows. */
const LEFT_OUT = new Set<Member>(["build", "problems", "gaps", "gameAnswers"]);

function* tablesOf(members: ReadonlyMap<Member, unknown>): Iterable<[string, readonly unknown[]]> {
  for (const [member, value] of members) {
    if (!LEFT_OUT.has(member)) yield* tablesIn(member, value);
  }
}

/** The records of the contract, by the member that holds one or a list of them. */
const RECORDS: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(
  Object.entries(schema.$defs).map(([record, definition]) => [
    record,
    new Map(
      Object.entries("properties" in definition ? definition.properties : {}).flatMap(
        ([member, value]) => {
          const target = /"#\/\$defs\/(\w+)"/.exec(JSON.stringify(value))?.[1];
          return target === undefined ? [] : [[member, target] as const];
        },
      ),
    ),
  ]),
);

/** A member without rows, such as the balance, gives its lists and one row with its single values. */
function* tablesIn(path: string, value: unknown): Iterable<[string, readonly unknown[]]> {
  if (Array.isArray(value)) {
    yield [path, value];
  } else if (isRecord(value)) {
    const single: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (Array.isArray(entry) || isRecord(entry)) yield* tablesIn(`${path}.${key}`, entry);
      else single[key] = entry;
    }
    if (Object.keys(single).length > 0) yield [path, [single]];
  }
}

function compareTable(
  table: string,
  rows: readonly unknown[],
  before: readonly unknown[] | undefined,
): Finding[] {
  if (rows.length === 0 && before === undefined) {
    return [
      {
        rule: `compare noRows ${table}`,
        subject: table,
        message: `${table} has no rows, so either the game has none or no reader found them`,
      },
    ];
  }
  if (before === undefined) return [];

  const findings: Finding[] = [];
  if (rows.length < before.length) {
    findings.push({
      rule: `compare fewerRows ${table}`,
      subject: `${before.length} ${rows.length}`,
      message: `${table} had ${before.length} rows and now has ${rows.length}`,
    });
  }
  if (rows.length === 0) return findings;

  const names = new Set(rows.map(nameOf));
  for (const name of new Set(before.map(nameOf))) {
    if (name === null || names.has(name)) continue;
    findings.push({
      rule: `compare vanishedName ${table}`,
      subject: name,
      message: `${table}: no row is called "${name}" any more`,
    });
  }

  const record = recordOf(table);
  const membersBefore = profile(before, record);
  findings.push(
    ...outermost(profile(rows, record), (path, member) => {
      const previous = membersBefore.get(path);
      if (previous === undefined) return null;
      if (previous.several && !member.several) {
        return {
          rule: `compare oneValue ${table} ${path}`,
          subject: member.first,
          message: `${table} ${path} had several values and is now always ${member.first}`,
        };
      }
      if (member.filledRows * 2 < previous.filledRows) {
        return {
          rule: `compare emptied ${table} ${path}`,
          subject: `${previous.filledRows} ${member.filledRows}`,
          message:
            `${table} ${path} was filled in ${previous.filledRows} of ${before.length} rows ` +
            `and now in ${member.filledRows} of ${rows.length}`,
        };
      }
      return null;
    }),
  );
  return findings;
}

/** The record that the rows of a table have. */
function recordOf(table: string): string | undefined {
  let record: string | undefined = "Snapshot";
  for (const member of table.split(".")) {
    record = record === undefined ? undefined : RECORDS.get(record)?.get(member);
  }
  return record;
}

/**
 * How a reader that fills in a constant looks. The previous snapshot can hold the same constant, so it is
 * no excuse, and one accepted reason serves with and without it. One reader fills a record wherever it
 * occurs, so a member is judged over all of them. A condition that never names an item where a rumour asks
 * is no sign of anything while others do.
 */
function singleValues(current: Snapshot): Finding[] {
  const members = recordMembers(new Map(Object.entries(current) as [Member, unknown][]));
  // A member that the game lacks is null everywhere, and `gapIssues` checks that.
  const gaps = new Set(current.gaps.map(({ record, member }) => `${record} ${member}`));
  return [...members].flatMap(([name, { first, occurrences, several }]) =>
    several || occurrences < 2 || gaps.has(name)
      ? []
      : [
          {
            rule: `compare singleValue ${name}`,
            subject: first,
            message: `${name} is ${first} in all ${occurrences} places`,
          },
        ],
  );
}

interface RecordMember {
  readonly first: string;
  occurrences: number;
  several: boolean;
  /** Null in one row and 0 in the next say as little as null in both. */
  isFilled: boolean;
}

/** What each member of each record holds, by names such as `Lock label`. */
function recordMembers(snapshot: ReadonlyMap<Member, unknown>): Map<string, RecordMember> {
  const found = new Map<string, RecordMember>();
  const visit = (record: string, value: Record<string, unknown>): void => {
    for (const [member, entry] of Object.entries(value)) {
      const { shown, repeats, isFilled } = show(entry);
      const name = `${record} ${member}`;
      const known = found.get(name);
      if (known === undefined) {
        found.set(name, { first: shown, occurrences: 1, several: !repeats, isFilled });
      } else {
        known.occurrences++;
        known.isFilled ||= isFilled;
        if (!repeats || (known.first !== shown && known.isFilled)) known.several = true;
      }
      const inner = RECORDS.get(record)?.get(member);
      if (inner === undefined) continue;
      for (const row of Array.isArray(entry) ? entry : [entry]) {
        if (isRecord(row) && !isRef(row)) visit(inner, row);
      }
    }
  };
  for (const [member, value] of snapshot) {
    const record = RECORDS.get("Snapshot")?.get(member);
    if (LEFT_OUT.has(member) || record === undefined) continue;
    for (const row of Array.isArray(value) ? value : [value]) if (isRecord(row)) visit(record, row);
  }
  return found;
}

/** A value in one line. A filled list or record never counts as a repeated one, because its own members show that. */
function show(value: unknown): { shown: string; repeats: boolean; isFilled: boolean } {
  if (Array.isArray(value)) {
    return { shown: "[]", repeats: value.length === 0, isFilled: value.length > 0 };
  }
  if (isRef(value)) return { shown: `${value.kind} ${value.id}`, repeats: true, isFilled: true };
  if (isRecord(value)) return { shown: "a record", repeats: false, isFilled: true };
  const isFilled = value !== null && value !== 0 && value !== false && value !== "";
  return { shown: JSON.stringify(value), repeats: true, isFilled };
}

interface MemberProfile {
  /** Rows with at least one value other than null, 0, false, an empty text and an empty list. */
  filledRows: number;
  first: string;
  several: boolean;
}

/**
 * What each member holds over all rows. A path such as `stock[].refresh` names a nested member. A record
 * inside one of its own kind, such as a check in a check, goes by the path of the outer one.
 */
function profile(rows: readonly unknown[], record: string | undefined): Map<string, MemberProfile> {
  const members = new Map<string, MemberProfile>();
  let filled = new Set<string>();

  const note = (path: string, value: unknown): void => {
    const { shown, repeats, isFilled } = show(value);
    const member = members.get(path);
    if (member === undefined) {
      members.set(path, { filledRows: 0, first: shown, several: !repeats });
    } else if (!repeats || member.first !== shown) {
      member.several = true;
    }
    if (isFilled) filled.add(path);
  };
  const visit = (
    prefix: string,
    value: Record<string, unknown>,
    record: string | undefined,
    outer: ReadonlyMap<string, string>,
  ): void => {
    const start = (record === undefined ? undefined : outer.get(record)) ?? prefix;
    const open = record === undefined ? outer : new Map(outer).set(record, start);
    for (const [key, entry] of Object.entries(value)) {
      const path = start + key;
      const inner = record === undefined ? undefined : RECORDS.get(record)?.get(key);
      note(path, entry);
      if (Array.isArray(entry)) {
        for (const row of entry) {
          if (isRecord(row) && !isRef(row)) visit(`${path}[].`, row, inner, open);
          // Where the ground ends or a level starts says nothing about a reader.
          else if (typeof row !== "number") note(`${path}[]`, row);
        }
      } else if (isRecord(entry) && !isRef(entry)) {
        visit(`${path}.`, entry, inner, open);
      }
    }
  };

  for (const row of rows) {
    filled = new Set();
    if (isRecord(row)) visit("", row, record, new Map());
    for (const path of filled) {
      const member = members.get(path);
      if (member !== undefined) member.filledRows++;
    }
  }
  return members;
}

/** Judges each member, but not what lies inside one that already has a finding. */
function outermost(
  members: ReadonlyMap<string, MemberProfile>,
  judgeMember: (path: string, member: MemberProfile) => Finding | null,
): Finding[] {
  const findings: Finding[] = [];
  const found: string[] = [];
  for (const path of [...members.keys()].sort((a, b) => a.length - b.length)) {
    if (found.some((outer) => path.startsWith(`${outer}.`) || path.startsWith(`${outer}[]`))) {
      continue;
    }
    const member = members.get(path);
    const finding = member === undefined ? null : judgeMember(path, member);
    if (finding === null) continue;
    findings.push(finding);
    found.push(path);
  }
  return findings;
}

/** The members that a relation is read from. */
const RELATIONS = {
  sold: { members: ["shops", "lootLists"], pairs: soldPairs },
  dropped: { members: ["characters", "people", "lootLists"], pairs: droppedPairs },
  rewarded: { members: ["quests", "lootLists"], pairs: rewardedPairs },
  taught: { members: ["items", "characters", "people"], pairs: taughtPairs },
} as const satisfies Record<
  string,
  { members: readonly Member[]; pairs: (snapshot: Snapshot) => Iterable<string> }
>;

function compareRelations(current: Snapshot, baseline: Baseline | null): Finding[] {
  const findings: Finding[] = [];
  for (const [relation, { members, pairs }] of Object.entries(RELATIONS)) {
    if (members.some((member) => isGap(current, member))) continue;
    const now = new Set(pairs(current)).size;
    // A baseline of an older contract cannot be read, so the relation counts as new.
    const readable =
      baseline !== null &&
      members.every((member) => validateMember(member, baseline.get(member)).length === 0);
    if (!readable) {
      if (now === 0) {
        findings.push({
          rule: `compare noRelation ${relation}`,
          subject: relation,
          message: `the snapshot holds nothing that is ${relation}`,
        });
      }
      continue;
    }
    // The members that this relation reads passed their schema.
    const previous = new Set(pairs(Object.fromEntries(baseline) as unknown as Snapshot)).size;
    if (now * 2 < previous) {
      findings.push({
        rule: `compare lostRelation ${relation}`,
        subject: `${previous} ${now}`,
        message: `${relation} had ${previous} links and now has ${now}`,
      });
    }
  }
  return findings;
}

function* soldPairs(snapshot: Snapshot): Iterable<string> {
  const itemsOf = listItems(snapshot);
  for (const shop of snapshot.shops) {
    for (const stock of shop.stock) yield* links(shop.id, itemsOf, stock.lists, stock.items);
  }
}

function* droppedPairs(snapshot: Snapshot): Iterable<string> {
  const itemsOf = listItems(snapshot);
  for (const { id, facts } of [...snapshot.characters, ...snapshot.people]) {
    yield* links(id, itemsOf, facts.lootLists, facts.items);
  }
}

function* rewardedPairs(snapshot: Snapshot): Iterable<string> {
  for (const quest of snapshot.quests) {
    for (const { rewards } of quest.rewardSets) {
      for (const { items } of rewards) {
        for (const { ref } of items) yield `${quest.id}\n${ref.id}`;
      }
    }
  }
}

function* taughtPairs(snapshot: Snapshot): Iterable<string> {
  for (const item of snapshot.items) {
    if (item.teachesRecipe !== null) yield `${item.id}\n${item.teachesRecipe.id}`;
  }
  for (const { id, facts } of [...snapshot.characters, ...snapshot.people]) {
    for (const stat of facts.teachesStats) yield `${id}\n${stat.id}`;
  }
}

type ItemsOfList = (list: Ref) => ReadonlySet<string>;

function* links(
  source: string,
  itemsOf: ItemsOfList,
  lists: readonly CountedRef[],
  items: readonly CountedRef[],
): Iterable<string> {
  for (const { ref } of items) yield `${source}\n${ref.id}`;
  for (const { ref } of lists) for (const item of itemsOf(ref)) yield `${source}\n${item}`;
}

/** Every item a loot list names, at any level. */
function listItems(snapshot: Snapshot): ItemsOfList {
  const lists = new Map(snapshot.lootLists.map((list) => [list.id, list]));
  const known = new Map<string, ReadonlySet<string>>();
  return (root) => {
    const cached = known.get(root.id);
    if (cached !== undefined) return cached;
    const items = new Set<string>();
    const seen = new Set<string>();
    const visitList = (id: string): void => {
      if (seen.has(id)) return;
      seen.add(id);
      for (const group of lists.get(id)?.groups ?? []) group.entries.forEach(visitEntry);
    };
    const visitEntry = (entry: LootEntry): void => {
      if (entry.item !== null) items.add(entry.item.id);
      if (entry.list !== null) visitList(entry.list.id);
      for (const group of entry.groups) group.entries.forEach(visitEntry);
    };
    visitList(root.id);
    known.set(root.id, items);
    return items;
  };
}

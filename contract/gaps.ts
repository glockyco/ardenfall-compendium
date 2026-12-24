import marked from "./generated/null-only-for-gaps.json";
import schema from "./generated/snapshot.schema.json";
import type { Gap, Snapshot } from "./generated/snapshot.ts";

type Shape =
  | { readonly $ref: string }
  | { readonly type: "array"; readonly items: Shape }
  | { readonly anyOf: readonly Shape[] }
  | { readonly type: string };

const DEFINITIONS = schema.$defs as Readonly<
  Record<string, { readonly properties?: Readonly<Record<string, Shape>> }>
>;
const NULL_ONLY_FOR_GAPS: Readonly<Record<string, readonly string[]>> = marked;
const SHOWN_ISSUES = 20;

/**
 * Checks the gaps of a snapshot against its rows. It expects files that keep to the schema.
 *
 * - A gap names a member of the contract, and in a record one that can be null.
 * - A member with a gap is empty as a file and null in every row. A value there contradicts the gap.
 * - A member that is null only for a gap is null nowhere else, so that a game which has the value can't
 *   lose it unnoticed.
 */
export function gapIssues(members: ReadonlyMap<string, unknown>): string[] {
  const gaps = (members.get("gaps") ?? []) as readonly Gap[];
  const issues: string[] = [];
  const named = new Set<string>();
  for (const { record, member } of gaps) {
    const name = `${record}.${member}`;
    const shape = DEFINITIONS[record]?.properties?.[member];
    if (shape === undefined) issues.push(`gaps: the contract has no ${name}`);
    else if (
      record === "Snapshot" ? !("type" in shape && shape.type === "array") : !canBeNull(shape)
    )
      issues.push(`gaps: ${name} cannot be a gap`);
    if (named.has(name)) issues.push(`gaps: ${name} is there twice`);
    named.add(name);
  }

  const wrong = new Map<string, { path: string; count: number }>();
  const report = (issue: string, path: string) => {
    const known = wrong.get(issue);
    if (known === undefined) wrong.set(issue, { path, count: 1 });
    else known.count++;
  };
  const visit = (value: unknown, shape: Shape, path: string): void => {
    if (value === null || value === undefined) return;
    if ("anyOf" in shape) {
      // The other side of every `anyOf` is null.
      visit(value, shape.anyOf[0]!, path);
    } else if ("items" in shape) {
      // Numbers and words hold no members, and the ground has millions of them.
      if ("$ref" in shape.items) {
        for (const [index, entry] of (value as readonly { readonly id?: string }[]).entries())
          visit(entry, shape.items, `${path}[${entry.id ?? index}]`);
      }
    } else if ("$ref" in shape) {
      const record = shape.$ref.slice(shape.$ref.lastIndexOf("/") + 1);
      for (const [member, inner] of Object.entries(DEFINITIONS[record]?.properties ?? {})) {
        const entry = (value as Readonly<Record<string, unknown>>)[member];
        const name = `${record}.${member}`;
        if (named.has(name)) {
          if (entry !== null)
            report(`${name} has a value, but the gaps name it`, `${path}.${member}`);
        } else if (entry === null) {
          if (NULL_ONLY_FOR_GAPS[record]?.includes(member))
            report(`${name} is null, but no gap names it`, `${path}.${member}`);
        } else visit(entry, inner, `${path}.${member}`);
      }
    }
  };
  for (const [member, shape] of Object.entries(DEFINITIONS.Snapshot!.properties!)) {
    const value = members.get(member);
    if (named.has(`Snapshot.${member}`)) {
      if (!Array.isArray(value) || value.length > 0)
        report(`Snapshot.${member} has rows, but the gaps name it`, member);
    } else visit(value, shape, member);
  }

  for (const [issue, { path, count }] of [...wrong].slice(0, SHOWN_ISSUES))
    issues.push(`${issue}: ${path}${count > 1 ? ` and ${count - 1} more` : ""}`);
  return issues;
}

/**
 * The snapshot, in which reading a whole member that is a gap throws. Whoever reads one has to ask `isGap`
 * first and say something else than "there are none".
 */
export function refuseGaps(snapshot: Snapshot): Snapshot {
  const refusing = { ...snapshot };
  for (const { record, member, reason } of snapshot.gaps) {
    if (record !== "Snapshot") continue;
    Object.defineProperty(refusing, member, {
      enumerable: false,
      get: () => {
        throw new Error(`This game's snapshot has no ${member} (${reason}).`);
      },
    });
  }
  return refusing;
}

/** Whether the snapshot has a gap for a whole member. */
export function isGap(snapshot: Snapshot, member: keyof Snapshot): boolean {
  return snapshot.gaps.some((gap) => gap.record === "Snapshot" && gap.member === member);
}

function canBeNull(shape: Shape): boolean {
  return "anyOf" in shape;
}

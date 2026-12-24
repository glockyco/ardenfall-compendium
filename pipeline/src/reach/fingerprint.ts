import { createHash } from "node:crypto";
import type { Check, EntryArea, Kind, Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot, RowOf } from "../snapshot/load.ts";

/** The rows of the scenes that a player can stand in front of. */
export const PLAYABLE_KINDS = [
  "container",
  "door",
  "encounter",
  "person",
  "placedItem",
  "plant",
  "spawner",
] as const satisfies readonly Kind[];
export type PlayableKind = (typeof PLAYABLE_KINDS)[number];

/** What decides where a row is and when, so that the same words mean the same situation. */
export function fingerprintOf(
  loaded: LoadedSnapshot,
  kind: PlayableKind,
  row: RowOf<PlayableKind>,
): string {
  const { map, cell, x, y, z } = row.position;
  return createHash("sha256")
    .update(
      JSON.stringify([
        map.id,
        cell?.id ?? null,
        [x, y, z].map((metres) => Math.round(metres * 100)),
        "lock" in row ? row.lock : null,
        "lockedDuring" in row ? row.lockedDuring : null,
        "scenes" in row ? row.scenes.map(({ conditions }) => conditions.map(plain)) : null,
        presenceOf(loaded, kind, row, new Set()),
      ]),
    )
    .digest("hex")
    .slice(0, 16);
}

/** What an area on the ground does, its shape, and when it is there. */
export function describeArea(
  loaded: LoadedSnapshot,
  area: EntryArea,
): Readonly<Record<"shape" | "effects" | "presence", string>> {
  const { shapes, effects, graph } = area;
  return {
    shape: JSON.stringify(shapes),
    effects: JSON.stringify([
      questsOf(loaded, graph === null ? [] : [graph.id]),
      effects.map(({ kind, on, when, after, targets, subjects, text }) => {
        const checks = when === null ? null : [plain(when), questsOf(loaded, namedQuests(when))];
        return [kind, on, checks, after, targets, subjects, text];
      }),
    ]),
    presence: JSON.stringify(presenceOf(loaded, "entryArea", area, new Set())),
  };
}

/** What is known about when an object is there: its state at the start and each switch that names it. */
function presenceOf(
  loaded: LoadedSnapshot,
  kind: Kind,
  row: { readonly id: string; readonly position: Position; readonly presentAtStart?: boolean },
  outer: ReadonlySet<string>,
): unknown {
  const isNamed = (refs: readonly { readonly kind: Kind; readonly id: string }[]) =>
    refs.some((ref) => ref.kind === kind && ref.id === row.id);
  return [
    row.presentAtStart ?? true,
    loaded.snapshot.switches
      .filter(
        ({ id, turnsOn, turnsOff }) => !outer.has(id) && (isNamed(turnsOn) || isNamed(turnsOff)),
      )
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((by) => [
        by.id,
        isNamed(by.turnsOn),
        by.when === null ? null : [plain(by.when), questsOf(loaded, namedQuests(by.when))],
        presenceOf(loaded, "switch", by, new Set([...outer, by.id])),
      ]),
  ];
}

/** A check without the class it was read from, which says how the mod reads it and not what it asks. */
function plain({ gameClass: _, checks, comparedWith, ...asked }: Check): unknown {
  return [asked, comparedWith, checks.map(plain)];
}

function namedQuests({ questPart, checks }: Check): string[] {
  return [...(questPart === null ? [] : [questPart.quest.id]), ...checks.flatMap(namedQuests)];
}

/** A quest that an update switches off takes everything with it that waits for it. */
function questsOf({ rows }: LoadedSnapshot, ids: readonly string[]): unknown {
  return [...new Set(ids)].map((id) => [id, rows.quest.get(id)?.disabled ?? null]);
}

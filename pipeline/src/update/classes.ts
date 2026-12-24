import type { Position } from "../../../contract/generated/snapshot.ts";
import type { Evidence } from "../reach/evidence.ts";
import { PLAYABLE_KINDS } from "../reach/fingerprint.ts";
import { byClass, type Reach } from "../reach/reach.ts";
import type { Finding } from "../snapshot/findings.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { shownItemName } from "../rules/names.ts";
import { nameOf } from "../snapshot/names.ts";
import { whereIs } from "./where.ts";

export interface Judged {
  readonly loaded: LoadedSnapshot;
  readonly evidence: Evidence;
}

/** What the kinds are called, for one and for several. */
const WORDS = {
  item: ["item", "items"],
  quest: ["quest", "quests"],
  recipe: ["recipe", "recipes"],
  spell: ["spell", "spells"],
  shop: ["shop", "shops"],
  container: ["container", "containers"],
  door: ["door", "doors"],
  encounter: ["random encounter", "random encounters"],
  person: ["person", "people"],
  placedItem: ["lying item", "lying items"],
  plant: ["plant", "plants"],
  spawner: ["spawner", "spawners"],
  place: ["place", "places"],
  interior: ["interior", "interiors"],
} as const;

interface Thing {
  readonly kind: keyof typeof WORDS;
  readonly id: string;
  readonly name: string | null;
  readonly position: Position | null;
  readonly reach: Reach;
}

/** Everything that gets a class, by its kind and id. */
function thingsOf({ loaded, evidence }: Judged): Map<string, Thing> {
  const { snapshot, rows } = loaded;
  const things = new Map<string, Thing>();
  const add = (
    kind: Thing["kind"],
    row: { readonly id: string },
    reach: Reach | null,
    position: Position | null = null,
    name: string | null = nameOf(row),
  ): void => {
    if (reach !== null)
      things.set(`${kind} ${row.id}`, { kind, id: row.id, name, position, reach });
  };
  for (const row of snapshot.items)
    add("item", row, evidence.item(row.id), null, shownItemName(rows, row));
  for (const row of snapshot.quests) add("quest", row, evidence.quest(row.id));
  for (const row of snapshot.recipes) add("recipe", row, evidence.recipe(row.id));
  for (const row of snapshot.spells) add("spell", row, evidence.spell(row.id));
  for (const row of snapshot.shops) add("shop", row, evidence.shop(row.id), null, row.assetName);
  for (const kind of PLAYABLE_KINDS) {
    for (const row of rows[kind].values()) {
      const item = "item" in row && row.item !== null ? rows.item.get(row.item.id) : undefined;
      const reach = kind === "person" ? evidence.person(row.id) : evidence.of(kind, row.id);
      add(
        kind,
        row,
        reach,
        row.position,
        item === undefined ? nameOf(row) : shownItemName(rows, item),
      );
    }
  }
  const outside = snapshot.maps.find(({ doorName }) => doorName !== null)?.id ?? "";
  for (const place of snapshot.places) {
    const { position, volumes } = place;
    const [box] = volumes;
    if (box === undefined) continue;
    const middle = position ?? { x: box.centerX, y: box.centerY, z: box.centerZ };
    const cell = rows.cell.get(position?.cell?.id ?? "");
    add("place", place, evidence.place(place, middle, cell, position?.map.id ?? outside), position);
  }
  for (const cell of snapshot.cells)
    if (cell.map.id !== outside) add("interior", cell, evidence.cell(cell));
  return things;
}

const SHOWN = 6;

/**
 * What changed its class, came with a way to it or lost one by being removed. What has one cause makes one
 * finding, because a person decides on the cause. A new row that nobody gets to needs no decision.
 */
export function changedClasses(before: Judged, after: Judged): Finding[] {
  const [old, now] = [thingsOf(before), thingsOf(after)];
  const groups = new Map<string, { readonly words: string; readonly things: Thing[] }>();
  const add = (thing: Thing, change: string, words: string): void => {
    const key = `${thing.kind} ${change}\n${words}`;
    const known = groups.get(key);
    if (known === undefined) groups.set(key, { words, things: [thing] });
    else known.things.push(thing);
  };
  for (const [key, thing] of now) {
    const was = old.get(key)?.reach;
    const { kind } = thing.reach;
    if (was === undefined) {
      if (kind === "reachable") add(thing, "new", "New and reachable.");
    } else if (was.kind !== kind)
      add(thing, `${was.kind} ${kind}`, `${said(was, "before")} ${said(thing.reach, "now")}`);
  }
  for (const [key, thing] of old)
    if (thing.reach.kind === "reachable" && !now.has(key))
      add(thing, "gone", "Reachable before and gone from the game.");

  return [...groups].map(([key, { words, things }]): Finding => {
    const [head = ""] = key.split("\n");
    const names = [...Map.groupBy(things, ({ name, id }) => name ?? id)]
      .sort(([, a], [, b]) => b.length - a.length)
      .map(([name, same]) => (same.length === 1 ? name : `${name} (${same.length})`));
    const rest = names.length - SHOWN;
    const listed = `${names.slice(0, SHOWN).join(", ")}${rest > 0 ? ` and ${rest} more` : ""}`;
    const position = things.find((thing) => thing.position !== null)?.position ?? null;
    const word = WORDS[things[0]?.kind ?? "item"][things.length === 1 ? 0 : 1];
    const { loaded } = head.endsWith("gone") ? before : after;
    const first = position === null ? "" : ` The first is ${whereIs(loaded, position)}.`;
    return {
      rule: `update class ${head}`,
      subject: `${words}\n${things
        .map(({ id }) => id)
        .sort()
        .join("\n")}`,
      message: `${things.length} ${word}. ${words} ${listed}.${first}`,
    };
  });
}

function said(reach: Reach, when: "before" | "now"): string {
  return byClass(reach, {
    reachable: () => `Reachable ${when}.`,
    unconfirmed: (gap) => `Unconfirmed ${when}: ${gap}`,
    unavailable: ({ reason }) => `Unavailable ${when}: ${reason}`,
  });
}

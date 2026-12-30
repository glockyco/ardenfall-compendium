import type { AreaShape, Door, EntryArea } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Checks } from "./checks.ts";
import { touchedAt, type Zone } from "./playable.ts";
import type { Presences } from "./presence.ts";
import { cut, type Need, NOTHING, unread } from "./solver.ts";
import { type Block, boxBlock, shapeBlock } from "./shapes.ts";

/** In metres around a door that doesn't stand upright, so that nobody walks past it. */
const DOORWAY = 1.2;
/** The mesh can run past the end of a door, where the frame or the wall stands. In metres. */
const FRAME = 0.5;
/** A lower one lies in the ground, such as a hatch. In metres. */
const UPRIGHT = 1;

/** Whether a door is closed for a player, now or at some hours. */
export const canBeClosed = ({ lock, lockedDuring }: Door): boolean =>
  // `Door` locks what a conversation opens, even if the lock says otherwise.
  lockedDuring !== null || lock.state !== "Unlocked" || lock.dialogue !== null;

/**
 * The areas that end the game or move the player, and the doors that can be locked, by the map they lie on.
 *
 * An area that always moves the player can't be crossed, and neither can one that can end the game. One that
 * moves the player only at some time, such as in a scene of a quest, leaves the ground open the rest of the
 * time, so it proves nothing. The mesh runs through doors, so each one that can be closed gets a place of its
 * own on it.
 */
export function zonesOf(
  loaded: LoadedSnapshot,
  checks: Checks,
  presences: Presences,
  lockOf: (door: Door) => Need,
): Map<string, Zone[]> {
  const { snapshot, rows } = loaded;
  const firm: [string, Zone][] = [];
  const others: [string, Zone][] = [];
  const sometimes = loaded.rules.onlyProven
    ? unread("An area on the way can move the player elsewhere.")
    : NOTHING;
  for (const area of snapshot.entryAreas) {
    const { id, shapes } = area;
    const acting = effectOf(area, rows, checks, presences, "enter");
    const leaving = effectOf(area, rows, checks, presences, "leave");
    if (acting === null && leaving === null) continue;
    for (const shape of shapes) {
      const block = shapeBlock(shape);
      const passing = (effect: typeof acting) =>
        effect === null ? NOTHING : effect === "sometimes" ? sometimes : cut(effect.behind, id);
      // Whoever is only sent away on leaving can be inside.
      const inside =
        acting === null || acting === "sometimes" ? null : { reason: acting.inside, by: id };
      const zone = { block, enter: passing(acting), leave: passing(leaving), inside, door: null };
      (inside === null ? others : firm).push([shape.position.map.id, zone]);
    }
  }
  const touched = touchedAt(loaded);
  for (const door of snapshot.doors) {
    // A passage to another area has its lock itself.
    if (door.portal !== null || !canBeClosed(door)) continue;
    const { position } = door;
    others.push([
      position.map.id,
      {
        block: doorwayOf(door, touched.get(position) ?? []),
        enter: NOTHING,
        leave: lockOf(door),
        inside: null,
        door,
      },
    ]);
  }
  const zones = new Map<string, Zone[]>();
  // Where two overlap, the first one keeps the ground.
  for (const [mapId, zone] of [...firm, ...others]) {
    const known = zones.get(mapId);
    if (known === undefined) zones.set(mapId, [zone]);
    else known.push(zone);
  }
  return zones;
}

/** The ground under a closed door, so thin that what lies before it and what lies behind it stay apart. */
function doorwayOf({ position }: Door, shapes: readonly AreaShape[]): Block {
  const panels = shapes.flatMap(({ kind, position: centre, width, height, depth }) => {
    if (kind === "sphere" || width === null || height === null || depth === null) return [];
    const block = boxBlock(centre, { width, height, depth });
    if (block.high - block.low < UPRIGHT) return [];
    const longest = [width, height, depth]
      .map(({ x, z }) => ({ x, z, length: Math.hypot(x, z) }))
      .reduce((a, b) => (b.length > a.length ? b : a));
    return [{ block, longest }];
  });
  const [first, ...others] = panels;
  if (first === undefined) {
    return shapeBlock({
      kind: "sphere",
      position,
      radius: DOORWAY,
      width: null,
      height: null,
      depth: null,
      anyHeight: false,
    });
  }
  const { longest } = others.reduce((a, b) => (b.longest.length > a.longest.length ? b : a), first);
  const [x, z] = [longest.x / longest.length, longest.z / longest.length];
  const blocks = panels.map(({ block }) => block);
  const corners = blocks.flatMap(({ outline }) => outline);
  const along = rangeOf(corners.map((corner) => corner.x * x + corner.z * z));
  const across = rangeOf(corners.map((corner) => corner.z * x - corner.x * z));
  const height = rangeOf(blocks.flatMap(({ low, high }) => [low, high]));
  const width = along.size + 2 * FRAME;
  return boxBlock(
    {
      x: along.middle * x - across.middle * z,
      y: height.middle,
      z: along.middle * z + across.middle * x,
    },
    {
      width: { x: width * x, y: 0, z: width * z },
      height: { x: 0, y: height.size, z: 0 },
      depth: { x: -across.size * z, y: 0, z: across.size * x },
    },
  );
}

function rangeOf(values: readonly number[]): { readonly middle: number; readonly size: number } {
  const [least, most] = [Math.min(...values), Math.max(...values)];
  return { middle: (least + most) / 2, size: most - least };
}

/** What an area does to a player who walks in or out, in words. Null when it neither ends the game nor moves them. */
function effectOf(
  area: EntryArea,
  rows: LoadedSnapshot["rows"],
  checks: Checks,
  presences: Presences,
  moment: "enter" | "leave",
): { readonly inside: string; readonly behind: string } | "sometimes" | null {
  const { graph, effects } = area;
  const quest = graph?.kind === "dialogue" ? rows.dialogue.get(graph.id)?.quest?.id : graph?.id;
  const presence = presences.of("entryArea", area);
  if (rows.quest.get(quest ?? "")?.disabled || presence.need.kind === "cut") return null;
  const acting = effects.filter(
    ({ on, when }) =>
      (on === "leave") === (moment === "leave") && checks.ofAny(when).canHold !== "no",
  );
  const ending = acting.find(({ kind }) => kind === "endsGame");
  const moving = acting.filter(({ kind }) => kind === "movesPlayer");
  if (ending === undefined && moving.length === 0) return null;
  if (ending !== undefined)
    return { inside: "The game ends in this area.", behind: "It lies past the end of the game." };
  const isAlways = moving.some(
    ({ on, when, after }) =>
      on !== "firstEnter" &&
      after === null &&
      checks.ofAny(when).canFail === "no" &&
      presence.broughtBy === null &&
      presence.isLasting,
  );
  return isAlways
    ? {
        inside: "Whoever comes here is sent somewhere else.",
        behind: "An area on the way sends everyone somewhere else.",
      }
    : "sometimes";
}

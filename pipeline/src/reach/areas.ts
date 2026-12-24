import type { Door, EntryArea, Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Checks } from "./checks.ts";
import type { Zone } from "./playable.ts";
import type { Presences } from "./presence.ts";
import { cut, type Need, NOTHING, unread } from "./solver.ts";
import { shapeBlock } from "./shapes.ts";

/** In metres around the hinge or the middle of a door, so that nobody walks past it. */
const DOORWAY = 1.2;

/**
 * The areas that end the game or move the player, and the doors that can be locked, by the map they lie on.
 *
 * An area that always moves the player can't be crossed, and neither can one that can end the game. One that
 * moves the player only at some time, such as in a scene of a quest, leaves the ground open the rest of the
 * time, so it proves nothing. The mesh runs through doors, so each lock needs a place of its own on it.
 */
export function zonesOf(
  { snapshot, rows }: LoadedSnapshot,
  checks: Checks,
  presences: Presences,
  lockOf: (door: Door) => Need,
): Map<string, Zone[]> {
  const firm: [string, Zone][] = [];
  const others: [string, Zone][] = [];
  for (const area of snapshot.entryAreas) {
    const { id, shapes } = area;
    const acting = effectOf(area, rows, checks, presences, "enter");
    const leaving = effectOf(area, rows, checks, presences, "leave");
    if (acting === null && leaving === null) continue;
    for (const shape of shapes) {
      const block = shapeBlock(shape);
      const passing = (effect: typeof acting) =>
        effect === null
          ? NOTHING
          : effect === "sometimes"
            ? unread("An area on the way can move the player elsewhere.")
            : cut(effect.behind, id);
      // Whoever is only sent away on leaving can be inside.
      const inside =
        acting === null || acting === "sometimes" ? null : { reason: acting.inside, by: id };
      const zone = { block, enter: passing(acting), leave: passing(leaving), inside };
      (inside === null ? others : firm).push([shape.position.map.id, zone]);
    }
  }
  for (const door of snapshot.doors) {
    const leave = lockOf(door);
    // A passage to another area has its lock itself.
    if (door.portal !== null || leave === NOTHING) continue;
    const { position } = door;
    others.push([
      position.map.id,
      { block: around(position), enter: NOTHING, leave, inside: null },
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

function around(position: Position) {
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

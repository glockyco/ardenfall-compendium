import type { Position, Snapshot } from "../../../contract/generated/snapshot.ts";

/**
 * The developers copied some objects of quests with their ids into a room for tests. The game finds the copy that is
 * loaded, so a player only ever meets the one outside that room. The editor remembers where its author last saw it,
 * which can be the test room, and the snapshot takes the place from there. This gives a quest the other copy when no
 * passage leads into the room of the one that it names.
 */
export function withoutStrays(snapshot: Snapshot): Snapshot {
  // The accepted export of the Demo has no such list. This goes with `awaited.ts`.
  const things = "things" in snapshot ? snapshot.things : [];
  const interiors = new Set(snapshot.maps.flatMap(({ id, doorName }) => (doorName === null ? [id] : []))); // prettier-ignore
  const entered = new Set(snapshot.portals.map(({ position }) => position.cell?.id));
  const isShut = ({ map, cell }: Position) => interiors.has(map.id) && !entered.has(cell?.id);
  const isStray = (position: Position | null) => position !== null && isShut(position);
  const quests = snapshot.quests.map((quest) => {
    const strays = quest.objects.flatMap(({ places }) => places.filter(({ position }) => isStray(position))); // prettier-ignore
    if (strays.length === 0) return quest;
    const objects = quest.objects.map((object) => ({
      ...object,
      places: object.places.map((place) => {
        const { objectId, position } = place;
        if (objectId === null || !isStray(position)) return place;
        const other = things.find(
          (thing) => thing.id.startsWith(`${objectId}/`) && !isShut(thing.position),
        );
        return other === undefined ? place : { ...place, position: other.position };
      }),
    }));
    return { ...quest, objects };
  });
  return { ...snapshot, quests };
}

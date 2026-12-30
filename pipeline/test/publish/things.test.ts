import { Wording } from "../../src/publish/wording.ts";
import { describe, expect, test } from "bun:test";
import type { EntryArea, Snapshot } from "../../../contract/generated/snapshot.ts";
import { publishItems } from "../../src/publish/items.ts";
import { publishPlaces } from "../../src/publish/places.ts";
import { thingsOf } from "../../src/publish/things.ts";
import { NO_PLAYS } from "../../src/reach/plays.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { floors, item, snapshotOf } from "../snapshot/support.ts";
import { AS_IN_DEMO, ruled, at, container, placed, WORLD } from "./support.ts";

const zone = (gameClass: string, x: number, own: Partial<EntryArea> = {}): EntryArea => ({
  id: `${gameClass} ${x}`,
  hasSavedId: true,
  gameClass,
  position: at(x),
  presentAtStart: true,
  shapes: [],
  graph: null,
  node: null,
  effects: [],
  ...own,
});
/** The verdict for each thing, by its name and how far east it stands. */
function verdicts(own: Partial<Snapshot>): Record<string, string> {
  const loaded = indexSnapshot(
    snapshotOf({ ...WORLD, grounds: [floors("outside", [-10, -10, 10, 10])], ...own }),
  );
  const items = publishItems(ruled(loaded, AS_IN_DEMO), NO_PLAYS, new Wording(new Map()));
  const things = thingsOf(items, publishPlaces(items));
  return Object.fromEntries(
    things.map(({ name, spot, is, why }) => [`${name} ${spot.x}`, why === null ? is : `${is}. ${why}`]), // prettier-ignore
  );
}

describe("the list of things", () => {
  test("tells what lies on a page or holds nothing, and leaves open what stands there without a known way", () => {
    const found = verdicts({
      items: [item("ring", { name: "Ring" })],
      placedItems: [
        placed("ring", { id: "near", position: at(2) }),
        placed("ring", { id: "far", position: at(29) }),
        placed("ring", { id: "gone", position: at(28), presentAtStart: false }),
      ],
      doors: [],
      containers: [
        container("full", { name: "Chest", position: at(4), items: [{ ref: { kind: "item", id: "ring" }, count: 1 }] }), // prettier-ignore
        container("empty", { name: "Crate", position: at(6) }),
      ],
    });
    expect(found).toEqual({
      "Ring 2": "shown",
      "Ring 29": expect.stringMatching(/^open\. About 1\d m/),
      "Ring 28": expect.stringMatching(/^leftOut\. /),
      "Chest 4": "shown",
      "Crate 6": "leftOut. It holds nothing.",
    });
  });

  // The calculation doesn't swim, so a whirlpool far out has no known way and still has to be told of.
  test("leaves a zone open, whatever its class, unless it does nothing for a player or isn't there", () => {
    const found = verdicts({
      entryAreas: [
        zone("SpawningWhirlpool", 25),
        zone("NeverSeenBefore", 3),
        zone("WaterVolume", 4),
        zone("DamageTrigger", 5, { presentAtStart: false }),
      ],
    });
    expect(found["SpawningWhirlpool 25"]).toBe("open");
    expect(found["NeverSeenBefore 3"]).toBe("open");
    expect(found["WaterVolume 4"]).toStartWith("leftOut");
    expect(found["DamageTrigger 5"]).toStartWith("leftOut. It isn't there at the start");
  });
});

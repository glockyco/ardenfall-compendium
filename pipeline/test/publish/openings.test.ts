import { describe, expect, test } from "bun:test";
import type { Form, Habitat } from "../../src/publish/document.ts";
import { creatureOpening, personOpening } from "../../src/publish/openings.ts";
import { floors, itemRef, item } from "../snapshot/support.ts";
import { at, door, lock, placed, placePage, portal, village } from "./support.ts";

const lives = (name: string, members: Partial<Habitat> = {}) =>
  ({ place: { name, address: "x" }, conditions: [], most: 1, ...members }) as unknown as Habitat;
const NOBODY = { race: null, gender: null, age: null };

describe("the first sentence of a person", () => {
  test("says who it is, where and what for", () => {
    const ann = { name: "Ann", places: [lives("Westford")], forms: [] };
    expect(personOpening(ann, { ...NOBODY, race: "Hill Elf", age: "Old" }, ["Potions"], [])).toBe(
      "Ann is an old Hill Elf in Westford who sells potions.",
    );
    const quests = [{ quest: "Light the Lamp" }] as unknown as Parameters<typeof personOpening>[3];
    expect(personOpening(ann, NOBODY, [], quests)).toBe(
      'Ann is a person in Westford who starts the quest "Light the Lamp".',
    );
  });

  test("counts people who share a name", () => {
    const places = [lives("Westford", { most: 2 }), lives("Near Old Hut")];
    expect(personOpening({ name: "Villager", places, forms: [] }, NOBODY, [], [])).toBe(
      "3 people in Westford and near Old Hut are called Villager.",
    );
  });
});

describe("the first sentence of a creature", () => {
  const form = (level: number, health: number, damage: number, headDamage: number | null) =>
    ({ level, health, attacks: [{ damage, headDamage }] }) as unknown as Form;

  test("tells the range of all its forms and the hardest hit", () => {
    const places = ["Westford", "Farwatch", "Old Hut", "Lost Cellar"].map((name) => lives(name));
    const forms = [form(1, 40, 10, null), form(4, 1200, 20, 41)];
    expect(creatureOpening({ name: "Grey Wolf", places, forms }, false)).toBe(
      "The Grey Wolf lives in Westford, in Farwatch and 2 other places. It is level 1 to 4 with 40 to 1,200 health, and one hit does up to 41 damage.",
    );
  });

  test("says of those with next to no health that they die to one hit", () => {
    const places = [lives("Westford")];
    const frail = form(9, 1, 2, null);
    const opening = (forms: readonly Form[]) =>
      creatureOpening({ name: "Grey Wolf", places, forms }, false);
    expect(opening([frail])).toBe(
      "The Grey Wolf lives in Westford. It is level 9 and dies to one hit with any weapon. Its hardest hit does up to 2 damage.",
    );
    expect(opening([form(1, 40, 10, null), frail])).toBe(
      "The Grey Wolf lives in Westford. It is level 1 to 9 with 40 health, and one hit does up to 10 damage. Some have next to no health and die to one hit.",
    );
  });

  test("one that was placed by hand is in its spot, and one without attacks of its own has no hit", () => {
    const forms = [{ level: 2, health: 50, attacks: [] } as unknown as Form];
    const places = [lives("Westford")];
    expect(creatureOpening({ name: "Old Bear", places, forms }, true)).toBe(
      "The Old Bear is in Westford. It is level 2 with 50 health.",
    );
  });
});

describe("the first sentence of a place", () => {
  const region = village("Westmark", 0, {
    placeType: "Region",
    volumes: [{ centerX: 0, centerY: 0, centerZ: 0, sizeX: 8000, sizeY: 100, sizeZ: 8000 }],
  });
  const spot = (name: string, x: number) => village(name, x, { placeType: "Landmark" });

  test("names the region and the nearest town, and where that lies", () => {
    const places = [region, village("Westford"), village("Farwatch", 600), spot("Old Mill", 900)];
    const opening = (address: string) => placePage({ places }, address).opening;
    expect(opening("farwatch")).toBe("Farwatch is a town in Westmark, east of Westford.");
    expect(opening("old-mill")).toBe("Old Mill lies east of Farwatch in Westmark.");
    expect(opening("westford")).toBe("Westford is where a new character starts.");
  });

  test("a place within a town is in it", () => {
    const places = [region, village("Westford"), village("Farwatch", 600), spot("Old Mill", 620)];
    expect(placePage({ places }, "old-mill").opening).toBe("Old Mill is in Farwatch.");
    const aside = [...places.slice(0, 3), spot("Old Mill", 640)];
    expect(placePage({ places: aside }, "old-mill").opening).toBe(
      "Old Mill is in the east of Farwatch.",
    );
  });

  test("a place without a town or a region around it says nothing", () => {
    expect(placePage({ places: [spot("Old Mill", 900)] }, "old-mill").opening).toBeNull();
  });

  test("only a place right behind a passage names it", () => {
    const members = {
      places: [village("Westford"), village("Farwatch", 1060), spot("Old Mill", 2500)],
      grounds: [
        floors("outside", [-200, -200, 200, 200], [1000, -200, 3000, 200]),
        floors("inside", [-10, -10, 100, 10]),
      ],
      portals: [
        portal("in", at(10), "out"),
        portal("out", at(0, 0, "hut"), "in"),
        portal("back", at(5, 0, "hut"), "yard"),
        portal("yard", at(1060), "back"),
      ],
      doors: ["in", "out", "back", "yard"].map((id) =>
        door(id, { portal: { kind: "portal", id } }),
      ),
    };
    expect(placePage(members, "farwatch").opening).toBe(
      "Farwatch is a town east of Westford. A new character gets there through Old Hut.",
    );
    expect(placePage(members, "old-mill").opening).toBe("Old Mill lies east of Farwatch.");
  });

  test("an interior says where its entrance is and what opens it", () => {
    const members = {
      items: [item("key", { name: "Brass Key" })],
      placedItems: [placed("key")],
      portals: [portal("in", at(10), "out"), portal("out", at(0, 0, "hut"), "in")],
      doors: [
        door("in", {
          portal: { kind: "portal", id: "in" },
          lock: lock({ keys: [itemRef("key")] }),
        }),
        door("out", { portal: { kind: "portal", id: "out" } }),
      ],
    };
    expect(placePage(members, "old-hut").opening).toBe(
      "The entrance is in Westford. It is locked and opens with Brass Key or with a lockpick (Hard).",
    );
  });
});

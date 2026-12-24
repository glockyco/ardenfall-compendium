import { describe, expect, test } from "bun:test";
import type { Form, Habitat } from "../../src/publish/document.ts";
import { creatureOpening, personOpening } from "../../src/publish/openings.ts";
import { itemRef, item } from "../snapshot/support.ts";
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
  test("a village says how far it is from the start, and in which direction", () => {
    const places = [village("Westford"), village("Farwatch", 600)];
    expect(placePage({ places }, "farwatch").opening).toMatch(
      /^Farwatch lies \d+ m east of where a new character starts\.$/,
    );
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

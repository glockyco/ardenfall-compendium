import { describe, expect, test } from "bun:test";
import { duringQuest, momentCondition } from "../../src/publish/conditions.ts";
import type { Form, Habitat, Moment } from "../../src/publish/document.ts";
import { creatureOpening, personOpening, type Services } from "../../src/publish/openings.ts";
import { floors, itemRef, item } from "../snapshot/support.ts";
import { at, door, lock, placed, placePage, portal, village } from "./support.ts";
import { UNNAMED } from "../../src/publish/unnamed.ts";

const lives = (name: string, members: Partial<Habitat> = {}) =>
  ({ place: { name, address: "x" }, conditions: [], most: 1, ...members }) as unknown as Habitat;
const laterWith = (relation: Moment["relation"], clause: string | null) =>
  momentCondition("later", { relation, clause }, null, { ...UNNAMED, short: "Later" });
const NOBODY = { race: null, gender: null, age: null, housemates: [] };

describe("the first sentence of a person", () => {
  const ann = { name: "Ann", places: [lives("Westford")], forms: [] };
  const nothing: Services = {
    wares: [],
    limit: null,
    skills: [],
    services: [],
    quests: [],
    rides: [],
  };
  const starts = (quest: string, where = "Westford") => ({ quest, where });
  const to = (name: string) => ({ to: { name } }) as unknown as Services["rides"][number];
  const says = (services: Partial<Services>, places = ann.places) =>
    personOpening({ ...ann, places }, NOBODY, { ...nothing, ...services });

  test("says who someone is who does nothing for a player", () => {
    expect(personOpening(ann, { ...NOBODY, race: "Hill Elf", age: "Old" }, nothing)).toBe(
      "Ann is an old Hill Elf in Westford.",
    );
  });

  test("says what someone does, and the rest of a stock only when there is nothing else", () => {
    expect(says({ wares: ["Miscellaneous", "Potions"], quests: [starts("Light the Lamp")] })).toBe(
      'Ann sells potions in Westford and starts the quest "Light the Lamp".',
    );
    expect(says({ wares: ["Miscellaneous"] })).toBe("Ann sells miscellaneous items in Westford.");
    expect(says({ skills: ["Alchemy"], rides: [to("Farwatch"), to("Old Mill")] })).toBe(
      "Ann trains Alchemy in Westford and takes travelers to Farwatch and Old Mill.",
    );
    expect(says({ rides: [to("Farwatch")] })).toBe(
      "Ann takes travelers from Westford to Farwatch.",
    );
  });

  test("someone who moves to a shop trades there", () => {
    const later = laterWith("after", "you talk to them in Westford");
    const places = [lives("Westford"), lives("Near Old Hut", { conditions: [later] })];
    expect(says({ wares: ["Potions"] }, places)).toBe(
      "Ann sells potions near Old Hut after you talk to them in Westford.",
    );
  });

  test("someone whom quests bring to other spots is one person", () => {
    const later = laterWith("until", null);
    const places = [lives("Westford"), lives("Farwatch", { conditions: [later], most: 2 })];
    expect(says({}, places)).toBe("Ann is a person in Westford.");
  });

  test("counts people who share a name", () => {
    const places = [lives("Westford", { most: 2 }), lives("Near Old Hut")];
    expect(says({ wares: ["Food"] }, places)).toBe(
      "There are 3 people called Ann in Westford and near Old Hut. They sell food.",
    );
  });

  test("people who are only called by what they are have no name, but homes", () => {
    const guards = (most: number, housemates: string[][] = []) =>
      personOpening(
        { name: "Dock Guard", places: [lives("Westford", { most })], forms: [] },
        { ...NOBODY, race: "Hill Elf", housemates },
        nothing,
      );
    expect(guards(1)).toBe("The Dock Guard is a Hill Elf in Westford.");
    expect(guards(2, [["Ann"], ["Ben", "Cleo"]])).toBe(
      "The two people in Westford who are called Dock Guard have no name of their own. One lives with Ann and the other with Ben and Cleo.",
    );
    expect(guards(3, [["Ann"], ["Ben"]])).toBe(
      "The 3 people in Westford who are called Dock Guard have no name of their own. One lives with Ann and one with Ben.",
    );
    expect(guards(9)).toBe(
      "The 9 people in Westford who are called Dock Guard have no name of their own.",
    );
  });
});

describe("what the first sentence of a person promises", () => {
  const nothing: Services = {
    wares: [],
    limit: null,
    skills: [],
    services: [],
    quests: [],
    rides: [],
  };
  const says = (services: Partial<Services>, places = [lives("Westford")]) =>
    personOpening({ name: "Ann", places, forms: [] }, { ...NOBODY, gender: "Female" }, { ...nothing, ...services }); // prettier-ignore
  const during = duringQuest("Light the Lamp");

  test("a shop that opens for a quest only isn't promised to everyone", () => {
    const wares = ["Food", "Drinks"];
    expect(says({ wares, limit: during, skills: ["Alchemy"] })).toBe(
      'Ann trains Alchemy in Westford. She also sells food and drinks, but only during the quest "Light the Lamp".',
    );
    expect(says({ wares, limit: during })).toBe(
      'Ann sells food and drinks in Westford, but only during the quest "Light the Lamp".',
    );
  });

  test("what brings someone and opens the shop at once is said once", () => {
    const later = laterWith("until", 'the quest "Light the Lamp" is over');
    expect(
      says({ wares: ["Food"], limit: later }, [lives("Westford", { conditions: [later] })]),
    ).toBe(
      // prettier-ignore
      'Ann sells food in Westford, but not until the quest "Light the Lamp" is over.',
    );
  });

  test("a larger choice of goods says that there is more", () => {
    expect(says({ wares: ["Food", "Drinks", "Books"] })).toBe("Ann sells food, drinks and books in Westford."); // prettier-ignore
    expect(says({ wares: ["Food", "Drinks", "Books", "Keys"] })).toBe("Ann sells food, drinks, books and more in Westford."); // prettier-ignore
  });

  test("a quest belongs to one of several people who share a name", () => {
    const places = [lives("Westford", { most: 2 }), lives("East of Farwatch")];
    const quests = [{ quest: "Light the Lamp", where: "East of Farwatch" }];
    expect(says({ quests }, places)).toBe(
      'There are 3 people called Ann in Westford and east of Farwatch. One of them, east of Farwatch, starts the quest "Light the Lamp".',
    );
  });

  test("a healer without goods is there for their help", () => {
    const heals = { kind: "heal" as const, isEarned: false };
    const bed = { kind: "bed" as const, isEarned: false };
    expect(says({ services: [heals, bed] })).toBe("Ann heals you in Westford and rents you a bed."); // prettier-ignore
    // A new character is turned away, so the bed comes last and with its condition.
    const earned = { ...bed, isEarned: true };
    expect(says({ services: [earned], skills: ["Alchemy"] })).toBe(
      "Ann trains Alchemy in Westford and rents you a bed once she trusts you.",
    );
    expect(says({ services: [earned] })).toBe("Ann rents you a bed in Westford once she trusts you."); // prettier-ignore
  });
});

describe("the first sentence of a creature", () => {
  const form = (level: number, health: number, damage: number, headDamage: number | null) =>
    ({ level, health, attacks: [{ damage, headDamage }] }) as unknown as Form;

  test("tells the range of all its forms and the hardest hit, not counting the head", () => {
    const places = ["Westford", "Farwatch", "Old Hut", "Lost Cellar"].map((name) => lives(name));
    const forms = [form(1, 40, 10, null), form(4, 1200, 20, 41)];
    expect(creatureOpening({ name: "Grey Wolf", places, forms }, false)).toBe(
      "The Grey Wolf lives in Westford, in Farwatch, in Old Hut and in Lost Cellar. It is level 1 to 4 with 40 to 1,200 health, and one hit does up to 20 damage.",
    );
  });

  test("names the ground before an island in the sky", () => {
    const places = [lives("Floating island north of Westford"), lives("Farwatch")];
    expect(creatureOpening({ name: "Grey Wolf", places, forms: [] }, false)).toBe(
      "The Grey Wolf lives in Farwatch and on the floating island north of Westford.",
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
    expect(opening("farwatch")).toBe("Farwatch is a settlement in Westmark, east of Westford.");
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
      "Farwatch is a settlement east of Westford. You first get there through Old Hut.",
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
      "The entrance is in Westford. It is locked and opens with Brass Key or a lockpick (Hard).",
    );
  });
});

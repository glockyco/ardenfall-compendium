import { describe, expect, test } from "bun:test";
import { duringQuest, momentCondition } from "../../src/publish/conditions.ts";
import type { Habitat, Moment } from "../../src/publish/document.ts";
import {
  creatureOpening,
  personOpening,
  type Services,
  textOfOpening,
} from "../../src/publish/openings.ts";
import { floors, itemRef, item } from "../snapshot/support.ts";
import { at, door, lock, placed, placePage, portal, village } from "./support.ts";
import { UNNAMED } from "../../src/publish/unnamed.ts";

const lives = (name: string, members: Partial<Habitat> = {}) =>
  ({ place: { name, address: "x" }, conditions: [], most: 1, ...members }) as unknown as Habitat;
const laterWith = (relation: Moment["relation"], clause: string | null) =>
  momentCondition("later", { relation, clause, secret: null }, null, {
    ...UNNAMED,
    short: "Later",
  });
const NOBODY = { gender: null, housemates: [] };
const NOTHING: Services = {
  wares: [],
  shops: [],
  limit: null,
  skills: [],
  services: [],
  faction: null,
  quests: [],
  rides: [],
  hasHouse: false,
};

describe("the first sentence of a person", () => {
  const ann = { name: "Ann", places: [lives("Westford")] };
  const starts = (quest: string) => ({ quest, where: "Westford" });
  const to = (name: string) =>
    ({ to: { name }, conditions: [], refusal: null }) as unknown as Services["rides"][number];
  const says = (services: Partial<Services>, places = ann.places) =>
    textOfOpening(personOpening({ ...ann, places }, NOBODY, { ...NOTHING, ...services }));

  test("says what someone does, and the rest of a stock only when there is nothing else", () => {
    const starting = says({ wares: ["Miscellaneous", "Potions"], quests: [starts("Light the Lamp")] }); // prettier-ignore
    expect(starting).toMatch(/^Ann sells potions in Westford .*starts .*"Light the Lamp"/);
    expect(says({ wares: ["Miscellaneous"] })).toMatch(/^Ann sells miscellaneous .*in Westford\.$/);
    expect(says({ skills: ["Alchemy"], rides: [to("Farwatch"), to("Old Mill")] })).toMatch(
      /^Ann trains .*Alchemy in Westford .*to Farwatch and Old Mill\.$/,
    );
    expect(says({ rides: [to("Farwatch")] })).toMatch(/from Westford to Farwatch\.$/);
  });

  test("begins with what few people do, and only then with goods", () => {
    const repair = { kind: "repair" as const, from: null };
    expect(says({ wares: ["Jewelry"], services: [repair] })).toMatch(/^Ann repairs .* in Westford and sells jewelry\.$/); // prettier-ignore
    expect(says({ wares: ["Food"], rides: [to("Farwatch")] })).toMatch(/^Ann takes .* from Westford to Farwatch and sells food\.$/); // prettier-ignore
    expect(says({ wares: ["Food"], rides: [to("Farwatch"), to("Eastford")] })).toMatch(/ to Farwatch and Eastford, and sells food\.$/); // prettier-ignore
    expect(says({ hasHouse: true })).toMatch(/ house from Ann in Westford\.$/);
  });

  test("someone who moves to a shop trades there", () => {
    const later = laterWith("after", "you talk to them in Westford");
    const places = [lives("Westford"), lives("Near Old Hut", { conditions: [later] })];
    expect(says({ wares: ["Potions"] }, places)).toMatch(
      /^Ann sells potions near Old Hut .*you talk to them in Westford\.$/,
    );
  });

  test("someone whom quests bring to other spots is one person", () => {
    const later = laterWith("until", null);
    const places = [lives("Westford"), lives("Farwatch", { conditions: [later], most: 2 })];
    expect(says({}, places)).toMatch(/^You .*Ann in Westford\.$/);
  });

  test("counts people who share a name", () => {
    const places = [lives("Westford", { most: 2 }), lives("Near Old Hut")];
    expect(says({ wares: ["Food"] }, places)).toMatch(
      /3 people called Ann\..*in Westford and near Old Hut\. They sell food\.$/,
    );
  });

  test("people who are only called by what they are have no name, but homes", () => {
    const guards = (most: number, housemates: string[][] = []) =>
      textOfOpening(
        personOpening(
          { name: "Dock Guard", places: [lives("Westford", { most })] },
          { ...NOBODY, housemates },
          NOTHING,
        ),
      );
    expect(guards(1)).toContain("the Dock Guard in Westford");
    expect(guards(2, [["Ann"], ["Ben", "Cleo"]])).toMatch(
      /2 Dock Guards\..* One lives with Ann and the other with Ben and Cleo\.$/,
    );
    // Nothing is known of the third one.
    expect(guards(3, [["Ann"], ["Ben"]])).toMatch(/3 Dock Guards\..* with Ann and one with Ben\.$/);
    expect(guards(2, [["Ann"], ["Ann"]])).toMatch(/Both live with Ann\.$/);
    expect(guards(9)).not.toContain("live");
  });
});

describe("what the first sentence of a person promises", () => {
  const says = (services: Partial<Services>, places = [lives("Westford")]) =>
    textOfOpening(personOpening({ name: "Ann", places }, { ...NOBODY, gender: "Female" }, { ...NOTHING, ...services })); // prettier-ignore
  const during = duringQuest("Light the Lamp");

  test("a shop that opens for a quest only isn't promised to everyone", () => {
    const wares = ["Food", "Drinks"];
    // The limit holds for the shop alone.
    expect(says({ wares, limit: during, skills: ["Alchemy"] })).toMatch(
      /^Ann trains .*Alchemy in Westford\. She .*food and drinks, but only during .*"Light the Lamp"\.$/,
    );
    expect(says({ wares, limit: during })).toMatch(
      /food and drinks in Westford, but only during .*"Light the Lamp"\.$/,
    );
  });

  test("what brings someone and opens the shop at once is said once", () => {
    const later = laterWith("until", 'the quest "Light the Lamp" is over');
    const text = says({ wares: ["Food"], skills: ["Alchemy"], limit: later }, [lives("Westford", { conditions: [later] })]); // prettier-ignore
    expect(text.split('"Light the Lamp" is over')).toHaveLength(2);
  });

  test("a larger choice of goods says that there is more", () => {
    expect(says({ wares: ["Food", "Drinks", "Books"] })).toContain("food, drinks and books in");
    expect(says({ wares: ["Food", "Drinks", "Books", "Keys"] })).toContain("books and more in");
  });

  test("a quest belongs to one of several people who share a name", () => {
    const places = [lives("Westford", { most: 2 }), lives("East of Farwatch")];
    const quests = [{ quest: "Light the Lamp", where: "East of Farwatch" }];
    expect(says({ quests }, places)).toMatch(
      /3 people called Ann\..* One of them, east of Farwatch, starts .*"Light the Lamp"\.$/,
    );
  });

  test("a healer without goods is there for their help", () => {
    const heals = { kind: "heal" as const, from: null };
    const bed = { kind: "bed" as const, from: null };
    expect(says({ services: [heals, bed] })).toMatch(/^Ann heals you in Westford .*a bed\.$/);
    // A new character is turned away, so the bed comes last and with its condition.
    const earned = { ...bed, from: "Accepted" };
    expect(says({ services: [earned], faction: "Westford", skills: ["Alchemy"] })).toMatch(
      /Alchemy .*a bed if .*with Westford is Accepted or better\.$/,
    );
    expect(says({ services: [earned] })).toMatch(/a bed .*if .*with her is Accepted or better\.$/);
  });
});

describe("what an opening knows about itself", () => {
  const over = momentCondition("later", { relation: "until", clause: 'the quest "Light the Lamp" is over', secret: null }, null, { ...UNNAMED, short: "Later", quests: ["Light the Lamp"] }); // prettier-ignore
  const opens = (places: Habitat[], services: Partial<Services> = {}) =>
    personOpening({ name: "Ann", places }, NOBODY, { ...NOTHING, ...services }); // prettier-ignore

  test("who does nothing for a player is told by the place and the quest that brings them", () => {
    const opening = opens([lives("Westford", { conditions: [over] })]);
    expect(opening).toMatchObject({
      first: expect.stringContaining("Ann in Westford"),
      others: [expect.stringContaining('the quest "Light the Lamp" is over')],
      place: { name: "Westford" },
      quests: ["Light the Lamp"],
      tells: [over.text],
    });
  });

  test("a merchant who moves is told by the shop, and one beside other spots by the place itself", () => {
    const later = laterWith("after", "you talk to them in Westford");
    const moving = [lives("Westford"), lives("Farwatch", { conditions: [later] })];
    expect(opens(moving, { wares: ["Food"] })).toMatchObject({
      place: { name: "Farwatch" },
      tells: [later.text],
    });
    expect(opens([lives("Near Old Hut"), lives("Farwatch")]).place?.name).toBe("Farwatch");
  });

  test("the start of a quest is one that it names", () => {
    const quests = [{ quest: "Light the Lamp", where: "Westford" }];
    expect(opens([lives("Westford")], { quests }).quests).toEqual(["Light the Lamp"]);
  });
});

describe("the first sentence of a creature", () => {
  test("names the ground before an island in the sky", () => {
    const places = [lives("Floating island north of Westford"), lives("Farwatch")];
    expect(creatureOpening({ name: "Grey Wolf", places }, false)).toMatch(
      /^The Grey Wolf .*in Farwatch and on the floating island north of Westford\.$/,
    );
  });

  test("doesn't say of one that was placed by hand that it lives there", () => {
    const bear = { name: "Old Bear", places: [lives("Westford")] };
    expect(creatureOpening(bear, true)).toContain("in Westford");
    expect(creatureOpening(bear, true)).not.toContain("lives");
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
    expect(opening("farwatch")).toMatch(/settlement in Westmark, east of Westford\.$/);
    expect(opening("old-mill")).toMatch(/east of Farwatch in Westmark\.$/);
    expect(opening("westford")).toMatch(/new character starts\.$/);
    const line = (address: string) => placePage({ places }, address).whereabouts;
    expect(line("farwatch")).toBe("Settlement in Westmark, east of Westford");
    expect(line("old-mill")).toBe("East of Farwatch, in Westmark");
  });

  test("a place within a town is in it", () => {
    const places = [region, village("Westford"), village("Farwatch", 600), spot("Old Mill", 620)];
    expect(placePage({ places }, "old-mill").opening).toMatch(/ in Farwatch\.$/);
    const aside = [...places.slice(0, 3), spot("Old Mill", 640)];
    expect(placePage({ places: aside }, "old-mill").opening).toMatch(/ in the east of Farwatch\.$/);
    expect(placePage({ places: aside }, "old-mill").whereabouts).toBe("In the east of Farwatch");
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
    expect(placePage(members, "farwatch").opening).toMatch(/through Old Hut\.$/);
    expect(placePage(members, "old-mill").opening).not.toContain("Old Hut");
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
    expect(placePage(members, "old-hut").opening).toMatch(
      /entrance .*in Westford\. .*locked \(Hard\)\. The Brass Key/,
    );
  });
});

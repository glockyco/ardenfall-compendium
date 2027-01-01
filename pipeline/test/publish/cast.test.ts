import { textOfOpening } from "../../src/publish/openings.ts";
import { describe, expect, test } from "bun:test";
import type {
  AreaShape,
  Attack,
  Character,
  Dialogue,
  Effect,
  Node,
  Check,
  Item,
  Position,
  Routine,
  Snapshot,
  Spell,
} from "../../../contract/generated/snapshot.ts";
import { staleMeetings } from "../../src/publish/days.ts";
import type { CreatureDocument, PersonDocument } from "../../src/publish/document.ts";
import { refusals } from "../../src/publish/refusals.ts";
import { ENFORCED, STRENGTHENED, WEAKENED } from "../../src/rules/starting-effects.ts";
import { inSteps } from "../../src/publish/trade.ts";
import {
  answer,
  character,
  check,
  entry,
  facts,
  floors,
  group,
  item,
  itemRef,
  list,
  listRef,
  quest,
  questObject,
  shop,
} from "../snapshot/support.ts";
import {
  action,
  applied,
  at,
  count,
  effect,
  encounter,
  equipment,
  part,
  person,
  placed,
  placePage,
  PLAYER,
  publishedSite,
  reply,
  spawner,
  startedQuest,
  wholeQuest,
  stat,
  STATS,
  talk,
  village,
} from "./support.ts";

const attack = (gameClass: string, members: Partial<Attack> = {}): Attack => ({
  assetName: gameClass,
  gameClass,
  chance: 1,
  damageMultiplier: 1,
  damageType: null,
  damageForm: "physical",
  pierceChance: 0,
  piercePercent: 0,
  stunChance: 0,
  range: 2,
  block: "everybody",
  canParry: true,
  hits: 1,
  shots: null,
  effects: [],
  ...members,
});

const wolf = (id: string, members: Partial<Character["facts"]>, carries: string[] = []) =>
  character(id, {
    facts: facts({ name: "Grey Wolf", maxHealth: 40, simpleDamage: 10, ...members }),
    carries: carries.map((one) => ({ item: itemRef(one), count: 1, durability: null })),
  });

const [[HOWL, PACK]] = Object.entries(STRENGTHENED) as [[string, string]];
const changing = (id: string, points: number[]): Effect => ({
  ...effect(id, false, ["ModStatEffect"]),
  statChanges: points.map((base) => ({
    stat: { kind: "stat", id: STATS[0]!.id },
    isFactor: false,
    amount: { slot: null, base, perLevel: 0, rounded: false },
  })),
});
const leaving = (id: string): Attack["effects"][number] => ({
  effect: { kind: "effect", id },
  level: { base: 1, perLevel: 0 },
  lifetime: { base: 5, perLevel: 0 },
  stacking: { type: "RefillLifetime", factor: 1, addedLevel: null, maxLevel: null },
});

const bringing = (id: string, characterId: string, level: number, x = 0) =>
  spawner(id, {
    position: at(x),
    level: { fromArea: false, offset: 0, fixed: level },
    stages: [
      {
        weight: null,
        during: null,
        size: null,
        spawns: [{ character: { kind: "character", id: characterId }, rule: null }],
      },
    ],
  });

function creature(members: Partial<Snapshot>): CreatureDocument {
  const found = publishedSite(members).cast.creatures.find(
    ({ address }) => address === "grey-wolf",
  );
  if (found === undefined) throw new Error("There is no grey wolf.");
  return found;
}

function personPage(members: Partial<Snapshot>, address: string): PersonDocument | undefined {
  return publishedSite(members).cast.people.find((one) => one.address === address);
}

describe("creatures", () => {
  const items = [item("fur", { name: "Fur" }), item("fang", { name: "Fang" })];

  test("a page has a form for each level at which a player meets one, and what only some leave", () => {
    const wolves = {
      items,
      characters: [wolf("young", {}, ["fur"]), wolf("old", { maxHealth: 90 }, ["fur", "fang"])],
      spawners: [bringing("a", "young", 1), bringing("b", "old", 4, 20)],
    };
    const { forms, drops } = creature(wolves);
    expect(forms.map(({ label, health }) => [label, health])).toEqual([
      ["Level 1", 40],
      ["Level 4", 90],
    ]);
    expect(drops.map(({ item: { name }, isSure }) => [name, isSure])).toEqual([
      ["Fang", false],
      ["Fur", true],
    ]);
    expect(refusals(publishedSite(wolves))).toEqual([]);
  });

  test("the journal's notes stand on the page of the creature, with the variants that count", () => {
    const parent = { kind: "character" as const, id: "young" };
    const of = (id: string, name: string) => character(id, { parent, facts: facts({ name }) });
    const members = {
      characters: [wolf("young", {}), of("dusk", "Dusk Wolf"), of("pup", "Wolf Pup")],
      spawners: [
        bringing("a", "young", 1),
        bringing("b", "dusk", 1, 20),
        bringing("c", "pup", 1, 40),
      ],
      knowledge: [
        {
          id: "wolves",
          name: "Grey Wolves",
          category: "Creatures",
          entries: ["They howl at the lamps. ", "They fear soap."],
          unlockedByDefeating: [parent],
          exceptDefeating: [{ kind: "character" as const, id: "pup" }],
          defeatsNeeded: 7,
        },
      ],
    };
    const { creatures } = publishedSite(members).cast;
    expect(creatures.map(({ name, notes }) => [name, notes?.others.map((one) => one.name)])).toEqual([
      ["Dusk Wolf", undefined],
      ["Grey Wolf", ["Dusk Wolf"]],
      ["Wolf Pup", undefined],
    ]); // prettier-ignore
    expect(creature(members).notes).toMatchObject({
      texts: ["They howl at the lamps.", "They fear soap."],
      kills: 7,
    });
  });

  test("its armor is told by the hits that lose half, each with its own rating", () => {
    const page = (physicalThreshold: number, magicThreshold: number, others = physicalThreshold) =>
      creature({
        characters: [
          wolf("young", { physicalThreshold, magicThreshold }),
          wolf("old", { physicalThreshold: others, magicThreshold }),
        ],
        spawners: [bringing("a", "young", 1), bringing("b", "old", 4)],
      }).armor;
    expect(page(0, 0)).toBeNull();
    expect(page(12, 0)).toMatch(/half\D*weapon\D*12\D*$/);
    expect(page(12, 0)).not.toContain("spell");
    expect(page(12, 5, 20)).toMatch(/half\D*weapon\D*12 to 20\D*spell\D*5\D*$/);
  });

  test("a weakness against a kind of weapon goes by the names of its weapons", () => {
    const blade = (id: string, name: string, parent: string) =>
      item(id, { name, parent: itemRef(parent) });
    const { forms } = creature({
      items: [
        item("base", { name: "Base", hidden: true }),
        blade("a", "Iron Dagger", "base"),
        blade("b", "Bone Dagger", "base"),
        blade("c", "Old Friend", "base"),
      ],
      placedItems: ["a", "b", "c"].map((id) => placed(id)),
      characters: [
        wolf("young", {
          resistances: [
            {
              damageType: null,
              damageForm: null,
              origin: null,
              onlyAgainst: { only: [itemRef("base")] },
              amount: -0.25,
            },
          ],
        }),
      ],
      spawners: [bringing("a", "young", 1)],
    });
    expect(forms[0]?.resistances).toEqual([{ against: "Daggers", share: -0.25 }]);
  });

  test("two forms at one level are told apart by what differs", () => {
    const { forms } = creature({
      characters: [wolf("young", {}), wolf("old", { maxHealth: 90 })],
      spawners: [bringing("a", "young", 1), bringing("b", "old", 1)],
    });
    expect(forms.map(({ label }) => label)).toEqual([
      expect.stringMatching(/40 health$/),
      expect.stringMatching(/90 health$/),
    ]);
  });

  test("forms that are equal to a player are one, and every other one has its own label", () => {
    const { forms } = creature({
      characters: [
        wolf("young", {}),
        wolf("twin", {}),
        wolf("old", { maxHealth: 90, simpleDamage: 20, experienceOnKill: 9 }),
        wolf("strong", { maxHealth: 90, simpleDamage: 20, experienceOnKill: 30 }),
      ],
      spawners: ["young", "twin", "old", "strong"].map((id) => bringing(`by ${id}`, id, 1)),
    });
    expect(forms.map(({ health, experience }) => [health, experience])).toEqual([
      [40, 0],
      [90, 9],
      [90, 30],
    ]);
    expect(new Set(forms.map(({ label }) => label)).size).toBe(3);
  });

  test("equal attacks are one row, and a taunt is none", () => {
    const shot = { volley: 1, apart: 0, volleys: 1, delay: 0, eachHurts: false };
    const ring = { volley: 13, apart: 27.6923, volleys: 2, delay: 1.4, eachHurts: false };
    const attacks = [
      attack("SimpleDamageAttack"),
      attack("SimpleDamageAttack", { hits: 3 }),
      attack("SimpleProjectileAttack", {
        damageMultiplier: 1.5,
        range: 20,
        hits: null,
        shots: shot,
      }),
      attack("SimpleProjectileAttack", {
        damageMultiplier: 1.5,
        range: 9,
        hits: null,
        shots: ring,
      }),
      attack("EmoteAttack", { damageMultiplier: null }),
      attack("LeapToPointAttack", { damageMultiplier: null, range: 9 }),
    ];
    const { forms } = creature({
      characters: [wolf("w", { attacks, damageMultiplier: 2 })],
      spawners: [bringing("a", "w", 1)],
    });
    expect(
      forms[0]?.attacks.map(({ kind, damage, hits, range }) => ({
        kind,
        damage,
        hits,
        range,
      })),
    ).toEqual([
      { kind: "Ranged", damage: 30, hits: { from: 1, to: 1 }, range: 20 },
      { kind: "Melee", damage: 20, hits: { from: 1, to: 3 }, range: null },
      { kind: "Leap", damage: null, hits: null, range: 9 },
    ]);
    expect(forms[0]?.attacks[0]?.shots).toEqual([
      { volley: 1, volleys: 1, isAround: false, eachHurts: false },
      { volley: 13, volleys: 2, isAround: true, eachHurts: false },
    ]);
  });

  test("a sleeper that wakes hurts everyone around it, and nobody can block that", () => {
    const wakingBlow = {
      radius: 3,
      wakesWithin: null,
      damageMultiplier: 1.5,
      damageForm: "physical",
      effects: [],
    };
    const { forms } = creature({
      characters: [wolf("w", { attacks: [attack("SimpleDamageAttack")], wakingBlow })],
      spawners: [bringing("a", "w", 1)],
    });
    expect(
      forms[0]?.attacks.map(({ kind, damage, range, block }) => [kind, damage, range, block]),
    ).toEqual([
      ["Waking", 15, 3, "nobody"],
      ["Melee", 10, null, "everybody"],
    ]);
  });

  test("an effect helps the side of the creature when it raises its stats", () => {
    const rows = [
      changing("Pep", [1, 2]),
      changing("Gloom", [1, -2]),
      effect("Itch", false, ["DamageEffect"]),
    ];
    const attacks = [
      attack("SimpleDamageAttack", { assetName: HOWL, effects: rows.map(({ id }) => leaving(id)) }),
    ];
    const { forms } = creature({
      effects: rows,
      characters: [wolf(PACK, { attacks })],
      spawners: [bringing("a", PACK, 1)],
    });
    expect(
      forms[0]?.attacks.flatMap(({ applies }) => applies.map(({ effect: name, helps }) => [name, helps])), // prettier-ignore
    ).toEqual([
      ["Pep", true],
      ["Gloom", false],
      ["Itch", false],
    ]);
  });

  test("an attack that strengthens others stands only where one of them is", () => {
    const howl = attack("AOEAttack", { assetName: HOWL, damageMultiplier: null, effects: [leaving("Pep")] }); // prettier-ignore
    const own = { effects: [changing("Pep", [1])], places: [village("Westford"), village("Eastford", 500)] }; // prettier-ignore
    const characters = [
      wolf("leader", { attacks: [attack("SimpleDamageAttack"), howl] }),
      wolf(PACK, { name: "Brown Wolf" }),
      {
        ...wolf("child", { name: "Small Wolf" }),
        parent: { kind: "character" as const, id: PACK },
      },
    ];
    const kinds = (follower: string, x: number) =>
      creature({
        ...own,
        characters,
        spawners: [bringing("a", "leader", 1), bringing("b", follower, 1, x)],
      }).forms.flatMap(({ attacks }) => attacks.map(({ kind }) => kind));
    expect(kinds(PACK, 5)).toEqual(["Melee", "Area"]);
    expect(kinds("child", 5)).toEqual(["Melee", "Area"]);
    expect(kinds(PACK, 500)).toEqual(["Melee"]);
    // Nobody knows for whom another one is.
    const strange = [wolf("leader", { attacks: [{ ...howl, assetName: "hum" }] })];
    expect(() => creature({ ...own, characters: strange, spawners: [bringing("a", "leader", 1)] })).toThrow("hum"); // prettier-ignore
  });

  test("what a spawner puts on a creature counts in its place and nowhere else", () => {
    const wakingBlow = { damageMultiplier: 2, damageForm: "physical", radius: 3, wakesWithin: 4, effects: [] }; // prettier-ignore
    const weak = {
      ...bringing("b", "w", 1, 500),
      additions: {
        outfit: null, lootLists: [], items: [], joinsFactions: [], dialogues: null,
        effects: [WEAKENED, ENFORCED].map((id) => ({
          ...applied(id, 50, -1),
          stacking: { type: "RefillLifetime", factor: null, addedLevel: 0, maxLevel: null },
        })),
      },
    }; // prettier-ignore
    const members = {
      effects: [
        { ...effect(WEAKENED), name: "Tired" },
        { ...effect(ENFORCED), name: "Bulky" },
      ],
      places: [village("Westford"), village("Eastford", 500)],
      characters: [wolf("w", { attacks: [attack("SimpleDamageAttack")], wakingBlow })],
      spawners: [bringing("a", "w", 1), weak],
    };
    const { forms, places } = creature(members);
    expect(
      forms.map(({ name, health, effects, attacks }) => [name, health, effects, attacks.map(({ damage }) => damage)]), // prettier-ignore
    ).toEqual([
      ["Grey Wolf", 40, [], [20, 10]],
      ["Enforced Grey Wolf", 40, ["Tired", "Bulky"], [7, 3.5]],
    ]);
    const [strong, tired] = forms.map(({ label }) => label);
    expect(strong).not.toBe(tired);
    expect(places.map(({ place, forms: own }) => [place.name, own])).toEqual([
      ["Eastford", [tired!]],
      ["Westford", [strong!]],
    ]);
    expect(placePage(members, "eastford").creatures.map((row) => row.forms)).toEqual([[tired!]]);
  });

  test("an attack that no rule knows stops the build", () => {
    const attacks = [attack("SomeNewAttack")];
    const members = {
      characters: [wolf("w", { attacks })],
      spawners: [bringing("a", "w", 1)],
    };
    expect(() => publishedSite(members)).toThrow("SomeNewAttack");
  });

  test("a drop has the chance of one kill, however rarely the creature is there", () => {
    const { drops, places } = creature({
      items,
      lootLists: [list("l", [group([entry({ item: itemRef("fang") }), entry({ weight: 3 })])])],
      characters: [wolf("w", { lootLists: [count(listRef("l"))] })],
      encounters: [encounter("w", 1)],
    });
    expect(places[0]?.chance).toMatchObject({ any: 0.5 });
    expect(drops[0]?.chance).toMatchObject({ any: 0.25 });
  });
});

describe("people", () => {
  test("a page tells what someone carries, and a quest only when it fails with their death", () => {
    const granny = {
      ...person("granny", "Granny"),
      carries: [{ item: itemRef("cup"), count: 1, durability: null }],
    };
    const required = (failsOnDeath: boolean) => ({
      who: {
        role: "questObject" as const,
        ref: { kind: "person" as const, id: "granny" },
        quest: null,
        questObject: 0,
        name: null,
      },
      failsOnDeath,
      alwaysTalks: false,
      needed: ["DuringQuest", "BeforeQuest"],
    });
    const page = (failsOnDeath: boolean) =>
      personPage(
        {
          items: [item("cup", { name: "Tin Cup" })],
          people: [granny],
          quests: [
            quest("q", {
              name: "Light the Lamp",
              startsByItself: true,
              requiredPeople: [required(failsOnDeath)],
            }),
          ],
        },
        "granny",
      );
    expect(page(true)?.losses).toEqual([{ quest: "Light the Lamp", stages: ["before", "during"] }]);
    expect(page(false)?.losses).toEqual([]);
    expect(page(false)?.carries.map(({ item: { name } }) => name)).toEqual(["Tin Cup"]);
    expect(page(false)?.canBePickpocketed).toBe(true);
  });

  test("people with a random name have no page, and rows about them no link", () => {
    const { cast, places } = publishedSite({ people: [person("p", "Bob", { randomName: true })] });
    expect(cast.people).toEqual([]);
    expect(places.documents.flatMap(({ people }) => people.map(({ page }) => page))).toEqual([
      null,
    ]);
  });

  test("the site leaves out whom nobody can meet", () => {
    const far = { ...person("p", "Olga"), position: at(0, 0, "cellar") };
    const { cast } = publishedSite({ people: [far, person("granny", "Granny")] });
    expect(cast.people.map(({ name }) => name)).toEqual(["Granny"]);
  });

  test("a merchant's page has the wares with their price", () => {
    const wares = shop("s", { items: [count(itemRef("cup"))] });
    const members: Partial<Snapshot> = {
      items: [item("cup", { name: "Tin Cup", value: 10 })],
      shops: [wares],
      people: [
        person("granny", "Granny", {
          shop: { kind: "shop", id: "s" },
          dialogues: [{ kind: "dialogue", id: "trade" }],
        }),
      ],
      dialogues: [talk("trade", [{ actions: [action("openShop")] }])],
    };
    expect(
      personPage(members, "granny")?.sells.map(({ item: { name }, price }) => [name, price]),
    ).toEqual([["Tin Cup", 25]]);
  });
});

describe("spells", () => {
  const spell = (id: string, name: string): Spell => ({
    id,
    assetName: id,
    name,
    icon: null,
    skill: null,
    illegal: false,
    tooltip: { text: "", values: null } as unknown as Spell["tooltip"],
    slots: [],
    casts: [],
  });
  const casting = (
    id: string,
    name: string,
    level: number,
    primary: string,
    secondary: string | null = null,
  ): Item =>
    item(id, {
      name,
      gameClass: "SlateSpellItemData",
      spell: {
        kind: "slate",
        primary: { ref: { kind: "spell", id: primary }, levels: [level, level] },
        secondary:
          secondary === null
            ? null
            : { ref: { kind: "spell", id: secondary }, levels: [level, level] },
        manaCost: 10 * level,
        cooldown: 0,
        slateType: "Scroll",
        minimumSkill: null,
      },
    });
  const spells = [spell("ball", "Ball of Light"), spell("ray", "Ball of Light"), spell("x", "Ray")];
  const tooltip = (id: string, ...lines: string[]) => answer(itemRef(id), "tooltip", [], lines);

  test("a page goes from weak to strong and names the easiest source", () => {
    const members = {
      spells,
      items: [
        casting("big", "Bright Scroll", 3, "ball"),
        casting("small", "Dim Scroll", 1, "ball"),
      ],
      placedItems: [placed("big"), placed("small")],
      gameAnswers: [
        tooltip("big", "<b>Primary:</b> Shines for 9 Seconds"),
        tooltip("small", "<b>Primary:</b> Shines for 3 Seconds"),
      ],
    };
    const site = publishedSite(members);
    expect(site.spells).toHaveLength(1);
    expect(
      site.spells[0]?.castings.map(({ item: { name }, effects, manaCost, slot, source }) => [
        name,
        effects.map(({ text }) => text),
        manaCost,
        slot,
        source?.kind,
      ]),
    ).toEqual([
      ["Dim Scroll", ["Shines for 3 seconds"], 10, null, "lying"],
      ["Bright Scroll", ["Shines for 9 seconds"], 30, null, "lying"],
    ]);
    expect(refusals(site)).toEqual([]);
  });

  test("a summoning spell calls the creature of its strength, and skill adds to it", () => {
    const leveled = (slot: number | null, base: number, perLevel: number) => ({ slot, base, perLevel, rounded: true }); // prettier-ignore
    const summon = (fromLevel: number, id: string, level: number) => ({
      fromLevel,
      character: { kind: "character" as const, id },
      level: leveled(null, level, 0),
      health: null,
    });
    const beast = (id: string, health: number) =>
      character(id, { facts: { ...facts({ name: "Moor Hound" }), humanoid: false, maxHealth: health, simpleDamage: 5, attacks: [attack("SimpleDamageAttack")] } }); // prettier-ignore
    const calling: Spell = {
      ...spell("call", "Call Hound"),
      skill: { kind: "stat", id: "stat calling" },
      slots: [{ slot: 0, name: "Level", scalesWithSkill: true }],
      casts: [
        {
          whenEquipped: true,
          whenQuickCast: true,
          action: {
            summons: [summon(1, "pup", 1), summon(6, "hound", 5)],
            effects: [],
            summonCount: leveled(1, 0, 1),
            lifetime: leveled(0, 0, 1),
          } as unknown as Spell["casts"][number]["action"],
        },
      ],
    };
    const [page] = publishedSite({
      stats: [...STATS, stat("calling", "Calling")],
      spells: [calling],
      characters: [beast("pup", 20), beast("hound", 50)],
      items: [
        casting("weak", "Dim Call Hound", 2, "call"),
        casting("strong", "Call Hound", 7, "call"),
      ],
      placedItems: [placed("weak"), placed("strong")],
    }).spells;
    // A hit of 5 does three times as much to another creature.
    // The weak spell reaches the hound at three times its strength, and the strong one at a little less than its own.
    expect(
      page?.castings.map(({ summons }) => [
        summons?.count,
        summons?.forms.map(({ from, level, health, hardestHit }) => [from.toFixed(2), level, health, hardestHit]), // prettier-ignore
      ]),
    ).toEqual([
      [
        2,
        [
          ["0.00", 1, 20, 15],
          ["3.00", 5, 50, 15],
        ],
      ],
      [
        7,
        [
          ["0.00", 1, 20, 15],
          ["0.86", 5, 50, 15],
        ],
      ],
    ]);
    // Outside of a fight its time runs at a quarter of the speed, and each hit takes 2 seconds of it.
    expect(page?.strength).toMatch(/4 times\D*2 seconds/);
  });

  test("a spell with the name of another one is called as its items call it", () => {
    const { spells: pages } = publishedSite({
      spells: [spell("hum", "Hum"), spell("back", "Hum")],
      items: [
        casting("a", "Slate of Humming", 1, "hum"),
        casting("b", "Slate of Return", 1, "back"),
      ],
      placedItems: [placed("a"), placed("b")],
    });
    expect(pages.map(({ address }) => address)).toEqual(["hum", "return"]);
  });

  test("both attacks of a stave with one name are one spell, with the lines of their button", () => {
    const { spells: pages } = publishedSite({
      spells,
      items: [casting("stave", "Stave of Light", 1, "ball", "ray")],
      placedItems: [placed("stave")],
      gameAnswers: [tooltip("stave", "<b>Primary:</b> Shines", "<b>Secondary:</b> Blinds")],
    });
    expect(
      pages.map(({ address, castings }) => [
        address,
        castings.map(({ slot, effects }) => [slot, effects.map(({ text }) => text)]),
      ]),
    ).toEqual([
      [
        "ball-of-light",
        [
          ["Primary", ["Shines"]],
          ["Secondary", ["Blinds"]],
        ],
      ],
    ]);
  });

  test("a stave with two spells has a page for each", () => {
    const { spells: pages } = publishedSite({
      spells,
      items: [casting("stave", "Stave of Light", 1, "ball", "x")],
      placedItems: [placed("stave")],
      gameAnswers: [tooltip("stave", "<b>Primary:</b> Shines", "<b>Secondary:</b> Blinds")],
    });
    expect(
      pages.map(({ address, castings }) => [address, castings[0]?.effects.map(({ text }) => text)]),
    ).toEqual([
      ["ball-of-light", ["Shines"]],
      ["ray", ["Blinds"]],
    ]);
  });

  test("a spell that only an item in the files casts keeps its page and says so", () => {
    const members = {
      spells,
      items: [casting("far", "Lost Scroll", 1, "x")],
      placedItems: [placed("far", { position: at(0, 0, "cellar") })],
    };
    expect(publishedSite(members).spells).toMatchObject([{ name: "Ray", obtainable: false }]);
  });

  test("a spell whose item doesn't name it is refused", () => {
    const site = publishedSite({
      spells,
      items: [casting("small", "Dim Scroll", 1, "ball")],
      placedItems: [placed("small")],
    });
    const documents = site.items.documents.map((document) => ({
      ...document,
      versions: document.versions.map((version) => ({
        ...version,
        facts: { ...version.facts, spells: [] },
      })),
    }));
    const spoiled = { ...site, items: { ...site.items, documents } };
    expect(refusals(spoiled).join()).toContain("doesn't name the spell");
  });
});

describe("someone whom a quest moves", () => {
  const flag = { kind: "quest" as const, id: "q" };
  const isMoved = check({
    kind: "questVariable",
    comparison: "EqualTo",
    name: "moved",
    value: "True",
    questPart: part("q"),
  });
  const hasTalked = check({
    kind: "questVariable",
    comparison: "EqualTo",
    name: "talked",
    value: "True",
    questPart: part("q"),
  });
  const set = (name: string) =>
    action("setQuestVariable", { name, value: "True", operation: "Set", questPart: part("q") });
  const trader = {
    role: "questObject" as const,
    ref: { kind: "person" as const, id: "bo" },
    quest: flag,
    questObject: 1,
    name: null,
  };
  const target = { ...part("q"), questObject: 2 };
  const camp = { who: null, position: at(600), objectId: null, objectName: null };
  const members = (shopNeeds: Check | null): Partial<Snapshot> => ({
    items: [item("cup", { name: "Tin Cup", value: 10 })],
    shops: [shop("s", { items: [count(itemRef("cup"))] })],
    places: [village("Westford"), village("Farwatch", 600)],
    people: [
      person("bo", "Trader Bo", {
        shop: { kind: "shop", id: "s" },
        dialogues: [
          { kind: "dialogue", id: "first" },
          { kind: "dialogue", id: "trade" },
        ],
      }),
    ],
    dialogues: [
      talk("first", [{ actions: [set("talked")] }]),
      talk("trade", [
        { replies: [reply("a", { condition: shopNeeds, actions: [action("openShop")] })] },
      ]),
    ],
    quests: [
      quest("q", {
        name: "bo moves",
        hiddenInJournal: true,
        startsByItself: true,
        objects: [questObject({ number: 2, places: [camp] })],
        variables: [
          { name: "talked", valueType: "Boolean", startValue: "False" },
          { name: "moved", valueType: "Boolean", startValue: "False" },
        ],
        graph: talk(
          "rules",
          [
            {
              condition: hasTalked,
              actions: [action("teleport", { who: trader, questPart: target })],
            },
            { actions: [set("moved")] },
          ],
          [{ from: 1, to: 2, port: null }],
        ).graph,
      }),
    ],
  });
  /** Where they trade, and whether something has to happen for it first. */
  const shopsIn = (needs: Check | null) =>
    publishedSite(members(needs)).places.documents.flatMap(({ name, shops }) =>
      shops.map(({ conditions }) => ({ name, conditions })),
    );

  test("sells only there when the trade waits for the move, and the page says what leads to it", () => {
    expect(shopsIn(isMoved)).toMatchObject([
      {
        name: "Farwatch",
        conditions: [
          { moment: { relation: "after", clause: expect.stringMatching(/talk.* in Westford$/) } },
        ],
      },
    ]);
    const site = publishedSite(members(isMoved));
    const sold = site.items.documents.flatMap(({ versions }) => versions[0]?.sources ?? []);
    expect(sold.map(({ place }) => place?.name)).toEqual(["Farwatch"]);
    expect(site.cast.people[0]?.places.map(({ place }) => place.name)).toEqual([
      "Farwatch",
      "Westford",
    ]);
    expect(
      site.cast.people[0]?.sells.map(({ conditions }) => conditions.map(({ kind }) => kind)),
    ).toEqual([[]]);
    expect(textOfOpening(site.cast.people[0]!.opening)).toMatch(
      /sells .* in Farwatch .*talk.* in Westford\.$/,
    );
    expect(refusals(site)).toEqual([]);
  });

  test("sells at the first spot when the trade doesn't wait for it", () => {
    expect(shopsIn(null)).toEqual([{ name: "Westford", conditions: [] }]);
    expect(shopsIn(hasTalked)).toMatchObject([
      {
        name: "Westford",
        conditions: [
          { moment: { relation: "once", clause: expect.stringContaining("Trader Bo") } },
        ],
      },
    ]);
  });
});

describe("the prices of a merchant", () => {
  const discount = (id: string, valueMultiplier: number, isForSales = false) => ({
    id,
    name: null,
    tradeMenuName: null,
    valueMultiplier,
    appliesToBuying: !isForSales,
    appliesToSelling: isForSales,
  });
  const ids = ["dearer", "stingy", "same", "elsewhere"];
  const changes = (isLater: boolean, name = "Trader Bo") => {
    const discounts = ids.map((id) => ({ kind: "tradeDiscount" as const, id }));
    const isOver = check({ kind: "questState", value: "succeeded", questPart: part("q") });
    const bo = person("bo", name, {
      shop: { kind: "shop", id: "s" },
      dialogues: [{ kind: "dialogue", id: "trade" }],
    });
    const switches = ids.map((id) =>
      action("switchDiscount", { value: "True", subjects: [{ kind: "tradeDiscount", id }] }),
    );
    return publishedSite({
      items: [item("cup", { name: "Tin Cup", value: 10 })],
      shops: [
        { ...shop("s", { items: [count(itemRef("cup"))] }), discounts: discounts.slice(0, 3) },
      ],
      tradeDiscounts: [
        discount("dearer", 1.2),
        discount("stingy", 0.8, true),
        discount("same", 1),
        discount("elsewhere", 0.5),
      ],
      people: [bo],
      quests: [wholeQuest("q", { name: "The Long Night" })],
      dialogues: [
        talk("trade", [
          { actions: [action("openShop")] },
          { entry: true, condition: isLater ? isOver : null, actions: switches },
        ]),
      ],
    }).cast.people[0]?.priceChanges;
  };

  test("change once a player has talked to them, and only by what their shop accepts", () => {
    expect(changes(false)?.map(({ text }) => text)).toEqual([
      expect.stringMatching(/^Trader Bo's prices rise by 20% .*talked/),
      expect.stringMatching(/^Trader Bo pays you 20% less .*talked/),
    ]);
  });

  test("of someone who is only called by what they do have an article", () => {
    expect(changes(false, "Dock Fisherman")?.[0]?.text).toStartWith("The Dock Fisherman's prices");
  });

  test("change after a quest only in the next talk", () => {
    expect(changes(true)?.[0]).toEqual({
      text: expect.stringMatching(/rise by 20% .*"The Long Night" is over.*talked.* again/),
      quest: "The Long Night",
    });
  });
});

test("two price changes after one quest are one sentence, and an opposite one stays apart", () => {
  const quest = "The Long Night";
  const over = `once the quest "${quest}" is over`;
  const talk = "you've talked to them again";
  const prices = (percent: number, isAbout: boolean) => ({ kind: "asks" as const, who: { name: "Bo", called: "Bo" }, percent, isAbout }); // prettier-ignore
  const first = [{ change: prices(11, true), when: over, quest, talk: null }];
  const then = (percent: number) => [
    { change: prices(percent, false), when: `${over} and ${talk}`, quest, talk },
  ];
  expect(inSteps(first, then(20))).toEqual([
    { text: expect.stringMatching(/rise by up to 11% .*another 20% .*talked/), quest },
  ]);
  expect(inSteps(first, then(-20)).map(({ text }) => text)).toEqual([
    expect.stringMatching(/rise by up to 11%/),
    expect.stringMatching(/fall by 20% .*talked/),
  ]);
});

test("a quest moves the prices of a merchant through a faction that the game hides", () => {
  /** `own` is what the quest makes the merchant think, beside what it does to the faction. */
  const belongs = (shownToPlayer: boolean, stops = false, own = 0) => {
    const isOver = check({ kind: "questState", value: "succeeded", questPart: part("q"), negated: true }); // prettier-ignore
    const guild = { kind: "faction" as const, id: "guild" };
    const paid = (amount: number, number: number) => ({
      number,
      name: null,
      given: "OnSuccess",
      enabledAtStart: true,
      rewards: [
        {
          gameClass: "FactionRepQuestReward",
          amount,
          amountName: null,
          faction: guild,
          questObject: null,
          items: [],
        },
      ],
    });
    return publishedSite({
      factions: [
        {
          id: "guild",
          name: "Guild",
          description: null,
          icon: null,
          membersAreAllies: true,
          hasReputation: true,
          shownToPlayer,
          stances: [],
        },
      ],
      items: [item("cup", { name: "Tin Cup", value: 10 })],
      shops: [shop("s", { items: [count(itemRef("cup"))] })],
      people: [
        person("bo", "Trader Bo", {
          shop: { kind: "shop", id: "s" },
          factions: [guild],
          dialogues: [{ kind: "dialogue", id: "trade" }],
        }),
      ],
      dialogues: [
        talk("trade", [{ condition: stops ? isOver : null, actions: [action("openShop")] }]),
      ],
      quests: [
        startedQuest("q", {
          name: "The Long Night",
          objects: [questObject({ number: 4, people: [{ kind: "person", id: "bo" }] })],
          rewardSets: [
            own === 0
              ? paid(-50, 0)
              : { ...paid(-50, 0), rewards: [...paid(-50, 0).rewards, { ...paid(own, 0).rewards[0]!, gameClass: "CharacterRepQuestReward", faction: null, questObject: 4 }] }, // prettier-ignore
          ],
        }),
        // Too little to notice.
        startedQuest("r", { name: "A Cold Supper", rewardSets: [paid(10, 0)] }),
      ],
    }).cast.people[0]?.priceChanges;
  };
  const risesBy = (percent: number) => ({
    text: expect.stringMatching(`rise by up to ${percent}%`),
    quest: "The Long Night",
  });
  expect(belongs(false)).toEqual([risesBy(11)]);
  // The page of the faction tells it.
  expect(belongs(true)).toEqual([]);
  // An own opinion counts together with that of the faction, which its page can't tell.
  expect(belongs(true, false, -50)).toEqual([risesBy(25)]);
  expect(belongs(false, false, 50)).toEqual([]);
  // Nobody pays a price after the last trade.
  expect(belongs(false, true)).toEqual([]);
});

describe("someone whom a quest puts somewhere when the game creates it", () => {
  const isFree = check({
    kind: "questVariable",
    comparison: "EqualTo",
    name: "free",
    value: "True",
    questPart: part("q"),
  });
  const bo = {
    role: "questObject" as const,
    ref: { kind: "person" as const, id: "bo" },
    quest: { kind: "quest" as const, id: "q" },
    questObject: 1,
    name: null,
  };
  const spot = (number: number, x: number) =>
    questObject({
      number,
      places: [{ who: null, position: at(x), objectId: null, objectName: null }],
    });
  const moveTo = (questObject: number) =>
    action("teleport", { who: bo, questPart: { ...part("q"), questObject } });
  const members = ({ port = "OnCreate", closes = true, asks = null as Check | null } = {}) => ({
    items: [item("cup", { name: "Tin Cup", value: 10 })],
    shops: [shop("s", { items: [count(itemRef("cup"))] })],
    places: [village("Westford"), village("Farwatch", 600)],
    people: [
      person("bo", "Trader Bo", {
        shop: { kind: "shop", id: "s" },
        dialogues: [{ kind: "dialogue", id: "trade" }],
      }),
    ],
    dialogues: [
      talk("trade", [{ actions: [action("openShop")] }]),
      talk("captive", [
        {
          closesConversation: closes,
          actions: [
            ...["started", "succeeded"].map((value) =>
              action("setQuestState", { value, questPart: part("q") }),
            ),
            action("setQuestVariable", {
              name: "free",
              value: "True",
              operation: "Set",
              questPart: part("q"),
            }),
          ],
        },
      ]),
    ],
    quests: [
      quest("q", {
        name: "The Long Night",
        variables: [{ name: "free", valueType: "Boolean", startValue: "False" }],
        objects: [
          questObject({
            number: 1,
            people: [{ kind: "person", id: "bo" }],
            dialogues: [{ kind: "dialogue", id: "captive" }],
          }),
          spot(2, 600),
          spot(3, 5),
        ],
        graph: talk(
          "rules",
          [
            { gameClass: "Some.OnQuestLoadState" },
            { entry: false, condition: asks, actions: [moveTo(2)] },
            { entry: true, condition: isFree, actions: [moveTo(3)] },
          ],
          [{ from: 1, to: 2, port }],
        ).graph,
      }),
    ],
  });
  /** That they aren't there before the end of the quest. */
  const LATER = { moment: { relation: "until" }, quests: ["The Long Night"] };
  const shops = (site: ReturnType<typeof publishedSite>) =>
    site.places.documents.flatMap(({ name, shops: own }) =>
      own.map(({ conditions }) => ({ name, conditions })),
    );

  test("is only where the quest lets them go, and so is all that they do", () => {
    const site = publishedSite(members());
    const [page] = site.cast.people;
    expect(page).toMatchObject({
      places: [{ place: { name: "Westford" }, conditions: [LATER] }],
      opening: { place: { name: "Westford" }, quests: ["The Long Night"] },
    });
    expect(shops(site)).toMatchObject([{ name: "Westford", conditions: [LATER] }]);
    const sources = site.items.documents.flatMap(({ versions }) => versions[0]?.sources ?? []);
    expect(sources.map(({ place }) => place?.name)).toEqual(["Westford"]);
    expect(sources[0]?.conditions).toMatchObject([LATER]);
    // The place of the story isn't given away anywhere.
    expect(site.places.documents.flatMap(({ people }) => people)).toHaveLength(1);
    expect(refusals(site)).toEqual([]);
  });

  test("still talks about another quest where they are let go", () => {
    const plain = members();
    const other = quest("other", {
      name: "A Cold Supper",
      objects: [
        questObject({
          people: [{ kind: "person", id: "bo" }],
          dialogues: [{ kind: "dialogue", id: "supper" }],
        }),
      ],
    });
    const cup = [{ kind: "item" as const, id: "cup" }];
    const takes = action("takeItem", { who: PLAYER, subjects: cup, amount: 5 });
    const site = publishedSite({
      ...plain,
      dialogues: [...plain.dialogues, talk("supper", [{ actions: [takes] }])],
      quests: [...plain.quests, other],
    });
    expect(site.cast.people[0]?.takes.map(({ count: many }) => many)).toEqual([5]);
  });

  test("trades there from the start when the quest leaves them time for it", () => {
    expect(shops(publishedSite(members({ closes: false })))).toEqual([
      { name: "Farwatch", conditions: [] },
    ]);
  });

  test("starts where they were placed when only a saved game or a check moves them", () => {
    for (const change of [{ port: "OnLoad" }, { asks: check({ kind: "chance" }) }])
      expect(shops(publishedSite(members(change)))).toEqual([{ name: "Westford", conditions: [] }]);
  });
});

const around = (position: Position): AreaShape => ({
  kind: "sphere",
  position,
  radius: 5,
  width: null,
  height: null,
  depth: null,
  anyHeight: false,
});

describe("the day of a person", () => {
  const bed: Routine = {
    assetName: "sleep",
    gameClass: "ObjectInteractionPackage",
    name: null,
    onAtStart: true,
    during: { from: 0, to: 6 },
    exactHours: true,
    activity: null,
    uses: ["aio_bed"],
    needsObject: false,
    place: { anchor: "home", shape: around(at(0, 0, "hut")), radius: null },
    waypoints: null,
  };
  const wander: Routine = {
    ...bed,
    assetName: "wander",
    gameClass: "WanderPackage",
    during: null,
    uses: [],
    place: { anchor: "start", shape: around(at()), radius: null },
  };
  const work: Routine = {
    ...wander,
    assetName: "work",
    gameClass: "ObjectInteractionPackage",
    during: { from: 6, to: 0 },
    uses: ["tag_shopkeeper"],
  };
  const dayWith = (...routines: Routine[]) =>
    personPage({ people: [{ ...person("ann", "Ann Example"), routines }] }, "ann-example")?.day;
  const told = (...routines: Routine[]) =>
    dayWith(...routines)?.parts.map(
      ({ from, to, act, place }) => `${from}-${to} ${act}, ${place?.name}`,
    );

  test("the first routine whose hours cover the time decides, also over midnight", () => {
    const late = { ...work, during: { from: 22, to: 3 }, uses: ["tag_music"] };
    expect(told(late, work, bed, wander)).toEqual([
      "0-3 music, Westford",
      "3-6 sleep, Old Hut",
      "6-22 shop, Westford",
      "22-24 music, Westford",
    ]);
  });

  test("a bed without a home, hours that never come and the scenes of a quest don't count", () => {
    const homeless = { ...bed, place: { anchor: "home" as const, shape: null, radius: null } };
    const never = { ...work, during: { from: 0, to: 0 } };
    const later = { ...work, name: "festival", during: null };
    expect(told(later, homeless, never, wander)).toEqual(["0-24 walk, Westford"]);
  });

  test("a shop is closed when its owner isn't at work and every way to it asks for that", () => {
    const speaker = {
      role: "speaker" as const,
      ref: null,
      quest: null,
      questObject: null,
      name: null,
    };
    const working = check({ kind: "packageFlag", value: "Working", who: speaker });
    const closed = (condition: Check | null, ...others: Partial<Node>[]) =>
      personPage(
        {
          people: [
            {
              ...person("ann", "Ann Example", { dialogues: [{ kind: "dialogue", id: "trade" }] }),
              routines: [
                bed,
                { ...work, during: { from: 6, to: 18 }, activity: "Working" },
                wander,
              ],
            },
          ],
          dialogues: [
            talk("trade", [
              { replies: [reply("a", { condition, actions: [action("openShop")] })] },
              ...others,
            ]),
          ],
        },
        "ann-example",
      )?.closed;
    expect(closed(working)).toEqual([
      { from: 0, to: 6 },
      { from: 18, to: 24 },
    ]);
    expect(closed(null)).toEqual([]);
    expect(closed({ ...working, negated: true })).toEqual([]);
    expect(closed(working, { entry: true, actions: [action("openShop")] })).toEqual([]);
  });

  describe("the spot of someone", () => {
    const away = (x: number, members: Partial<Routine>): Routine => ({
      ...work,
      place: { anchor: "fixed", shape: around(at(x)), radius: null },
      ...members,
    });
    const rest = (x: number, from: number, to: number) =>
      away(x, { uses: ["tag_leisure"], during: { from, to } });
    /** Where the page marks them. The game creates them at 0. */
    const spotWith = (...routines: Routine[]) =>
      personPage(
        { people: [{ ...person("ann", "Ann Example"), routines }] },
        "ann-example",
      )?.places.flatMap(({ spots }) => spots.map(({ x }) => x));

    test("is where they are by day and not where the game creates them", () => {
      expect(spotWith(rest(5, 18, 0), rest(3, 6, 18), bed, wander)).toEqual([3]);
      expect(spotWith(bed, wander)).toEqual([0]);
    });

    test("is where they work, also when that begins later", () => {
      const shift = away(4, { activity: "Working", during: { from: 12, to: 18 } });
      expect(spotWith(shift, rest(3, 6, 12), bed, wander)).toEqual([4]);
      const nights = away(4, { activity: "Working", during: { from: 20, to: 4 } });
      expect(spotWith(nights, rest(3, 6, 20), wander)).toEqual([3]);
    });

    test("stays the first one when no ground leads to where they would work", () => {
      const far = away(400, { activity: "Working", during: null });
      const grounds = [floors("outside", [-50, -50, 50, 50], [390, -10, 410, 10])];
      const ann = { ...person("ann", "Ann Example"), routines: [far, wander] };
      const { places, day } = personPage({ people: [ann], grounds }, "ann-example")!;
      expect(places.flatMap(({ spots }) => spots.map(({ x }) => x))).toEqual([0]);
      expect(day?.parts).toMatchObject([{ from: 0, to: 24, spot: { x: 0 }, ground: null }]);
    });

    test("stays the first one while a quest keeps them there", () => {
      const captive = away(0, { name: "captive", during: null });
      expect(spotWith(captive, rest(3, 6, 18), wander)).toEqual([0]);
    });
  });

  test("a round has more than one stop", () => {
    const round = (...points: Position[]): Routine => ({
      ...wander,
      gameClass: "WaypointPackage",
      place: null,
      waypoints: { objectId: "way", order: "Loop", points, spread: null },
    });
    expect(told(round(at()))).toEqual(["0-24 stand, Westford"]);
    expect(told(round(at(), at(4)))).toEqual(["0-24 walk, Westford"]);
  });

  describe("what stands ready for a routine", () => {
    const play = { ...work, uses: ["tag_music"], place: { anchor: "fixed" as const, shape: around(at(20)), radius: null } }; // prettier-ignore
    const drum = (x: number, name = "pre_aiobject_utility_play-drum") => ({
      id: `drum-${x}`,
      hasSavedId: false,
      position: at(x),
      presentAtStart: true,
      objectName: name,
      uses: ["tag_music"],
      prompt: null,
    });
    const partWith = (...usableObjects: ReturnType<typeof drum>[]) =>
      personPage(
        { people: [{ ...person("ann", "Ann Example"), routines: [play] }], usableObjects },
        "ann-example",
      )?.day?.parts[0];

    test("says what someone does and where exactly", () => {
      const part = partWith(drum(22), drum(40));
      expect(part?.doing).toContain("drum");
      expect(part?.spot?.x).toBe(22);
      expect(part?.ground).toBeNull();
    });

    test("names every choice and leaves the area when someone can choose", () => {
      expect(partWith(drum(22), drum(18, "pre_aiobject_utility_play-erhu_001"))).toMatchObject({
        doing: expect.stringMatching(/drum or .*erhu/),
        spot: { x: 20 },
        ground: { radius: 5 },
      });
    });
  });

  test("a spot where people meet is reported when nobody has a routine there", () => {
    const ann = { ...person("ann", "Ann Example"), routines: [wander] };
    expect(staleMeetings([ann])).not.toEqual([]);
  });

  test("a home tells who else sleeps there and when all of them are out", () => {
    const someone = (id: string, name: string, back: number) => ({
      ...person(id, name),
      routines: [{ ...bed, during: { from: back, to: 6 } }, { ...wander, during: null, place: { anchor: "fixed" as const, shape: around(at(40)), radius: null } }], // prettier-ignore
    });
    const people = [someone("ann", "Ann Example", 22), someone("bo", "Bo Example", 20)];
    const home = personPage({ people }, "ann-example")?.home;
    expect(home?.others).toEqual([{ name: "Bo Example", called: "Bo Example" }]);
    expect(home?.empty).toEqual([{ from: 6, to: 20 }]);
    expect(home?.ground.radius).toBe(5);
  });

  test("people without a name of their own are told by whom they live with", () => {
    const sleeps = (id: string, name: string, x: number) => ({
      ...person(id, name),
      routines: [{ ...bed, during: null, place: { anchor: "home" as const, shape: around(at(x)), radius: null } }], // prettier-ignore
    });
    const people = [
      sleeps("one", "Dock Guard", 0),
      sleeps("two", "Dock Guard", 60),
      sleeps("ann", "Ann Example", 0),
      sleeps("bo", "Bo Example", 60),
    ];
    expect(textOfOpening(personPage({ people }, "dock-guard")!.opening)).toMatch(
      /lives with Ann Example .*Bo Example/,
    );
    expect(personPage({ people }, "ann-example")?.home?.others).toEqual([
      { name: "Dock Guard", called: "a Dock Guard" },
    ]);
  });

  test("several people on one page have no day in common", () => {
    const people = ["one", "two"].map((id) => ({
      ...person(id, "Ann Example"),
      routines: [wander],
    }));
    expect(personPage({ people }, "ann-example")?.day).toBeNull();
  });
});

test("a thing that a man and a woman of one name wear in two places stands once on their page", () => {
  const hat = item("hat", { name: "Hat", equipment: equipment({ slots: ["Head"] }) });
  const carries = [{ item: itemRef("hat"), count: 1, durability: null }];
  const people = ["Male", "Female"].map((gender, index) => ({
    ...person(gender, "Villager", { gender }),
    carries,
    position: index === 0 ? at() : at(0, 0, "hut"),
  }));
  expect(personPage({ items: [hat], people }, "villager")?.carries).toHaveLength(1);
});

describe("what a person says", () => {
  const says = (lines: string[], members: Partial<Node> = {}, others: Dialogue[] = []) => {
    const own = { kind: "dialogue" as const, id: "own" };
    const people = [person("ann", "Ann Example", { dialogues: [own] })];
    const dialogues = [
      talk(
        "own",
        [{ role: "choice" }, { role: "speech", lines, ...members }],
        [{ from: 1, to: 2, port: null }],
      ),
      ...others,
    ];
    return personPage({ people, dialogues }, "ann-example")?.voice;
  };
  const line = "I keep the lamps of Westford burning, as my father did before me.";

  test("is the line that tells who they are, without what they do while they speak", () => {
    const small = "I'm afraid you will have to come back when I am at my stand.";
    expect(says([small, `*She looks up.* ${line}`])).toBe(line);
    expect(says([small])).toBeNull();
  });

  test("gives no end away", () => {
    const finished = check({ kind: "questState", value: "succeeded" });
    expect(says([line], { condition: finished })).toBeNull();
    expect(says([line], { condition: { ...finished, negated: true } })).toBe(line);
    expect(says(["I keep the lamps burning since my father died at sea."])).toBeNull();
  });

  test("is nobody's when several say it", () => {
    expect(says([line], {}, [talk("other", [{ role: "speech", lines: [line] }])])).toBeNull();
  });
});

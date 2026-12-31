import { Wording } from "../../src/publish/wording.ts";
import { describe, expect, test } from "bun:test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  Armor,
  Gap,
  Item,
  LootGroup,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import type { DemoValues, Ware } from "../../../mod/demo/generated/values.ts";
import { checkSnapshot, uncheckedRefusal } from "../../src/check.ts";
import { withDemoRules, withDemoValues } from "../../src/demo/export.ts";
import { demoList } from "../../src/demo/loot.ts";
import { readDemoValues } from "../../src/demo/values.ts";
import { publishItems } from "../../src/publish/items.ts";
import { refusals } from "../../src/publish/refusals.ts";
import { publishSite } from "../../src/publish/site.ts";
import { NO_PLAYS } from "../../src/reach/plays.ts";
import { LootOdds } from "../../src/rules/loot.ts";
import { subjectHash } from "../../src/snapshot/findings.ts";
import { DEMO_PRODUCT_NAME } from "../../src/snapshot/identity.ts";
import { indexSnapshot, type LoadedSnapshot } from "../../src/snapshot/load.ts";
import { AS_IN_DEMO, ruled,
  BALANCE,
  action, page, person, placed, potion, sourcesOf, talk, texts, WORLD, COIN } from "../publish/support.ts"; // prettier-ignore
import {
  answer,
  entry,
  group,
  item,
  itemRef,
  list,
  listRef,
  snapshotOf,
} from "../snapshot/support.ts";

const missing = (member: string, reason: Gap["reason"]): Gap => ({
  record: "Snapshot",
  member,
  reason,
});
const GAPS: readonly Gap[] = [
  missing("shops", "worksDifferently"),
  missing("recipes", "worksDifferently"),
  missing("regionAreas", "notInGame"),
  missing("crimeRegions", "notInGame"),
  missing("encounters", "notInGame"),
  missing("knowledge", "notInGame"),
  missing("rumours", "notInGame"),
];

// Mira sells cups and lamps. A recipe makes potions of mint.
const [weak, strong, thrown] = [
  potion("weak", "Weak Mint Potion", "Heals a bit"),
  potion("strong", "Strong Mint Potion", "Heals a lot"),
  potion("thrown", "Mint Bomb", "Smells"),
];
const bomb = { ...thrown.row, potion: { drinkable: false, effects: [], radius: 0, element: null } };
const tag = { kind: "itemTag" as const, id: "minty" };
const build = { ...snapshotOf({}).build, productName: DEMO_PRODUCT_NAME };
const demo = (gaps: readonly Gap[] = GAPS): LoadedSnapshot =>
  indexSnapshot(
    snapshotOf({
      ...WORLD,
      build,
      gaps,
      itemTags: [{ id: "minty", name: "Minty", tagType: null, reputation: [] }],
      items: [
        COIN,
        item("cup", { name: "Tin Cup", value: 4, armor: { physicalRating: 4 } as Armor }),
        item("lamp", { name: "Oil Lamp", value: 10 }),
        item("mint", { name: "Mint", tags: [tag] }),
        item("sheet", { name: "Old Sheet", teachesRecipe: { kind: "recipe", id: "mintPotion" } }),
        weak.row,
        strong.row,
        bomb,
      ],
      gameAnswers: [weak.tooltip, strong.tooltip, thrown.tooltip],
      placedItems: [placed("mint"), placed("coin")],
      people: [person("mira", "Mira", { dialogues: [{ kind: "dialogue", id: "trade" }] })],
      dialogues: [talk("trade", [{ actions: [action("openShop")] }])],
    }),
  );

const ware = (id: string, members: Partial<Ware> = {}): Ware => ({
  item: { kind: "item", id },
  chance: null,
  minCount: 1,
  maxCount: 1,
  averageCount: 1,
  price: 7,
  discountedPrices: [],
  ...members,
});
const values: DemoValues = {
  merchants: [
    {
      id: "mira",
      level: 1,
      gold: 100,
      stockDays: 3,
      goldDays: 3,
      buysIllegalItems: false,
      trades: [{ only: [{ kind: "item", id: "cup" }] }],
      buyer: { charisma: 5, speech: 1 },
      rolls: 100,
      stock: [ware("cup"), ware("lamp", { chance: 0.25, minCount: 2, maxCount: 4, price: 31 })],
      discounts: [],
    },
  ],
  creatures: [
    {
      character: { kind: "character", id: "someone" },
      level: 1,
      health: 242,
      armor: 0,
      attacks: [],
      wakingDamage: 39,
    },
  ],
  brews: [
    {
      id: "mintPotion",
      assetName: "mint_potion",
      name: "Mint Potion",
      knownAtStart: true,
      taughtBy: [],
      minimumSkill: null,
      ingredients: [{ tag, count: 2 }],
      drinkable: [
        { item: { kind: "item", id: "weak" }, fromSkill: 0, toSkill: 39 },
        { item: { kind: "item", id: "strong" }, fromSkill: 40, toSkill: 100 },
      ],
      throwable: [{ item: { kind: "item", id: "thrown" }, fromSkill: 0, toSkill: 100 }],
    },
  ],
  repeatedUses: [],
  companions: [],
  loadouts: [],
};
const published = () =>
  publishItems(ruled(withDemoValues(demo(), values), AS_IN_DEMO), NO_PLAYS, new Wording(new Map()));

test("a snapshot of the Demo refuses to give what it can't until its own values are in", () => {
  const loaded = demo();
  expect(() => loaded.snapshot.shops).toThrow("no shops");
  expect(() => publishItems(loaded, NO_PLAYS, new Wording(new Map()))).toThrow("snapshot has no");
  const unknown = [...GAPS, missing("tutorials", "worksDifferently")];
  expect(() => withDemoValues(demo(unknown), values)).toThrow("tutorials");
});

test("something counts as absent only when the export says that the Demo doesn't have it", () => {
  const unsure = GAPS.map((gap) =>
    gap.member === "encounters" ? { ...gap, reason: "worksDifferently" as const } : gap,
  );
  expect(() => withDemoValues(demo(unsure), values)).toThrow("no encounters");
});

describe("the pages", () => {
  test("a ware has the price, the chance and the days of the Demo", () => {
    const [cup] = sourcesOf(published(), "tin-cup");
    expect(cup).toMatchObject({
      kind: "shop",
      from: "Mira",
      price: 7,
      chance: { kind: "certain" },
    });
    const [lamp] = sourcesOf(published(), "oil-lamp");
    expect(lamp).toMatchObject({
      price: 31,
      amount: { from: 2, to: 4 },
      chance: { kind: "chance", any: 0.25 },
    });
    expect(texts(lamp!).join(" ")).toContain("3 days");
  });

  test("only a merchant who deals in a thing pays the full share", () => {
    const dealers = (address: string) =>
      page(published(), address).versions[0]?.dealers.map(({ name }) => name);
    expect([dealers("tin-cup"), dealers("oil-lamp")]).toEqual([["Mira"], []]);
  });

  test("nobody can brew, so no page has a recipe and what only brewing gives has no page", () => {
    const { documents } = published();
    expect(documents.map(({ address }) => address).sort()).toEqual([
      "mint",
      "oil-lamp",
      "pennies",
      "tin-cup",
    ]);
    expect(page(published(), "mint").uses.ingredientOf).toEqual([]);
  });

  test("armor takes its rating off each hit, as the Demo has it", () => {
    const { facts } = page(published(), "tin-cup").versions[0] ?? {};
    expect(facts?.physicalArmor).toBe(4);
    // A fifth of a hit always gets through.
    expect(facts?.armorNote).toContain("80%");
  });

  test("the documents may be written", () => {
    const site = publishSite(withDemoValues(demo(), values), NO_PLAYS, new Wording(new Map()));
    expect(refusals(site)).toEqual([]);
    // The rows of the Demo have no health, so it comes from the values.
    expect(site.cast.people.map(({ forms }) => forms[0]?.health)).toEqual([242]);
  });
});

test("the check of a snapshot can deal with the gaps", () => {
  const loaded = demo();
  const opened = { exported: loaded.snapshot, ruled: loaded, loaded, accepted: [] };
  expect(checkSnapshot(opened, null).unexplained.map(({ rule }) => rule)).not.toContain(
    "compare noRows shops",
  );
});

test("an export with something that nobody has explained can't be published", () => {
  const loaded = demo();
  const opened = { exported: loaded.snapshot, ruled: loaded, loaded };
  const found = checkSnapshot({ ...opened, accepted: [] }, null).unexplained;
  expect(found.length).toBeGreaterThan(0);
  const accepted = found.map((finding) => ({
    rule: finding.rule,
    subjects: [subjectHash(finding)],
    reason: "Looked at it.",
  }));
  expect(uncheckedRefusal({ ...opened, accepted })).toBeNull();
  expect(uncheckedRefusal({ ...opened, accepted: accepted.slice(1) })).toContain(found[0]!.message);
});

test("the files need every member, no other one and the shape of the schema", async () => {
  const folder = await mkdtemp(join(tmpdir(), "demo-"));
  const write = (member: string, value: unknown) =>
    Bun.write(join(folder, "demo", `${member}.json`), JSON.stringify(value));
  expect((await readDemoValues(folder)).issues).toHaveLength(Object.keys(values).length);
  for (const [member, value] of Object.entries(values)) await write(member, value);
  expect(await readDemoValues(folder)).toEqual({ values, issues: [] });
  await write("brews", [{ id: "x" }]);
  await write("weather", []);
  const issues = (await readDemoValues(folder)).issues.join("\n");
  expect(issues).toContain("demo/brews/0");
  expect(issues).toContain("demo/weather.json");
});

describe("the rules of the Demo", () => {
  const sword = entry({ item: itemRef("cup") });
  const lamp = entry({ item: itemRef("lamp"), minCount: 2, maxCount: 5 });
  const odds = (...groups: LootGroup[]) =>
    new LootOdds(new Map([["l", demoList(list("l", groups), 30)]])).roll("l", 1);

  test("one empty draw takes everything away that its group gave", () => {
    const loot = odds(
      group([{ ...sword, weight: 2 }, lamp, entry({})], { minDraws: 2, maxDraws: 2 }),
      group([sword]),
    );
    // Both draws give something in 9 of 16 cases, and in 1 of 16 both give the lamp.
    expect(loot.get("cup")?.chance).toBe(1);
    expect(loot.get("cup")?.expected).toBeCloseTo(1 + 2 * (2 / 4) * (3 / 4), 12);
    expect(loot.get("lamp")?.chance).toBeCloseTo(5 / 16, 12);
  });

  test("the number of draws and groups within an entry count too, and a list of its own doesn't", () => {
    const some = odds(group([sword, entry({})], { minDraws: 1, maxDraws: 2 }));
    expect(some.get("cup")?.chance).toBeCloseTo((1 / 2 + 1 / 4) / 2, 12);
    const inner = entry({ groups: [group([sword, entry({})]), group([lamp])] });
    expect(odds(group([inner, sword])).get("lamp")?.chance).toBeCloseTo(1 / 4, 12);
    expect(odds(group([sword, entry({})], { takesAll: true })).get("cup")).toBeUndefined();
    const nested = demoList(list("n", [group([sword, entry({})])]), 30);
    const outer = demoList(list("l", [group([entry({ list: listRef("n") }), lamp], { minDraws: 2, maxDraws: 2 })]), 30); // prettier-ignore
    const both = new LootOdds(new Map([["n", nested], ["l", outer]])).roll("l", 1); // prettier-ignore
    expect(both.get("lamp")?.chance).toBeCloseTo(3 / 4, 12);
  });

  test("a check asks for the numbers of the Demo", () => {
    const { rules } = withDemoRules(demo());
    const ask = (level: number, isAttribute: boolean) =>
      (["low", "medium", "high"] as const).map((difficulty) =>
        rules.checkThreshold({ level, difficulty, isAttribute }),
      );
    expect(ask(1, true)).toEqual([5, 5, 5]);
    expect(ask(20, true)).toEqual([5, 10, 10]);
    expect(ask(1, false)).toEqual([5, 5, 5]);
    expect(ask(20, false)).toEqual([30, 60, 90]);
  });

  test("a passed check gives XP by the level of who hears it, and a custom one as the fourth difficulty", () => {
    const { checkExperience } = withDemoRules(demo()).rules;
    const levels = [1, 3, 5, 10, 100];
    const of = (stat: Parameters<typeof checkExperience>[0]["stat"]) =>
      levels.map((level) => checkExperience({ level, stat }));
    // A half goes to the even number: 7.5 to 8 and 22.5 to 22.
    expect(of(null)).toEqual([8, 8, 15, 22, 45]);
    expect(of({ difficulty: "medium", isAttribute: true })).toEqual([8, 8, 8, 8, 15]);
    expect(of({ difficulty: "custom", isAttribute: false })).toEqual([15, 30, 45, 90, 180]);
  });

  test("a page shows the limit that a spell has and not the one that the tooltip shows", () => {
    const maxTargetLevel = { slot: 1, base: 0, perLevel: 5, rounded: true };
    const spell = {
      id: "charm",
      name: "Charm",
      casts: [{ action: { maxTargetLevel, effects: [] } }],
    };
    const primary = { ref: { kind: "spell" as const, id: "charm" }, levels: [10, 2] };
    const scroll = item("scroll", {
      name: "Scroll",
      spell: { primary, secondary: null, manaCost: 37.6 } as unknown as Item["spell"],
    });
    const line = (level: number) => `<b>Primary:</b> Casts Charm on Target up to Level ${level}`;
    const loaded = indexSnapshot(
      snapshotOf({
        balance: BALANCE,
        items: [scroll],
        spells: [spell] as unknown as Snapshot["spells"],
        gameAnswers: [
          answer(itemRef("scroll"), "tooltip", [], [line(50), "Mana Usage: 140", "Weight: 0.1"]),
        ],
      }),
    );
    expect(withDemoRules(loaded).snapshot.gameAnswers[0]?.answer).toEqual([
      line(10),
      "Mana Usage: 37.6",
      "Weight: 0.1",
    ]);
  });

  test("the game fills the pattern of a name", () => {
    const loaded = indexSnapshot(
      snapshotOf({
        balance: BALANCE,
        items: [item("a", { name: "Potion of {lvl} {name}" }), item("b", { name: "Cup" })],
        gameAnswers: [answer(itemRef("a"), "name", [], ["Potion of Lesser Luck"])],
      }),
    );
    expect(withDemoRules(loaded).snapshot.items.map(({ name }) => name)).toEqual([
      "Potion of Lesser Luck",
      "Cup",
    ]);
  });
});

describe("what only some levels or skills have", () => {
  test("a character carries what the last row that its level reaches says", () => {
    const at = (level: number, id: string) => ({
      character: { kind: "character" as const, id: "someone" },
      fromLevel: level,
      carries: [{ item: itemRef(id), count: 1, durability: null }],
    });
    const { rules, rows } = withDemoValues(demo(), {
      ...values,
      loadouts: [at(5, "cup"), at(12, "lamp")],
    });
    const someone = rows.character.get("someone");
    if (someone === undefined) throw new Error("There is nobody.");
    const carried = [1, 5, 11, 12].map((level) => rules.carries(someone, level)[0]?.item.id);
    expect(carried).toEqual([undefined, "cup", "cup", "lamp"]);
  });
});

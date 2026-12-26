import { describe, expect, test } from "bun:test";
import type {
  GameAnswer,
  LeveledValue,
  Snapshot,
  SpellAction,
  Stat,
  Tooltip,
} from "../../../contract/generated/snapshot.ts";
import { chanceBound, checkAnswers, totalBound } from "../../src/snapshot/answers.ts";
import { shownNumbers, shows } from "../../src/snapshot/facts.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  answer,
  balance,
  entry,
  group,
  item,
  itemRef,
  list,
  listRef,
  recipe,
  shop,
  snapshotOf,
} from "./support.ts";

/** The differences to the answers, without the questions the small snapshot leaves out. */
function differences(members: Partial<Snapshot>, ...gameAnswers: GameAnswer[]): string[] {
  return checkAnswers(indexSnapshot(snapshotOf({ ...members, gameAnswers })))
    .filter(({ rule }) => !rule.startsWith("answer missing"))
    .map(({ message }) => message);
}

describe("tooltips", () => {
  const spell = { kind: "spell", id: "fire" } as const;
  const effect = { kind: "effect", id: "burn" } as const;
  const stacking = { type: "AddLevel", factor: 1, addedLevel: null, maxLevel: null };
  const constant = (base: number) => ({ slot: null, base, perLevel: 0, rounded: false });
  const action: SpellAction = {
    gameClass: "ProjectileSpellEffect",
    trigger: null,
    target: null,
    chance: null,
    projectileChance: null,
    damage: null,
    damageShare: null,
    maxDamage: null,
    heavyDamageMultiplier: null,
    damageType: null,
    damageForm: null,
    projectiles: null,
    eachProjectile: null,
    radius: null,
    range: null,
    maxTargetLevel: null,
    lifetime: null,
    lifetimeMultiplier: null,
    addedLifetime: null,
    addedLifetimePerTargetLevel: null,
    crafts: [],
    knockback: null,
    effects: [],
    summons: [],
    summonCount: null,
    companionLimit: null,
    tooltip: null,
  };
  const tooltip = (text: string, member: string, value: LeveledValue): Tooltip => ({
    text,
    values: [{ index: 0, member, value, conversion: "None", rounding: "Tenths" }],
  });
  /** The tooltip's own value stays right while the fact beside it gets `perLevel`. */
  const members = (perLevel: number): Partial<Snapshot> => ({
    effects: [
      {
        id: "burn",
        name: "Burning",
        icon: null,
        hostile: true,
        negative: true,
        minLevel: 3,
        tooltip: tooltip("Loses {0} health", "HealthEffect.amount", {
          slot: 0,
          base: 0.5,
          perLevel: 2,
          rounded: false,
        }),
        appliesTo: [],
        actionClasses: [],
        changes: [],
        statChanges: [],
        touches: [],
      },
    ],
    spells: [
      {
        id: "fire",
        assetName: "fire",
        name: "Fire",
        icon: null,
        skill: null,
        illegal: false,
        tooltip: tooltip("Deals {0} damage", "ProjectileSpellEffect.damage", {
          slot: 1,
          base: 10,
          perLevel: 5,
          rounded: false,
        }),
        slots: [],
        casts: [
          {
            whenEquipped: true,
            whenQuickCast: true,
            action: {
              ...action,
              damage: { slot: 1, base: 10, perLevel, rounded: false },
              effects: [
                {
                  effect,
                  level: { slot: 0, base: 0, perLevel: 1, rounded: false },
                  lifetime: { slot: 2, base: 0, perLevel: 7, rounded: false },
                  stacking,
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const levels = ["level1=2", "level2=5", "level3=3", "level4=0"];
  const shown = ["<color=#112233>Deals 35 damage</color>", "Loses 6.5 health for 21 Seconds"];

  test("finds a spell's numbers at the asked level of each slot", () => {
    expect(differences(members(5), answer(spell, "tooltip", levels, shown))).toEqual([]);
  });

  test("reports a number that a zeroed fact cannot explain", () => {
    expect(differences(members(0), answer(spell, "tooltip", levels, shown))).toEqual([
      expect.stringContaining("the tooltip shows 35"),
    ]);
  });

  test("shares the damage and the effect levels between the projectiles", () => {
    const { effects = [], spells = [] } = members(5);
    const projectiles = { slot: 3, base: 2, perLevel: 1, rounded: true };
    const split = {
      effects,
      spells: spells.map((row) => ({
        ...row,
        casts: row.casts.map((cast) => ({
          ...cast,
          action: { ...cast.action, projectiles, eachProjectile: false },
        })),
      })),
    };
    const four = ["level1=16", "level2=6", "level3=3", "level4=2"];
    const asked = (damage: string) =>
      answer(spell, "tooltip", four, [damage, "Loses 8.5 health for 21 Seconds"]);
    expect(differences(split, asked("Deals 10 damage"))).toEqual([]);
    expect(differences(split, asked("Deals 40 damage"))).toEqual([
      expect.stringContaining("the tooltip shows 40"),
    ]);
    const whole = {
      effects,
      spells: split.spells.map((row) => ({
        ...row,
        casts: row.casts.map((cast) => ({
          ...cast,
          action: { ...cast.action, eachProjectile: true },
        })),
      })),
    };
    const each = answer(spell, "tooltip", four, ["Deals 40 damage"]);
    expect(differences(whole, each)).toEqual([]);
  });

  test("takes the tooltip's own value for a class without other facts", () => {
    const all = members(5);
    const spells = (all.spells ?? []).map((row) => ({ ...row, casts: [] }));
    const text = ["Deals 35 damage"];
    expect(differences({ ...all, spells }, answer(spell, "tooltip", levels, text))).toEqual([]);
    expect(
      differences({ ...all, spells }, answer(spell, "tooltip", levels, ["Deals 36 damage"])),
    ).toHaveLength(1);
  });

  test("evaluates an enchantment that a spell sets off at the levels it passes on", () => {
    const all = members(5);
    const triggers = [{ ref: spell, levels: [2, 5, 3, 0].map(constant) }];
    const caller = {
      id: "caller",
      name: "Caller",
      itemNamePattern: null,
      icon: null,
      tooltip: { text: null, values: [] },
      slots: [],
      actions: [{ ...action, gameClass: "TriggerEffect", triggers }],
    };
    const about = { kind: "enchantment", id: "caller" } as const;
    const none = ["level1=0", "level2=0", "level3=0", "level4=0"];
    expect(
      differences({ ...all, enchantments: [caller] }, answer(about, "tooltip", none, shown)),
    ).toEqual([]);
  });

  test("reports an answer without its levels instead of passing it", () => {
    expect(differences(members(5), answer(spell, "tooltip", [], shown))).toEqual([
      expect.stringContaining("lacks the input level1"),
    ]);
  });

  test("evaluates the spell of an item at the item's levels", () => {
    const slate = item("slate", {
      spell: {
        kind: "slate",
        primary: { ref: spell, levels: [2, 5, 3, 0] },
        secondary: null,
        manaCost: 12.7,
        cooldown: 0,
        slateType: null,
        minimumSkill: 0,
      },
    });
    const text = [...shown, "Mana Usage: 12"];
    const all = { ...members(5), items: [slate] };
    expect(differences(all, answer(itemRef("slate"), "tooltip", [], text))).toEqual([]);
  });

  test("knows the forms the game shows a number in", () => {
    for (const [fact, number] of [
      [0.25, 25],
      [0.75, 25],
      [1.25, 25],
      [-3, 3],
      [1.234, 1.23],
      [2.46, 2.5],
      [2.6, 3],
    ] as const) {
      expect(shows(new Set([fact]), number)).toBe(true);
    }
    expect(shows(new Set([0]), 35)).toBe(false);
    expect(shows(new Set([2.46]), 2.6)).toBe(false);
    expect(shownNumbers("<color=#123456>1.5</color> x2")).toEqual([1.5, 2]);
  });
});

describe("names", () => {
  const about = { kind: "recipe", id: "tea" } as const;

  test("reports a recipe whose name was not read", () => {
    const asked = answer(about, "name", [], ["Tea"]);
    expect(differences({ recipes: [recipe("tea", "Tea")] }, asked)).toEqual([]);
    expect(differences({ recipes: [recipe("tea", null)] }, asked)).toHaveLength(1);
  });

  test("puts the name of a recipe into the name of the item that teaches it", () => {
    const members = {
      items: [item("note", { name: "How to brew {0}", teachesRecipe: about })],
      recipes: [recipe("tea", "Tea")],
    };
    expect(differences(members, answer(itemRef("note"), "name", [], ["How to brew Tea"]))).toEqual(
      [],
    );
  });
});

test("an enchanted item takes the name and the value that its enchantment gives it", () => {
  const enchantment = {
    enchantment: { ref: { kind: "enchantment", id: "frost" }, levels: [1, 0, 0, 0] },
    changesName: true,
  } as const;
  const sword = (hidden: boolean) =>
    item("sword", {
      value: 40,
      equipment: {
        slots: [],
        usesAllSlots: false,
        twoHanded: false,
        skill: null,
        minimumSkill: null,
        durability: null,
        enchantments: [{ ...enchantment, hidden }],
        builtInEnchantments: [],
        enchantedCost: 25,
      },
    });
  const enchantments = [
    {
      id: "frost",
      name: "Frost",
      itemNamePattern: "Cold {0}",
      icon: null,
      tooltip: { text: null, values: [] },
      slots: [],
      actions: [],
    },
  ];
  const asked = [
    answer(itemRef("sword"), "name", [], ["Cold Name of sword"]),
    answer(itemRef("sword"), "tooltip", [], ["Value: 65"]),
  ];
  expect(differences({ items: [sword(false)], enchantments }, ...asked)).toEqual([]);
  expect(differences({ items: [sword(true)], enchantments }, ...asked)).toEqual([
    expect.stringContaining('the row has "Name of sword"'),
  ]);
});

describe("shop stock", () => {
  const members: Partial<Snapshot> = {
    items: [item("bread"), item("sword")],
    lootLists: [list("food", [group([entry({ item: itemRef("bread"), maxCount: 3 })])])],
    shops: [shop("inn", { lists: [{ ref: listRef("food"), count: 2 }] })],
  };
  const stock = (...lines: string[]) =>
    differences(
      members,
      answer({ kind: "shop", id: "inn" }, "shopStock", ["level=1", "stock=0"], lines),
    );

  test("accepts counts within reach of both rolls", () => {
    expect(stock("2 bread")).toEqual([]);
    expect(stock("6 bread")).toEqual([]);
  });

  test("reports too many, too few and an item the shop cannot have", () => {
    expect(stock("7 bread")).toHaveLength(1);
    expect(stock()).toHaveLength(1);
    expect(stock("2 bread", "1 sword")).toEqual([expect.stringContaining("item sword")]);
  });
});

describe("loot rolls", () => {
  const members: Partial<Snapshot> = {
    items: [item("coin"), item("gem")],
    lootLists: [
      list("chest", [
        group([
          entry({ item: itemRef("coin"), weight: 3, maxCount: 3 }),
          entry({ item: itemRef("gem") }),
        ]),
      ]),
    ],
  };
  const rolls = (...lines: string[]) =>
    differences(members, answer(listRef("chest"), "lootRolls", ["level=1", "rolls=4000"], lines));

  test("accepts rolls near the computed chances", () => {
    expect(rolls("coin 2970 5985", "gem 1030 1030")).toEqual([]);
  });

  test("reports a wrong chance, a wrong count and an item the list lacks", () => {
    expect(rolls("coin 2000 4000", "gem 2000 2000").length).toBeGreaterThan(0);
    expect(rolls("coin 3000 3000", "gem 1000 1000")).toEqual([
      expect.stringContaining("item coin came 3000 times"),
    ]);
    expect(rolls("coin 3000 6000", "gem 1000 1000", "ash 1 1").length).toBeGreaterThan(0);
  });

  test("the bounds never fall below the exact chance", () => {
    // At most one success in 10 rolls at 0.5 has the chance 11 / 1024.
    expect(chanceBound(1, 10, 0.5)).toBeGreaterThan(11 / 1024);
    expect(totalBound(4, 10, { variance: 0.25, min: 0, max: 1 })).toBeGreaterThan(11 / 1024);
    expect(chanceBound(1, 10, 0)).toBe(0);
    expect(chanceBound(10, 10, 1)).toBe(2);
  });
});

test("reports a threshold that differs from the rule", () => {
  const stat: Stat = {
    id: "speech",
    gameId: "speech",
    isAttribute: false,
    used: true,
    name: "Speech",
    shortName: null,
    description: null,
    longDescription: null,
    icon: null,
    affects: [],
    affectsSkills: [],
  };
  const members: Partial<Snapshot> = {
    stats: [stat],
    balance: balance([{ name: "RPGBalance.levelCap", values: [30] }]),
  };
  const asked = (threshold: string) =>
    differences(
      members,
      answer(
        { kind: "stat", id: "speech" },
        "checkThreshold",
        ["level=10", "difficulty=medium"],
        [threshold],
      ),
    );
  expect(asked("30")).toEqual([]);
  expect(asked("60")).toHaveLength(1);
});

test("reports book text that a page shows and no section holds", () => {
  const members = {
    items: [
      item("book", {
        book: {
          text: "First <i>words</i><page>of the text.",
          imageSha256: null,
          gainedStat: null,
          gainedStatAmount: null,
        },
      }),
    ],
  };
  const pages = (...texts: string[]) =>
    differences(members, answer(itemRef("book"), "bookPages", [], texts));
  expect(pages("First words", "of the text.")).toEqual([]);
  expect(pages("First words of the text.", "More")).toHaveLength(1);
  expect(pages("First words")).toHaveLength(1);
});

test("requires an answer for every question the export has to ask", () => {
  const snapshot = snapshotOf({
    items: [item("a"), item("template", { name: null })],
    recipes: [recipe("r", "R")],
    lootLists: [list("l", [])],
    shops: [shop("s", {})],
  });
  const rules = (given: Snapshot) => checkAnswers(indexSnapshot(given)).map(({ rule }) => rule);
  expect(rules(snapshot)).toEqual([
    "answer missing name item",
    "answer missing tooltip item",
    "answer missing name recipe",
    "answer missing lootRolls lootList",
    "answer missing shopStock shop",
  ]);
  const gameAnswers = [
    answer(itemRef("a"), "name", [], ["Name of a"]),
    answer(itemRef("a"), "tooltip", [], []),
    answer({ kind: "recipe", id: "r" }, "name", [], ["R"]),
    answer(listRef("l"), "lootRolls", ["level=1", "rolls=10"], []),
    answer({ kind: "shop", id: "s" }, "shopStock", ["level=1", "stock=0"], []),
  ];
  expect(rules({ ...snapshot, gameAnswers })).toEqual([]);
  // The game throws for the tooltip, and that is a problem of its own.
  const failed = {
    kind: "readFailed",
    owner: itemRef("a"),
    member: "BaseItem.GetEffectsTooltip",
    detail: "",
  } as const;
  const withoutTooltip = gameAnswers.filter((_, index) => index !== 1);
  expect(rules({ ...snapshot, gameAnswers: withoutTooltip, problems: [failed] })).toEqual([]);
  // A template without its spell has a name but nothing to describe.
  const spell = {
    kind: "slate",
    primary: null,
    secondary: null,
    manaCost: 0,
    cooldown: 0,
    slateType: null,
    minimumSkill: null,
  } as const;
  for (const members of [{ spell }, { gameClass: "SlateSpellItemData" }]) {
    const template = { ...snapshot, items: [item("a", members)], gameAnswers: withoutTooltip };
    expect(rules(template)).toEqual([]);
  }
});

test("a sentence may name a number without a field only where the values of tooltips are a gap", () => {
  const gaps = [{ record: "Tooltip", member: "values", reason: "worksDifferently" }] as const;
  const lines = ["Stings for 7 Seconds", "Weight: 3", "Casts Fear up to Level 9"];
  const found = (members: Partial<Snapshot>) =>
    checkAnswers(
      indexSnapshot(
        snapshotOf({
          items: [item("a", { weight: 1 })],
          gameAnswers: [
            answer(itemRef("a"), "name", [], ["Name of a"]),
            answer(itemRef("a"), "tooltip", [], lines),
          ],
          ...members,
        }),
      ),
    ).map(({ message }) => /shows ([\d.]+)/.exec(message)?.[1]);
  expect(found({})).toEqual(["7", "3", "9"]);
  expect(found({ gaps })).toEqual(["3", "9"]);
});

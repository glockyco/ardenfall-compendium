import { describe, expect, test } from "bun:test";
import type { Effect, Item, Snapshot, Weapon } from "../../../contract/generated/snapshot.ts";
import type { Facts } from "../../src/publish/document.ts";
import { answer, item, itemRef } from "../snapshot/support.ts";
import { equipment, page, problemsOf, publish, recipeFor, stat, STATS } from "./support.ts";

function factsOf(row: Item, lines: readonly string[], members: Partial<Snapshot> = {}): Facts {
  const gameAnswers = [answer(itemRef(row.id), "tooltip", [], [...lines])];
  const { documents } = publish({ items: [row], gameAnswers, ...members });
  const [version] = documents[0]?.versions ?? [];
  if (version === undefined) throw new Error("The item has no page.");
  return version.facts;
}

const effects = (lines: readonly string[]) =>
  factsOf(item("a", { name: "Cap", description: "A cap." }), lines).effects.map(
    ({ when, text }) => ({
      when,
      text,
    }),
  );

describe("the tooltip", () => {
  test("its headings, markup and numbers become lines for a player", () => {
    expect(
      effects([
        "A cap.",
        "<b>On Hit:</b> Burns <color=#fff>Target</color> for <b>2.0000001</b> Seconds",
        "Restores 5 Health for Self",
        "Weight: 1",
        "Value: 1",
      ]),
    ).toEqual([
      { when: "On Hit", text: "Burns the target for 2 seconds" },
      { when: "On Hit", text: "Restores 5 Health" },
    ]);
  });

  test("what it writes for one kind of thing makes sense alone", () => {
    expect(
      effects(["Fine Clothing:", "-10 REP", "Restores 150 Health for Self for 3 Seconds"]),
    ).toEqual([
      { when: null, text: "Everyone likes you less while you wear it (-10)" },
      { when: null, text: "Restores 150 Health over 3 seconds" },
    ]);
  });

  test("a place that the game leaves open is dropped, or its whole line", () => {
    expect(effects(["Calls a Level {0} Wolf for {1} Seconds", "Adds {0} to luck"])).toEqual([
      { when: null, text: "Calls a Wolf" },
    ]);
  });
});

describe("what the character changes", () => {
  const written = (kind: "effect" | "enchantment", id: string, low: string, high: string) =>
    [low, high].map((text, at) =>
      answer(
        { kind, id },
        "tooltip",
        [`${kind === "effect" ? "level" : "level1"}=${at === 0 ? 1 : 10}`],
        [text],
      ),
    );
  const effect = (id: string, negative: boolean) =>
    ({ id, name: id, icon: null, hostile: false, negative, minLevel: null, tooltip: null, appliesTo: [], actionClasses: [], changes: [] }) as unknown as Effect; // prettier-ignore
  const growthOf = (facts: Facts) => facts.effects[0]?.grows;

  test("a potion gives a new character less help and more harm", () => {
    const applied = (id: string, level: number) => ({ effect: { kind: "effect" as const, id }, level, lifetime: 9, stacking: null }); // prettier-ignore
    const drink = item("a", {
      name: "Bitter Brew",
      potion: { drinkable: true, radius: 0, effects: [applied("vigor", 40), applied("rot", 6)] } as unknown as Item["potion"], // prettier-ignore
    });
    const { documents } = publish({
      items: [drink],
      effects: [effect("vigor", false), effect("rot", true)],
      gameAnswers: [
        answer(itemRef("a"), "tooltip", [], ["Gives 40 Vigor for 9 Seconds. Takes 6 Health."]),
        ...written("effect", "vigor", "Gives 1 Vigor for 30 Seconds.", "Gives 10 Vigor for 30 Seconds."), // prettier-ignore
        ...written("effect", "rot", "Takes 1 Health.", "Takes 10 Health."),
      ],
    });
    const [line] = documents[0]!.versions[0]!.facts.effects;
    // Alchemy 3 makes half here, so the harm is doubled. The time stays.
    expect(line?.text).toBe("Gives 20 Vigor for 9 seconds. Takes 12 Health.");
  });

  test("an enchantment follows the attribute and the skill of its weapon, but only in the strength that scales", () => {
    const blade = item("a", {
      name: "Ember Blade",
      gameClass: "MeleeItemData",
      weapon: { kind: "melee", damage: 10, bleedChance: null, attribute: { kind: "stat", id: "stat intelligence" } } as unknown as Weapon, // prettier-ignore
      equipment: equipment({
        skill: { kind: "stat", id: "stat marksman" },
        minimumSkill: 0,
        enchantments: [{ enchantment: { ref: { kind: "enchantment", id: "ember" }, levels: [8, 3] }, hidden: false, changesName: null }], // prettier-ignore
      }),
    });
    const row = {
      id: "ember", name: "Ember", itemNamePattern: null, icon: null, tooltip: { text: null, values: null },
      slots: [{ slot: 0, name: null, scalesWithSkill: true }, { slot: 1, name: null, scalesWithSkill: false }],
      actions: [],
    }; // prettier-ignore
    const facts = factsOf(blade, ["Burns for 10 Damage. Lights 3 lamps."], {
      enchantments: [row],
      gameAnswers: [
        answer(itemRef("a"), "tooltip", [], ["Blade", "Burns for 10 Damage. Lights 3 lamps."]),
        ...written("enchantment", "ember", "Burns for 3 Damage. Lights 1 lamps.", "Burns for 12 Damage. Lights 10 lamps."), // prettier-ignore
      ],
    });
    expect(growthOf(facts)?.scale).toEqual({ curve: "enchantment", attribute: "intelligence", skill: "marksman", minimum: 0 }); // prettier-ignore
    // 2 + 8 at half of the strength. Three lamps stay three.
    expect(facts.effects[0]?.text).toBe("Burns for 6 Damage. Lights 3 lamps.");
  });
});

test("a book shows its pages without the marks of the game", () => {
  const book = {
    text: "The road to [Westford]<page>  \r\n\r\n\r\nturns   left.",
    imageSha256: null,
    gainedStat: null,
    gainedStatAmount: null,
  };
  const textMarks = [{ opening: "[", closing: "]", style: { before: "", after: "" } }];
  const { book: shown } = factsOf(item("a", { name: "Guide", book }), [], {
    textMarks: textMarks as unknown as Snapshot["textMarks"],
  });
  expect(shown?.pages).toEqual(["The road to Westford", "turns left."]);
});

test("a recipe names its products by skill and any item that has the property", () => {
  const herb = { kind: "itemTag" as const, id: "herb" };
  const items = [
    item("weak", { name: "Weak Tea" }),
    item("strong", { name: "Strong Tea" }),
    item("mint", { name: "Mint", tags: [herb] }),
    item("sage", { name: "Sage", tags: [herb] }),
    item("sheet", { name: "{0} Recipe", teachesRecipe: { kind: "recipe", id: "r" } }),
  ];
  const published = publish({
    items,
    itemTags: [{ id: "herb", name: "Fresh", tagType: "Alchemy", reputation: [] }],
    recipes: [
      recipeFor("r", "Tea", "weak", {
        products: [
          { item: itemRef("weak"), minimumSkill: 0 },
          { item: itemRef("strong"), minimumSkill: 20 },
        ],
        ingredients: [{ item: null, tag: herb, count: 2 }],
      }),
    ],
  });
  expect(page(published, "tea-recipe").versions[0]?.facts.teaches).toEqual({
    name: "Tea",
    craft: "Cooking",
    skill: "Potion Lore",
    products: [
      { item: { name: "Weak Tea", address: "weak-tea" }, skill: { from: 0, to: 19 } },
      { item: { name: "Strong Tea", address: "strong-tea" }, skill: { from: 20, to: null } },
    ],
    ingredients: [
      {
        count: 2,
        name: "Fresh",
        items: [
          { name: "Mint", address: "mint" },
          { name: "Sage", address: "sage" },
        ],
      },
    ],
  });
});

describe("a weapon", () => {
  const might = { ...stat("might", "Might"), isAttribute: true };
  const mauls = stat("mauls", "Mauls");
  // The game writes 3 at level 1 and 21 at level 10, so 1 and 2 for each level.
  const told = (text: (damage: number) => string) =>
    [1, 10].map((level) =>
      answer(
        { kind: "effect", id: "wound" },
        "tooltip",
        [`level=${level}`, "lifetime=30"],
        [text(1 + 2 * level)],
      ),
    );
  const wound: Effect = {
    id: "wound",
    name: "Wound",
    icon: null,
    hostile: true,
    negative: true,
    minLevel: 0,
    tooltip: { text: "", values: null },
    appliesTo: [],
    actionClasses: ["ModPerSecondEffect"],
    changes: [],
    statChanges: [],
    touches: [],
  };
  const weapon = (members: Partial<Weapon>): Weapon => ({
    kind: "melee",
    damage: 20,
    attribute: { kind: "stat", id: might.id },
    heavyAttackMultiplier: 1.5,
    criticalChance: null,
    criticalMultiplier: null,
    stunChance: 0.3,
    stealthMultiplier: null,
    bleedChance: 0.4,
    bleedMultiplier: 3,
    bleedEffect: {
      effect: { kind: "effect", id: "wound" },
      level: 1,
      lifetime: 2,
      stacking: { type: "None", factor: null, maxLevel: null, addedLevel: null },
    },
    pierceChance: null,
    piercePercent: null,
    staggerMultiplier: null,
    knockback: null,
    heavyKnockback: null,
    speedMultiplier: null,
    canBlock: null,
    canParry: null,
    blockStaminaMultiplier: null,
    falloffDistance: null,
    falloff: null,
    recoverChance: null,
    staysInTargetChance: null,
    ...members,
  });
  const damaging = told((damage) => `Applies ${damage} Damage over 30 Seconds`);
  const shown = (members: Partial<Weapon>, row: Partial<Item> = {}, gameAnswers = damaging) => {
    const facts = factsOf(item("a", { name: "Maul", weapon: weapon(members), ...row }), [], {
      stats: [...STATS, might, mauls],
      effects: [wound],
      gameAnswers,
    });
    return {
      ...facts,
      details: new Map(facts.details.map(({ label, value, note }) => [label, [value, note]])),
    };
  };

  test("a strike stuns and wounds only with a heavy attack, and a shot always can", () => {
    // The weapon wounds at level 3.
    expect([...shown({}).details]).toEqual([
      ["Stun chance", ["30%", "heavy attacks only"]],
      ["Bleed chance", ["40%", "heavy attacks only, 7 damage over 2 s"]],
    ]);
    const bow = shown({ kind: "bow" });
    expect([...bow.details.values()]).toEqual([
      ["30%", null],
      ["40%", "7 damage over 2 s"],
    ]);
    expect([bow.attribute, bow.skill?.name]).toEqual(["Might", "Aim"]);
  });

  test("a wound without damage is left out, and one that the game doesn't describe stops the pages", () => {
    const level = told(() => "Applies 0 Damage over 30 Seconds");
    expect(shown({}, {}, level).details.has("Bleed chance")).toBe(false);
    expect(() => shown({}, {}, [])).toThrow("wound");
  });

  test("a throw says where its damage ends and from where it can be picked up", () => {
    const { details } = shown({
      kind: "thrown",
      falloffDistance: 8,
      falloff: 3,
      recoverChance: 0.6,
      staysInTargetChance: 0,
    });
    expect(details.get("Range")).toEqual(["8 m", "less damage beyond, none from 11 m"]);
    expect(details.get("Chance to pick it up again")).toEqual(["60%", "not from a dead enemy"]);
    const both = shown({ kind: "arrow", recoverChance: 1, staysInTargetChance: 1 });
    expect(both.details.get("Chance to pick it up again")).toEqual(["100%", null]);
    // The bow decides how much its damage counts.
    expect([both.addsToBow, both.attribute]).toEqual([true, null]);
  });

  test("it stays usable when it is broken, and below the skill that it asks for", () => {
    const skill = { kind: "stat" as const, id: mauls.id };
    const maul = shown(
      {},
      {
        gameClass: "MeleeItemData",
        equipment: equipment({ skill, minimumSkill: 15, durability: 60 }),
      },
    );
    expect(maul.details.get("Durability")).toEqual([
      "60",
      "120 hits until it breaks, then 40% of its damage",
    ]);
    expect(maul.skill).toEqual({ name: "Mauls", minimum: 15, isRequired: false });
  });
});

test("a slate needs its skill, and a scroll only gets stronger by it", () => {
  const spells = [
    {
      id: "ball",
      name: "Ball",
      icon: null,
      skill: { kind: "stat", id: "stat aim" },
      illegal: false,
      tooltip: { text: "", values: null },
      slots: [],
      casts: [],
    },
  ] as unknown as Snapshot["spells"];
  const skillOf = (slateType: string, minimumSkill: number | null) => {
    const primary = { ref: { kind: "spell" as const, id: "ball" }, levels: [1] };
    const spell: Item["spell"] = {
      kind: "slate",
      primary,
      secondary: null,
      manaCost: 5,
      cooldown: 0,
      slateType,
      minimumSkill,
    };
    const facts = factsOf(item("a", { name: "Ball", spell }), [], {
      spells,
      stats: [...STATS, { ...stat("aim", "Throwing"), id: "stat aim" }],
    });
    return [facts.attribute, facts.skill];
  };
  expect(skillOf("Slate", 10)).toEqual([
    "Wits",
    { name: "Throwing", minimum: 10, isRequired: true },
  ]);
  expect(skillOf("Scroll", null)).toEqual([
    "Wits",
    { name: "Throwing", minimum: 0, isRequired: false },
  ]);
});

describe("what must not reach a player", () => {
  const members = { items: [item("cap_01", { name: "Cap" })] };

  test("a clean page has no problem", () => {
    expect(problemsOf(members)).toEqual([]);
  });

  test.each([
    ["an asset name", { name: "cap_01" }, "asset name"],
    ["a mark that nothing filled", { type: "{0} Cap" }, "nothing filled"],
    ["markup", { type: "<b>Cap</b>" }, "markup"],
    ["an id", { type: "0123456789abcdef" }, "an id"],
    ["an empty text", { type: "" }, "empty text"],
    ["an address that nobody can read", { address: "Cap_01" }, "no readable address"],
    ["a page without a version", { versions: [] }, "no version"],
  ])("%s is a problem", (_, change, problem) => {
    const problems = problemsOf(members, (documents) =>
      documents.map((document) => ({ ...document, ...change })),
    );
    expect(problems.join("\n")).toContain(problem);
  });

  test("two pages cannot share an address, and a link needs its page", () => {
    expect(problemsOf(members, (all) => [...all, ...all]).join()).toContain("share the address");
    const link = { recipe: { name: "Hat", address: "hat" }, count: 1, as: null };
    const linked = problemsOf(members, (all) =>
      all.map((document) => ({ ...document, uses: { ...document.uses, ingredientOf: [link] } })),
    );
    expect(linked.join()).toContain("leads to no item (hat)");
  });
});

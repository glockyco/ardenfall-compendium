import { describe, expect, test } from "bun:test";
import type { Effect, Item, Snapshot, Weapon } from "../../../contract/generated/snapshot.ts";
import type { Facts } from "../../src/publish/document.ts";
import { answer, item, itemRef } from "../snapshot/support.ts";
import { applied, effect, equipment, page, potion, placed, problemsOf, publish, recipeFor, stat, STATS, written } from "./support.ts"; // prettier-ignore

function factsOf(row: Item, lines: readonly string[], members: Partial<Snapshot> = {}): Facts {
  const gameAnswers = [answer(itemRef(row.id), "tooltip", [], [...lines])];
  const { documents } = publish({ items: [row], gameAnswers, ...members });
  const page = documents.find(({ name }) => name === row.name) ?? documents[0];
  const [version] = page?.versions ?? [];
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
      { when: null, text: expect.stringMatching(/likes you less while you wear it.*-10/) },
      { when: null, text: "Restores 150 Health over 3 seconds" },
    ]);
  });

  test("a place that the game leaves open is dropped, or its whole line", () => {
    expect(effects(["Calls a Level {0} Wolf for {1} Seconds", "Adds {0} to luck"])).toEqual([
      { when: null, text: "Calls a Wolf" },
    ]);
  });
});

describe("a drink that multiplies a stat", () => {
  const drinkOf = (text: string, perLevel: number) => {
    const row = item("a", { name: "Bog Ale", consumeEffects: [applied("daze", 1)] as unknown as Item["consumeEffects"] }); // prettier-ignore
    const change = { stat: { kind: "stat" as const, id: STATS[1]!.id }, isFactor: true, amount: { slot: 0, base: 0, perLevel, rounded: false } }; // prettier-ignore
    const daze = { ...effect("daze"), statChanges: [change] };
    return factsOf(row, [`<b>On Consume:</b> ${text}`], { effects: [daze] }).effects[0]?.text;
  };

  test("says what is left of it, where the game speaks of points", () => {
    expect(drinkOf("Reduces Wits and increases Nerve by 1", -1)).toBe(
      "Reduces Wits to 0 and increases Nerve by 1",
    );
  });

  test("stops the publication when no rule words it", () => {
    expect(() => drinkOf("Reduces Wits and increases Nerve by 1", 0.5)).toThrow("Wits");
    expect(() => drinkOf("Wits fall by 1", -1)).toThrow("Wits");
  });
});

describe("what the character changes", () => {
  const growthOf = (facts: Facts) => facts.effects[0]?.grows;

  test("a potion gives a new character less help and more harm", () => {
    const drink = item("a", {
      name: "Bitter Brew",
      potion: { drinkable: true, radius: 0, effects: [applied("vigor", 40), applied("rot", 6)] } as unknown as Item["potion"], // prettier-ignore
    });
    const { documents } = publish({
      items: [drink],
      effects: [effect("vigor"), effect("rot", true)],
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

  /** What a page says of a potion with these effects, each with its text at the levels 1 and 10. */
  const said = (
    text: string,
    drinkable: boolean,
    ...own: readonly [id: string, level: number, low: string, high: string, negative?: boolean][]
  ) => {
    const { row, tooltip } = potion("a", "Odd Brew", text, own.map(([id, level]) => applied(id, level)), drinkable); // prettier-ignore
    const { documents } = publish({
      items: [row],
      effects: own.map(([id, , , , negative]) => effect(id, negative)),
      gameAnswers: [
        tooltip,
        ...own.flatMap(([id, , low, high]) => written("effect", id, low, high)),
      ],
    });
    return documents[0]!.versions[0]!.facts.effects[0]!.text;
  };

  test("a recipe promises what its potion does", () => {
    const text = "Increases Vigor of Self by 50.";
    const { row, tooltip } = potion("a", "Odd Brew", text, [applied("vigor", 50)]);
    const published = publish({
      items: [row, item("sheet", { name: "Odd Brew Recipe", teachesRecipe: { kind: "recipe", id: "r" } })], // prettier-ignore
      recipes: [recipeFor("r", "Odd Brew", "a")],
      placedItems: [placed("sheet")],
      effects: [effect("vigor")],
      gameAnswers: [
        tooltip,
        { ...tooltip, about: itemRef("sheet") },
        ...written("effect", "vigor", "Increases Vigor of Self by 1", "Increases Vigor of Self by 10"), // prettier-ignore
      ],
    });
    const [sheet, brew] = ["odd-brew-recipe", "odd-brew"].map((address) => page(published, address).versions[0]?.facts.effects); // prettier-ignore
    expect(brew).toMatchObject([{ text: "Increases Vigor by 25." }]);
    expect(sheet).toEqual(brew!);
  });

  test("a potion weakens every effect that its text names, wherever the sentence stands", () => {
    const vigor = ["vigor", 50, "Increases Vigor of Self by 1 for 30 Seconds", "Increases Vigor of Self by 10 for 30 Seconds"] as const; // prettier-ignore
    const breath = ["breath", 50, "Restores 1 Breath for Self for 30 Seconds", "Restores 10 Breath for Self for 30 Seconds"] as const; // prettier-ignore
    const text =
      "Increases Vigor of Self by 50 for 20 Seconds. Restores 50 Breath for Self for 20 Seconds.";
    expect(said(text, true, [...vigor], [...breath])).toBe(
      "Increases Vigor by 25 for 20 seconds. Restores 25 Breath over 20 seconds.",
    );
  });

  test("a thrown potion does to its target what the game wrote about the player", () => {
    const push = ["push", 200, "Knocks back Self with 1 Force", "Knocks back Self with 10 Force"] as const; // prettier-ignore
    const text = "Knocks back Target with 200 Force.";
    expect(said(text, false, [...push, true])).toBe("Knocks back the target with 100 Force.");
    // `GetPotionLevel` turns the share around for a throw that the game counts as help.
    expect(said(text, false, [...push, false])).toBe("Knocks back the target with 400 Force.");
    const stun = ["stun", 1, "Stuns Self for 30 Seconds", "Stuns Self for 30 Seconds", true] as const; // prettier-ignore
    expect(said("Stuns Target for 4 Seconds.", false, [...stun])).toBe("Stuns the target for 4 seconds."); // prettier-ignore
  });

  test("nothing is published while a number has no rule", () => {
    const vigor = ["vigor", 40, "Gives 1 Vigor.", "Gives 10 Vigor."] as const;
    expect(() => said("Gives 40 Vigor. Lights 7 lamps.", true, [...vigor])).toThrow("Odd Brew: Lights 7 lamps."); // prettier-ignore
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

  test("an enchantment that always works doesn't take over what sets off the one above it", () => {
    const named = (id: string, name: string) => ({
      ...{ id, name, itemNamePattern: null, icon: null, tooltip: { text: null, values: null } },
      ...{ slots: [{ slot: 0, name: null, scalesWithSkill: false }], actions: [] },
    });
    const own = (id: string, level: number) => ({ enchantment: { ref: { kind: "enchantment" as const, id }, levels: [level] }, hidden: false, changesName: null }); // prettier-ignore
    const lines = ["<b>On Kill:</b> Restores 4 Mana", "Increases Aim by 2"];
    const { effects: shown } = factsOf(
      item("a", {
        name: "Feast Ring",
        equipment: equipment({ enchantments: [own("feast", 4), own("aim", 2)] }),
      }),
      lines,
      {
        enchantments: [named("feast", "Feast"), named("aim", "Steady Aim")],
        gameAnswers: [
          answer(itemRef("a"), "tooltip", [], lines),
          ...written("enchantment", "feast", "<b>On Kill:</b> Restores 1 Mana", "<b>On Kill:</b> Restores 10 Mana"), // prettier-ignore
          ...written("enchantment", "aim", "Increases Aim by 1", "Increases Aim by 10"),
        ],
      },
    );
    expect(shown.map(({ when, from }) => ({ when, from }))).toEqual([
      { when: "On Kill", from: "Feast" },
      { when: null, from: "Steady Aim" },
    ]);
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
    placedItems: ["mint", "sage", "sheet"].map((id) => placed(id)),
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
    quickAttackStaminaMultiplier: null,
    heavyAttackStaminaMultiplier: null,
    aimingSpeedMultiplier: null,
    parrySeconds: null,
    falloffDistance: null,
    falloff: null,
    recoverChance: null,
    staysInTargetChance: null,
    ...members,
  });
  const damaging = told((damage) => `Applies ${damage} Damage over 30 Seconds`);
  const arrow = item("arrow", {
    name: "Shell Arrow",
    weapon: weapon({ kind: "arrow", damage: 8 }),
  });
  const shown = (members: Partial<Weapon>, row: Partial<Item> = {}, gameAnswers = damaging) => {
    const one = item("a", { name: "Maul", weapon: weapon(members), ...row });
    const facts = factsOf(one, [], {
      items: members.kind === "bow" ? [arrow, one] : [one],
      placedItems: members.kind === "bow" ? [placed(arrow.id)] : [],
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
      ["Stun chance", ["30%", expect.stringContaining("heavy attacks only")]],
      ["Bleed chance", ["40%", expect.stringMatching(/heavy attacks only.* 7 damage over 2 s/)]],
    ]);
    const bow = shown({ kind: "bow" });
    expect([...bow.details.values()]).toEqual([
      ["30%", null],
      ["40%", "7 damage over 2 s"],
    ]);
    expect([bow.attribute, bow.skill?.name]).toEqual(["Might", "Aim"]);
  });

  test("a bow has its own damage, and beside it that of a shot with the first arrow", () => {
    const { damage, shot } = shown({ kind: "bow" });
    expect([damage, shot]).toEqual([
      20,
      { arrow: { name: "Shell Arrow", address: "shell-arrow" }, damage: 28 },
    ]);
    expect(shown({}).shot).toBeNull();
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
    expect(details.get("Range")).toEqual(["11 m", expect.stringMatching(/full damage .*8 m/)]);
    expect(details.get("Chance to pick it up again")).toEqual([
      "60%",
      expect.stringContaining("never from a dead enemy"),
    ]);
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
        equipment: equipment({ skill, minimumSkill: 15, durability: 600 }),
      },
    );
    // It loses half a point with every hit. A player counts the hits and never sees the points.
    expect(maul.details.get("Durability")).toEqual(["1,200 hits", expect.stringContaining("40% of the damage")]); // prettier-ignore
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
    expect(linked.join()).toContain("leads to no item that a page may name (hat)");
  });
});

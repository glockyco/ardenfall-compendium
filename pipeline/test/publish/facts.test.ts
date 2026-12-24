import { describe, expect, test } from "bun:test";
import type { Item, Snapshot } from "../../../contract/generated/snapshot.ts";
import type { Facts } from "../../src/publish/document.ts";
import { answer, item, itemRef } from "../snapshot/support.ts";
import { page, problemsOf, publish, recipeFor } from "./support.ts";

function factsOf(row: Item, lines: readonly string[], members: Partial<Snapshot> = {}): Facts {
  const gameAnswers = [answer(itemRef(row.id), "tooltip", [], [...lines])];
  const { documents } = publish({ items: [row], gameAnswers, ...members });
  const [version] = documents[0]?.versions ?? [];
  if (version === undefined) throw new Error("The item has no page.");
  return version.facts;
}

const effects = (lines: readonly string[]) =>
  factsOf(item("a", { name: "Cap", description: "A cap." }), lines).effects;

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

  test("a place that the game leaves open is dropped, or its whole line", () => {
    expect(effects(["Calls a Level {0} Wolf for {1} Seconds", "Adds {0} to luck"])).toEqual([
      { when: null, text: "Calls a Wolf" },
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
    itemTags: [{ id: "herb", name: "Fresh", tagType: "Alchemy" }],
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
    expect(
      problemsOf(members, (all) =>
        all.map((document) => ({
          ...document,
          uses: { ...document.uses, ingredientOf: [link] },
        })),
      ),
    ).toEqual(["hat: a link leads to no page"]);
  });
});

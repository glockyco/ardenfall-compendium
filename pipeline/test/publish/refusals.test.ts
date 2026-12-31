import { describe, expect, test } from "bun:test";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import { refusals } from "../../src/publish/refusals.ts";
import type { ItemDocument, QuestDocument, Uses, Version } from "../../src/publish/document.ts";
import { item, quest } from "../snapshot/support.ts";
import {
  AS_IN_DEMO,
  person,
  placed,
  problemsOf,
  publishedSite,
  recipeFor,
  village,
} from "./support.ts";

// Every document here is right at first, and then a test spoils one.

const cup = item("cup", { name: "Tin Cup" });
const HIDDEN_QUEST = quest("cut", { name: "The Lost Crown", disabled: true });
const members: Partial<Snapshot> = {
  items: [cup, item("ghost", { name: "Ghost Lantern" })],
  placedItems: [placed("cup")],
  quests: [HIDDEN_QUEST],
};

const change = (part: Partial<ItemDocument>) => (documents: readonly ItemDocument[]) =>
  documents.map((document) => ({ ...document, ...part }));
const changeVersions =
  (spoil: (version: Version) => Version) => (documents: readonly ItemDocument[]) =>
    documents.map((document) => ({ ...document, versions: document.versions.map(spoil) }));
const usedIn = (quest: string | null, text: string): Uses => ({
  ingredientOf: [],
  opens: [],
  quests: [{ quest, text, people: [] }],
});

test("right documents have nothing against them", () => {
  expect(problemsOf(members, undefined, AS_IN_DEMO)).toEqual([]);
});

describe("only declared fields", () => {
  test("a member that nobody declared stops the build, at any depth", () => {
    const spoiled = problemsOf(members, change({ assetId: "x" } as Partial<ItemDocument>));
    expect(spoiled).toContainEqual("tin-cup.assetId: no field is declared for it");
    const deep = changeVersions((version) => ({
      ...version,
      facts: { ...version.facts, secret: 1 },
    }));
    expect(problemsOf(members, deep).join()).toContain("facts.secret: no field is declared");
  });

  test("so does a link that hangs on a member without one", () => {
    const link = { name: "Tin Cup", address: "tin-cup" };
    const spoiled = change({ seeAlso: link } as Partial<ItemDocument>);
    expect(problemsOf(members, spoiled)).toContainEqual(
      "tin-cup.seeAlso: no field is declared for it",
    );
  });
});

describe("what nobody can get", () => {
  const files = {
    items: [cup, item("relic", { name: "Dusty Relic" })],
    placedItems: [placed("cup")],
  };
  test("has a page, and no other page names it or leads there", () => {
    expect(problemsOf(files)).toEqual([]);
    const named = change({ uses: usedIn(null, "The Dusty Relic opens it.") });
    expect(problemsOf(files, named).join()).toContain('it names "Dusty Relic"');
    const link = { recipe: { name: "Dusty Relic", address: "dusty-relic" }, count: 1, as: null };
    const linked = change({ uses: { ...usedIn(null, ""), ingredientOf: [link], quests: [] } });
    expect(problemsOf(files, linked).join()).toContain("leads to no item that a page may name");
  });
});

describe("names of what isn't published", () => {
  test("a quest that the game never creates can't be named, alone or in a sentence", () => {
    const alone = change({ uses: usedIn("The Lost Crown", "It takes one.") });
    expect(problemsOf(members, alone).join()).toContain('the quest "The Lost Crown"');
    const inside = change({ uses: usedIn(null, 'It belongs to "The Lost Crown".') });
    expect(problemsOf(members, inside).join()).toContain('it names "The Lost Crown"');
  });

  test("neither can people, places and items without a proven way", () => {
    const more = {
      ...members,
      people: [{ ...person("p", "Olga"), position: { ...person("p", "").position, x: 5000 } }],
      places: [village("Westford"), village("Farwatch", 5000)],
    };
    for (const name of ["Ghost Lantern", "Olga", "Farwatch"]) {
      const spoiled = change({ uses: usedIn(null, `Bring it to ${name}.`) });
      expect(problemsOf(more, spoiled, AS_IN_DEMO).join()).toContain(`it names "${name}"`);
    }
  });

  test("a book may name anything, because a player reads it in the game", () => {
    const text = "I dreamt of The Lost Crown and the Ghost Lantern.";
    const book = { text, imageSha256: null, gainedStat: null, gainedStatAmount: null };
    const items = [item("diary", { name: "Diary", book })];
    const found = { ...members, items: [...items, ...(members.items ?? [])] };
    expect(problemsOf({ ...found, placedItems: [placed("diary")] })).toEqual([]);
  });

  test("a hidden name inside the longer name of something published is fine", () => {
    const items = [cup, item("plain", { name: "Cup" })];
    expect(problemsOf({ ...members, items }, undefined, AS_IN_DEMO)).toEqual([]);
  });
});

test("a page can't tell what the page of a quest keeps closed", () => {
  const site = publishedSite(members);
  const chosen = { ways: [{ kind: "say", label: "[Break the cup] Oops." }], steps: [] };
  const lost = {
    address: "the-lost-cup",
    name: "The Lost Cup",
    guide: { endings: [{ name: "The cup breaks" }] },
    steps: [{ title: "Find the cup", anyOf: [], choice: { options: [chosen] } }],
  } as unknown as QuestDocument;
  const quests = { ...site.quests, documents: [lost] };
  const found = (text: string) => {
    const spoil = change({ uses: usedIn(null, text) });
    const items = { ...site.items, documents: spoil(site.items.documents) };
    return refusals({ ...site, items, quests }).filter((one) => one.startsWith("tin-cup")); // prettier-ignore
  };
  expect(found("It takes one.")).toEqual([]);
  for (const text of ['It appears after you choose "Break the cup".', "Only if The cup breaks."])
    expect(found(text).join()).toContain("gives a quest away");
});

describe("links that only one page knows", () => {
  const brewing: Partial<Snapshot> = {
    items: [cup, item("leaf", { name: "Mint Leaf" }), item("tea", { name: "Mint Drink" })],
    placedItems: [placed("cup"), placed("leaf")],
    recipes: [
      recipeFor("r", "Mint Drink", "tea", {
        knownAtStart: true,
        ingredients: [{ item: { kind: "item", id: "leaf" }, tag: null, count: 1 }],
      }),
    ],
  };

  test("what a recipe takes and makes has to name the recipe", () => {
    expect(problemsOf(brewing)).toEqual([]);
    const forgotten = (documents: readonly ItemDocument[]) =>
      documents.map((document) => ({ ...document, uses: { ...document.uses, ingredientOf: [] } }));
    expect(problemsOf(brewing, forgotten)).toEqual([
      "mint-drink: Mint Drink takes Mint Leaf, whose page doesn't name the recipe",
    ]);
  });

  test("a use that was read the wrong way round is found", () => {
    const wrong = (documents: readonly ItemDocument[]) =>
      documents.map((document) => {
        if (document.address !== "tin-cup") return document;
        const recipe = { name: "Mint Drink", address: "mint-drink" };
        const ingredientOf = [{ recipe, count: 1, as: null }];
        return { ...document, uses: { ...document.uses, ingredientOf } };
      });
    expect(problemsOf(brewing, wrong)).toEqual(["tin-cup: Mint Drink doesn't take it"]);
  });
});

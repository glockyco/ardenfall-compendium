import { expect, test } from "bun:test";
import { eitherOf, wayCondition } from "../../src/publish/conditions.ts";
import type { Condition, Link } from "../../src/publish/document.ts";
import { UNNAMED } from "../../src/publish/unnamed.ts";

const needs = (text: string, short: string): Condition => ({
  kind: "needs",
  text,
  short,
  ...UNNAMED,
});

test("two ways to get something stand in one sentence", () => {
  const [talk, force] = [needs("Needs Speech 40.", "Speech 40"), needs("Needs Strength 12.", "Strength 12")]; // prettier-ignore
  expect(eitherOf([[talk!], [force!]])).toMatchObject({
    text: "Needs Speech 40 or Strength 12.",
    short: "Speech 40 or Strength 12",
  });
  // What isn't a demand keeps its own sentence.
  const trade = needs("You hand over Lantern Oil.", "Hand over Lantern Oil");
  expect(eitherOf([[talk!], [trade]]).text).toBe("Needs Speech 40. Or: You hand over Lantern Oil.");
});

test("the only way to something links its items once they have an address", () => {
  const links = new Map<string, Link>();
  const way = { text: "Fly there with a Potion of Flight.", items: ["flight"] };
  const condition = wayCondition(way, (id) => links.get(id) ?? null);
  links.set("flight", { name: "Potion of Flight", address: "potion-of-flight" });
  expect(condition.items).toEqual([{ name: "Potion of Flight", address: "potion-of-flight" }]);
});

import { expect, test } from "bun:test";
import { askOf, eitherOf, needCondition } from "../../src/publish/asks.ts";
import { wayCondition } from "../../src/publish/conditions.ts";
import type { Link } from "../../src/publish/document.ts";

const needs = (words: string, form: "has" | "gives" = "has") =>
  needCondition({ ...askOf([], words, []), form }, "Offers it", () => null);

test("two ways to get something stand in one sentence", () => {
  const [talk, force] = [needs("Speech 40"), needs("Strength 12")];
  expect(eitherOf([[talk], [force]])).toMatchObject({
    text: "Needs Speech 40 or Strength 12.",
    short: "Speech 40 or Strength 12",
    ask: { form: "has", words: "Speech 40 or Strength 12", isEither: true },
  });
  // What isn't a demand keeps its own sentence.
  const trade = needs("Lantern Oil", "gives");
  expect(eitherOf([[talk], [trade]])).toMatchObject({
    text: "Needs Speech 40. Or: You hand over Lantern Oil.",
    ask: null,
  });
});

test("the only way to something links its items once they have an address", () => {
  const links = new Map<string, Link>();
  const way = { text: "Fly there with a Potion of Flight.", items: ["flight"] };
  const condition = wayCondition(way, (id) => links.get(id) ?? null);
  links.set("flight", { name: "Potion of Flight", address: "potion-of-flight" });
  expect(condition.items).toEqual([{ name: "Potion of Flight", address: "potion-of-flight" }]);
});

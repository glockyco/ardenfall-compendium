import { expect, test } from "bun:test";
import { eitherOf } from "../../src/publish/conditions.ts";
import type { Condition } from "../../src/publish/document.ts";

const needs = (text: string, short: string): Condition => ({
  kind: "needs",
  text,
  short,
  items: [],
  factions: [],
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

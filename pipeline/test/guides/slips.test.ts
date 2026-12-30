import { expect, test } from "bun:test";
import { slipsIn } from "../../src/guides/slips.ts";

const people = [
  { name: "Old Ada", gender: "Female" },
  { name: "Miller Bo", gender: "Male" },
  { name: "Guard", gender: null },
];
const slips = (text: string) => slipsIn("goose.md", text, { people, traits: ["Scholar"] });

test("a text that calls someone by the wrong pronoun stops, with its line", () => {
  expect(slips("The goose is gone.\nAda lowers his prices.")).toEqual([
    'goose.md, line 2: "his" can\'t be Ada, whom the game calls "her"',
  ]);
});

test("a pronoun can be about somebody else", () => {
  for (const text of [
    "Ada lowers her prices.",
    "Tell him that Ada is dead.",
    "Ada and Bo sell his flour.",
    "The Guard counts his coins.",
    'Ada says "his goose". <!-- talk: Ada, his goose -->',
  ])
    expect(slips(text)).toEqual([]);
});

test("a text that names a trait which nobody can choose stops", () => {
  expect(slips("Take Agility 8 or the Tinkerer trait.")).toEqual([
    "goose.md, line 1: a new character can't choose the trait Tinkerer",
  ]);
  expect(slips("Take the Scholar trait.")).toEqual([]);
});

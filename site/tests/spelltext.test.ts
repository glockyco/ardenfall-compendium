import { expect, test } from "bun:test";
import { growthBy } from "../../pipeline/src/rules/scaling.ts";
import { scaleIn } from "../src/lib/full/character/steps.ts";
import { numbersOf, withNumbers, overAll } from "../src/lib/full/effects.ts";
import { countedText, fixedText, spellText } from "../src/lib/full/spelltext.ts";

test("a spell in our words says which damage it deals and what else it does to the target", () => {
  const text = spellText([
    "Casts a slow moving ball of glue.",
    "Applies 21 Glue Damage on impact. Slows down and applies 2.9 Glue Damage over 3 seconds.",
  ]);
  for (const said of [/ball of glue/, /glue damage/i, /slows the target/, /3 seconds/])
    expect(text).toMatch(said);
});

test("the numbers of a version stay in its row, and a line that only repeats the name falls away", () => {
  const calm = spellText([
    "Casts Calm on the target up to Level 5 on Touch",
    "Forces the target to leave combat for 6 to 15 seconds.",
  ]);
  expect(calm).toMatch(/stop fighting/);
  expect(calm).not.toMatch(/Calm|\d/);
  expect(spellText(["Enhances the Wit attribute by 1 for 60 seconds."])).not.toMatch(/\d/);
  // Nobody has reworded this one.
  expect(spellText(["Turns your boots to glue for 12 seconds."])).toBe("Turns your boots to glue.");
});

test("a number that rounding keeps the same for everyone follows nothing, and its sentence holds it", () => {
  const scale = { curve: "slate" as const, attribute: "wits", skill: "glue_magic", minimum: 5 };
  const effect = (by: number, round: "up" | null) => ({
    text: `Enhances the Luck attribute by ${by} for 60 seconds.`,
    grows: { scale, numbers: [growthBy([0, by], { round }), null] },
  });
  expect(scaleIn(effect(1, "up"))).toBeNull();
  expect(scaleIn(effect(9, "up"))).toEqual(scale);
  expect(scaleIn(effect(1, null))).toEqual(scale);
  const fixed = fixedText([effect(1, "up").text]);
  for (const said of [/Luck/, /\b1\b/, /\b60 s/]) expect(fixed).toMatch(said);
  expect(fixedText(["Casts a ball of glue."])).toBeNull();
});

test("a list has every number of a spell once, in the sentence or behind it", () => {
  const once = (text: string | null, ...numbers: string[]) => expect([...(text?.match(/\d[\d,.]*(?<=\d)/g) ?? [])]).toEqual(numbers); // prettier-ignore
  once(countedText(["Casts Glue on you.", "Makes you 3.9% less detectable for 4 seconds."]), "3.9", "4"); // prettier-ignore
  once(countedText(["Increases Stealth by 5 and Muffles Footsteps by 30% during Rainy weather."]), "5", "30"); // prettier-ignore
  const lineFor = (does: string, effects: string[]) => withNumbers(does, numbersOf([effects], [effects])![0]!); // prettier-ignore
  const wind = ["Summons winds to blow targets away.", "Applies 1336 Knockback on Touch."];
  once(lineFor("Summons winds that blow targets away.", wind), "1,336");
  const calm = ["Forces the target to leave combat for 3 seconds."];
  expect(countedText(calm)).toBeNull();
  once(lineFor("Makes a target stop fighting.", calm), "3");
  const liking = ["Raises the relationship of the target by 39 for 19 seconds."];
  once(lineFor("A target likes you more.", liking), "39", "19");
});

test("several strengths of a spell share a phrase with the range of each number", () => {
  const winds = ["1,336 knockback, for 9 s", "255 knockback, for 9 s", "3,190 knockback, for 9 s"];
  expect(overAll(winds)).toBe("255 to 3,190 knockback, for 9 s");
  expect(overAll(["For 3 s", "26 Frost damage"])).toBeNull();
});

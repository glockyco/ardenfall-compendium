import { expect, test } from "bun:test";
import { growthBy } from "../../pipeline/src/rules/scaling.ts";
import { scaleIn } from "../src/lib/full/character/steps.ts";
import { numbersOf, withNumbers, overAll } from "../src/lib/full/effects.ts";
import { countedText, fixedText, spellText } from "../src/lib/full/spelltext.ts";

test("a hit and what follows it stand in one sentence about what flies", () => {
  expect(
    spellText([
      "Casts a slow moving ball of glue.",
      "Applies 21 Glue Damage on impact. Slows down and applies 2.9 Glue Damage over 3 seconds.",
    ]),
  ).toBe(
    "Shoots a slow ball of glue. It deals Glue damage on a hit, then slows the target and deals more over 3 seconds.",
  );
  expect(
    spellText(["Casts short-range glue spikes across the ground.", "Applies 9 Damage on Hit."]),
  ).toBe("Sends glue spikes a short way along the ground. They deal damage on a hit.");
});

test("a line that only repeats the name falls away, and so do the numbers of the row", () => {
  expect(
    spellText([
      "Casts Calm on the target up to Level 5 on Touch",
      "Forces the target to leave combat for 6 to 15 seconds.",
    ]),
  ).toBe("Makes a target close to you stop fighting.");
  expect(spellText(["Enhances the Wit attribute by 1 for 60 seconds."])).toBe("Raises your Wit.");
});

test("the mood of the game gives way to what happens", () => {
  expect(
    spellText([
      "Glue drips from the sky, muting your boots.",
      "Increases Stealth by 5 and Muffles Footsteps by 30% during Rainy weather.",
    ]),
  ).toBe("In rainy weather, raises your Stealth and quiets your footsteps.");
});

test("a sentence that nobody has reworded stays, without the numbers of the row", () => {
  expect(spellText(["Turns your boots to glue for 12 seconds."])).toBe("Turns your boots to glue.");
  expect(spellText(["Glue drips from the sky."])).toBe("Glue drips from the sky.");
});

test("a summoning spell names what comes", () => {
  expect(spellText(["Summons a Level 2 Snorf for 30 seconds"], "a Snorf")).toBe(
    "Summons a Snorf to fight for you.",
  );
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
  expect(fixedText([effect(1, "up").text])).toBe("Raises your Luck by 1 for 60 seconds.");
  expect(fixedText(["Casts a ball of glue."])).toBeNull();
});

test("a list says a number once, in the sentence that it belongs to", () => {
  expect(countedText(["Casts Glue on you.", "Makes you 3.9% less detectable for 4 seconds."])).toBe(
    "Makes you 3.9% harder to see for 4 s.",
  );
  const cloak = "Increases Stealth by 5 and Muffles Footsteps by 30% during Rainy weather.";
  expect(countedText(["Glue drips from the sky.", cloak])).toBe(
    "In rainy weather, +5 Stealth and 30% quieter footsteps.",
  );
  expect(countedText(["Forces the target to leave combat for 3 seconds."])).toBeNull();
});

test("the numbers of a spell stand behind what it does, and its seconds end the line", () => {
  const lineFor = (does: string, effects: string[]) => withNumbers(does, numbersOf([effects], [effects])![0]!); // prettier-ignore
  const wind = ["Summons winds to blow targets away.", "Applies 1336 Knockback on Touch."];
  expect(lineFor("Summons winds that blow targets away.", wind)).toBe(
    "Summons winds that blow targets away, 1,336 knockback",
  );
  const calm = ["Forces the target to leave combat for 3 seconds."];
  expect(lineFor("Makes a target stop fighting.", calm)).toBe(
    "Makes a target stop fighting for 3 s",
  );
  const both = ["Raises the relationship of the target by 39 for 19 seconds."];
  expect(lineFor("A target likes you more.", both)).toBe(
    "A target likes you more, +39 relationship, for 19 s",
  );
});

test("several strengths of a spell share a phrase with the range of each number", () => {
  const winds = ["1,336 knockback, for 9 s", "255 knockback, for 9 s", "3,190 knockback, for 9 s"];
  expect(overAll(winds)).toBe("255 to 3,190 knockback, for 9 s");
  expect(overAll(["For 3 s", "26 Frost damage"])).toBeNull();
});

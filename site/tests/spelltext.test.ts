import { expect, test } from "bun:test";
import { spellText } from "../src/lib/full/spelltext.ts";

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

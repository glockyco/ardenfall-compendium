import { expect, test } from "bun:test";
import { merged } from "../src/lib/full/effects.ts";
import { shortText, whenText } from "../src/lib/full/effecttext.ts";

test("an effect says how much of what, for one item and for the range of several", () => {
  expect(shortText("Increases Attack Speed by 15%.")).toBe("+15% attack speed.");
  expect(shortText(merged(["Increases Attack Speed by 2.5%.", "Increases Attack Speed by 7%."]))).toBe("+2.5% to 7% attack speed."); // prettier-ignore
  expect(shortText("Enhances the Glue Lore skill by 2.")).toBe("+2 Glue Lore.");
  expect(shortText("+20% Incoming Glue Damage.")).toBe("You take 20% more Glue damage.");
});

test("a protection says that it counts for each hit, and a time what lasts so long", () => {
  expect(shortText(merged(["+1.9 Magic Damage Protection over 3 seconds.", "+3.1 Magic Damage Protection over 3 seconds."]))).toBe("1.9 to 3.1 less magic damage from each hit for 3 s."); // prettier-ignore
  expect(shortText("Applies 2.5 Glue Damage over 10 seconds.")).toBe("2.5 Glue damage over 10 s.");
  expect(shortText("Restores 4.4 Health over 1 second.")).toBe("Restores 4.4 Health.");
});

test("a chance and what comes of it are one sentence", () => {
  expect(shortText("10% chance to stun. Stuns the target for 3 seconds.")).toBe("10% chance to stun for 3 s."); // prettier-ignore
  expect(whenText("When Hit, burns the attacker")).toBe("When you are hit");
});

test("what nobody has reworded stays, sentence by sentence", () => {
  expect(shortText("Turns your boots to glue. Increases Speed by 5%.")).toBe("Turns your boots to glue. +5% speed."); // prettier-ignore
  expect(whenText("Below 50% Glue")).toBe("Below 50% Glue");
});

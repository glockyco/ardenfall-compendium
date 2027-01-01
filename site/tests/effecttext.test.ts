import { join } from "node:path";
import { expect, test } from "bun:test";
import type { GrownText } from "../../pipeline/src/rules/scaling.ts";
import { merged } from "../src/lib/full/effects.ts";
import { shortText } from "../src/lib/full/effecttext.ts";
import { documentsIn, some } from "./pages.ts";

/** Every text in some documents whose numbers can follow the character. */
function* effectsIn(value: unknown): Generator<string> {
  if (value === null || typeof value !== "object") return;
  if ("grows" in value && "text" in value) yield (value as GrownText).text;
  for (const each of Object.values(value)) yield* effectsIn(each);
}
/** What the game spreads over one second happens at once for a player, and nobody sees a tenth of an orb. */
const numbersOf = (text: string) => new Set((text.replace(/^Summons 0\.\d+/, "").match(/\d+(?:\.\d+)?/g) ?? []).filter((one) => one !== "1")); // prettier-ignore

test("our words for an effect keep every number of the game and add none", () => {
  const folders = ["../game-data", "full/documents"].flatMap((folder) => ["items", "spells"].map((kind) => join(import.meta.dirname, folder, kind))); // prettier-ignore
  const effects = new Set(folders.flatMap((folder) => [...effectsIn(documentsIn(folder))]));
  for (const effect of some("effect", [...effects]))
    expect(numbersOf(shortText(effect)), effect).toEqual(numbersOf(effect));
});

test("an effect of several items has the lowest and the highest number", () => {
  const both = merged(["Increases Attack Speed by 2.5%.", "Increases Attack Speed by 7%."]);
  expect(shortText(both)).toMatch(/\+2\.5% to 7% attack speed/i);
});

test("a plus that harms the player isn't told as a gain", () => {
  expect(shortText("+20% Incoming Glue Damage.")).toMatch(/you take 20% more glue damage/i);
  expect(shortText("Reduces Speed by 5%.")).toMatch(/-5% speed/i);
});

test("what nobody has reworded stays", () => {
  expect(shortText("Turns your boots to glue.")).toBe("Turns your boots to glue.");
});

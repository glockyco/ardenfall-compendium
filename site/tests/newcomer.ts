// The numbers that a new character has in the invented documents.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CharacterDocument } from "../../pipeline/src/publish/document.ts";
import { type GrownText, type Scale, shareOf, textAt } from "../../pipeline/src/rules/scaling.ts";

const { curves, stats } = JSON.parse(
  readFileSync(join(import.meta.dirname, "full/documents/character.json"), "utf8"),
) as CharacterDocument;
const startOf = (isAttribute: boolean) => stats.find((stat) => stat.isAttribute === isAttribute)!.start; // prettier-ignore
/** What a new character makes of a number. */
export const newcomer = (scale: Scale) =>
  shareOf(curves[scale.curve]!, scale, { attribute: startOf(true), skill: startOf(false) });
/** What a new character reads of an effect. */
export const forNewcomer = (effect: GrownText) => textAt(effect, newcomer);

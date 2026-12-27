import { character } from "#lib/build.ts";
import { pocketChance } from "../../../../../pipeline/src/rules/scaling.ts";
import { odds } from "../sources.ts";
import { valueOf } from "./learned.svelte.ts";

/** What the chance to pickpocket a thing depends on, besides the thief. */
export type Pocket = Parameters<typeof pocketChance>[1];
const { pockets } = character;
/** What the chance depends on in the reader's character. */
export const pocketStats = [pockets.skill, pockets.attribute];
/** How likely the reader takes it, such as `35%`. */
export const pocketOdds = (pocket: Pocket): string =>
  odds(pocketChance(pockets, pocket, valueOf(pockets.skill), valueOf(pockets.attribute)));

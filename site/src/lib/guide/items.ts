// What a player of the Demo has to know about an item before anything else, where no document says it. sources.md names
// the evidence, and `compare.ts` stops the build when an address is wrong.

export const noBrewing = "You can't brew in the Demo";
/** By the address of the item. For the ingredients it holds that nobody can brew. */
export const demoUses: Readonly<Record<string, string>> = {
  "alchemical-bottle": `${noBrewing}, so you can only sell it.`,
  "alchemical-retort": `${noBrewing}, so you can only sell it.`,
  "yanaki-hair-rope": "The Demo has no anchor points, so you can only sell it.",
};

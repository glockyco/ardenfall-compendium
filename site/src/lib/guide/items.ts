// What a player of the Demo has to know about an item before anything else, where no document says it. sources.md names
// the evidence, and `uses.server.ts` stops the build when an address is wrong.

export const noBrewing = "You can't brew in the Demo";
/** By the address of the item. For the ingredients it holds that nobody can brew. */
export const demoUses: Readonly<Record<string, string>> = {
  "alchemical-bottle": `${noBrewing}, and merchants pay nothing for it.`,
  "alchemical-retort": `${noBrewing}, and merchants pay nothing for it.`,
  torch:
    "It lights the 10 m around you as long as you hold it, and it never burns out. You can't hold a weapon at the same time.",
  "yanaki-hair-rope": "There is nothing in the Demo to tie the rope to, so you can only sell it.",
};
/** What takes a player from the northeast island, which the bubbles reach, to all others. */
export const islandFlight =
  "The flight from the northeast island to all other floating islands takes a Potion of Supreme Speed and 3 Potions of Standard Levitation.";

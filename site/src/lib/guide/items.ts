// What a player of the Demo has to know about an item before anything else, where no document says it. sources.md names
// the evidence, and `uses.server.ts` stops the build when an address is wrong.

export const noBrewing = "You can't brew in the Demo";
/** By the address of the item. For the ingredients it holds that nobody can brew. */
export const demoUses: Readonly<Record<string, string>> = {
  "alchemical-bottle": `${noBrewing}, and merchants pay nothing for it.`,
  "alchemical-retort": `${noBrewing}, and merchants pay nothing for it.`,
  torch:
    "It lights up about 10 m around you while you hold it and doesn't burn out. You can't hold a weapon at the same time.",
  "yanaki-hair-rope": "You can't tie the rope to anything in the Demo, so you can only sell it.",
};
/** What takes a player from the northeast island, which the bubbles reach, to all others. */
export const islandFlight =
  "You need a Potion of Supreme Speed and 3 Potions of Standard Levitation to fly from the northeast island to all other floating islands.";

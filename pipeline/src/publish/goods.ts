import { listed } from "./text.ts";

/** The shelf of everything that has no name of its own, as `WARES` in `places.ts` calls it. */
const OTHERS = "Miscellaneous";
/** So many shelves of a merchant stand in a sentence. */
const SOME = 3;

/** What a merchant sells, by the shelves of the shop, such as `armor, potions, scrolls and more`. */
export function goodsOf(wares: readonly string[]): string {
  // "Miscellaneous" tells nobody what to come for.
  const named = wares.filter((one) => one !== OTHERS);
  const shown = (named.length > 0 ? named : wares.map((one) => `${one} items`)).map((one) =>
    one.toLowerCase(),
  );
  return listed(shown.length > SOME ? [...shown.slice(0, SOME), "more"] : shown, "and");
}

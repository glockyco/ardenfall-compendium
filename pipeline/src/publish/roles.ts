import { isSeveralThings } from "./plural.ts";
import { headOf, withArticle } from "./text.ts";

/** English words for what someone does or is. Whoever has only such a word has no name of their own. */
const ROLES = new Set(
  `adventurer alchemist antiquarian apprentice archer assassin baker bandit bard beggar blacksmith bondservant bookseller
  boy breaker brewer brute butcher businessman captain captive charmer child commander cook corpse cultist deserter
  disciple drunkard dwarf elder elf enchanter farmer fence fisher fisherman fishmonger girl guard guide hand harvester healer
  herbalist herder hermit hunter innkeeper invoker keeper leader looter mage maiden man master member mercenary merchant
  messenger miner monk mourner nobleman noblewoman observer officer outlaw patrol pilgrim pirate priest priestess prisoner raider
  ranger refugee sailor scholar scout servant shopkeeper slave smith smuggler soldier spirit stranger student survivor
  thief trader traveler villager wanderer warrior watcher witch wizard woman worker worshipper`.split(
    /\s+/,
  ),
);

/** Whether someone is only called by what they are, such as a Dock Guard or the Keeper of Westford. */
export function isRole(name: string): boolean {
  // Of the Keeper of Westford, the first word counts, and of a House of Wisdom Member the last one.
  return [headOf(name), name].some((part) => ROLES.has(part.split(" ").at(-1)!.toLowerCase()));
}

/** A thing with its article, such as `the Mill Key` or `the Butcher's Knife`, but `Ann's Key` of someone with a name. */
export function theOwn(name: string): string {
  const owner = /^(.*?)'s? /.exec(name)?.[1];
  return /^The /.test(name) || (owner !== undefined && !isRole(owner)) ? name : `the ${name}`;
}
/** What a player gets, such as `a Mill Key`, `the Butcher's Knife` or `Leather Boots`. */
export const oneItem = (name: string): string =>
  /^The |'s? /.test(name) ? theOwn(name) : isSeveralThings(name, "") ? name : withArticle(name);

// What players typed into the search of the full game or asked on Steam, with the page or the part that answers it. The
// words that lead there are written by hand in `searchlists.ts` and `rulewords.ts`, so an update of the game or a
// new name can break them. A build of real documents stops then. The rules of the search have their own tests with invented entries.
//
//   bun run --cwd site questions <build>
import { join } from "node:path";
import { wordsOf } from "../src/lib/full/plainwords.ts";
import { searcher, type SearchIndex } from "../src/lib/full/search.ts";
import { openProblems, pageWords } from "../src/lib/full/searchlists.ts";
import { bugsPath, galleryPath, guessPath } from "../src/lib/site.ts";

const firstQuest = "/quests/between-a-rock-and-a-hard-place";
const stuck = `${firstQuest}#you-are-stuck-on-the-island-above-bisawa`;
/** Each has to stand among the first four results. */
const QUESTIONS: readonly (readonly [query: string, address: string])[] = [
  ["how do i heal", "/people/zoa"],
  ["gallery", galleryPath],
  ["screenshots", galleryPath],
  ["wallpaper", galleryPath],
  ["guess", guessPath],
  ["game", guessPath],
  ["quiz", guessPath],
  ["best weapon", "/items/kinds/weapons"],
  ["strongest weapon", "/items/kinds/weapons"],
  ["best armor", "/items/kinds/armor"],
  ["axe", "/items/kinds/weapons?q=greataxe"],
  ["axes", "/items/kinds/weapons?q=greataxe"],
  ["sword", "/items/kinds/weapons?q=greatsword"],
  ["good sword", "/items/kinds/weapons?q=greatsword"],
  ["katanas", "/items/kinds/weapons?q=katana"],
  ["knife", "/items/kinds/weapons?q=dagger"],
  ["daggers", "/items/kinds/weapons?q=dagger"],
  ["mace", "/items/kinds/weapons?q=club"],
  ["hammer", "/items/kinds/weapons?q=club"],
  ["bow", "/items/kinds/weapons?type=Longbow"],
  ["ammo", "/items/kinds/weapons?type=Arrow"],
  ["shuriken", "/items/kinds/weapons?type=Throwing%20Star"],
  ["helmet", "/items/kinds/armor?slot=Head"],
  ["hat", "/items/kinds/armor?slot=Head"],
  ["gloves", "/items/kinds/armor?slot=Hands"],
  ["boots", "/items/kinds/armor?slot=Feet"],
  ["pants", "/items/kinds/armor?slot=Legs"],
  ["chestplate", "/items/kinds/armor?slot=Chest"],
  ["robes", "/items/kinds/armor?q=robes"],
  ["necklace", "/items/kinds/jewelry?type=Amulet"],
  ["ring", "/items/kinds/jewelry?type=Ring"],
  ["bag", "/items/kinds/clothes?type=Backpack"],
  ["grenade", "/items/kinds/potions?type=Throwing+potion"],
  ["beer", "/items/kinds/food?type=Alcohol"],
  ["staff", "/items/kinds/magic?form=Stave"],
  ["wand", "/items/kinds/magic?form=Stave"],
  ["scroll", "/items/kinds/magic?form=Scroll"],
  ["letter", "/items/kinds/books?type=Note"],
  ["too dark", "/game-mechanics#night"],
  ["first spell", "/spells"],
  ["best weapon at the start", "/items/kinds/weapons#first"],
  ["best starting weapon", "/items/kinds/weapons#first"],
  ["what to do first", "/first-hour"],
  ["beginner guide", "/first-hour"],
  ["beginner", "/first-hour"],
  ["start", "/first-hour"],
  ["first steps", "/first-hour"],
  ["new player", "/first-hour"],
  ["how do i get down", stuck],
  ["stuck on island", stuck],
  ["floating island", "/places/floating-islands"],
  ["fly to island", "/places/floating-islands"],
  ["the hermit is dead", `${firstQuest}#yogek-is-dead`],
  ["serene end", `${firstQuest}#serene-end`],
  ["first cave", "/places/katsowa-coastal-cavern"],
  ["starting cave", "/places/katsowa-coastal-cavern"],
  ["temple of the flower", "/places/haneyura-temple-of-the-flower"],
  ["ishgana inn", "/people/yurtkeeper-nori"],
  ["replacement lens", "/quests/beneath-the-beacons-glow#get-the-beacon-lens"],
  ["health potion recipe", "/items/simple-potion-of-healing-recipe"],
  ["blacksmith", "/people/metalsmith-sagyo"],
  ["repair", "/people/artisan-ayarva"],
  ["buy a house", "/people/kiyasodan-osoga"],
  ["house", "/people/kiyasodan-osoga"],
  ["guards attack me", "/game-mechanics#bounty"],
  ["i stole something", "/game-mechanics#bounty"],
  ["sell stolen goods", "/game-mechanics#stolen"],
  ["make money", "/game-mechanics#money"],
  ["fast travel", "/game-mechanics#travel"],
  ["levitate", "/spells/levitation"],
  ["lvl up", "/game-mechanics#levels"],
  ["respec", "/game-mechanics#respec"],
  ["demo save", "/game-mechanics#saves"],
  ["orc", "/character#race"],
  ["human", "/character#race"],
  ["changelog", "/about#game"],
  ["bug", bugsPath],
  ["glitch", bugsPath],
  ["broken", bugsPath],
  ["stuck", bugsPath],
  ["GOG", "/about#buy"],
  ["translation", "/about#languages"],
  ["mods", "/game-mechanics#mods"],
  ["vitality", "/game-mechanics#healing"],
  ["blow up the beacon", "/quests/dying-light"],
  ["inventory damage", "/game-mechanics#inventory-numbers"],
  ["damage", "/game-mechanics#fighting"],
  ["fall damage", "/game-mechanics#falling"],
  ["whirlpool damage", "/game-mechanics#whirlpools"],
  ["tooltip", "/game-mechanics#inventory-numbers"],
  ["fog", "/lore/where-does-the-fog-come-from"],
];

/** What the search of a finished site no longer answers, a sentence for each. */
export function unanswered(index: SearchIndex): string[] {
  const find = searcher(index);
  const known = new Set(index.entries.flatMap(([url, , , , , others]) => [url, ...others.map(([, part]) => `${url?.replace(/#.*$/, "")}#${part}`)])); // prettier-ignore
  const gone = [...Object.keys(pageWords), ...openProblems]
    .filter((address) => !known.has(address))
    .map((address) => `searchlists.ts has words for ${address}, which is gone`);
  const missed = QUESTIONS.filter(
    ([query, address]) => !find(query, 4).some(({ url }) => url === address),
  ) // prettier-ignore
    .map(([query, address]) => `"${query}" doesn't lead to ${address}`);
  // The questions about lore hold the names of whoever answers them. A page such as "Bone Charmers" has a name of its own.
  const asked = new Set<string | null | undefined>(index.entries.flatMap(([url, name]) => (url?.startsWith("/lore/") && name.endsWith("?") ? [url] : []))); // prettier-ignore
  const behind = index.entries
    .filter(([url]) => /^\/(?:people|places|creatures)\//.test(url ?? ""))
    .flatMap(([url, name]) =>
      wordsOf(name)
        .filter((word) => word.length > 3)
        .flatMap((word) => {
          const found = find(word, Infinity).map((result) => result.url);
          const at = found.indexOf(url);
          const lore = found.findIndex((one) => asked.has(one));
          return at >= 0 && lore >= 0 && lore < at ? [`"${word}" finds ${found[lore]} before ${name}`] : []; // prettier-ignore
        }),
    );
  return [...gone, ...missed, ...behind];
}

if (import.meta.main) {
  const [build, ...rest] = Bun.argv.slice(2);
  if (!build || rest.length > 0) throw new Error("usage: questions <build>");
  const lost = unanswered(await Bun.file(join(build, "search.json")).json());
  console.log(lost.join("\n") || "Every question has its answer.");
  if (lost.length > 0) process.exit(1);
}

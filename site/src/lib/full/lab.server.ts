// The drafts of the menu and the landing page. Whatever he doesn't choose goes away again.
import type { MenuArt, MenuEntry } from "../menu.ts";
import { rulesRoute } from "../site.ts";
import { picture } from "../pictures.ts";
import { achievements, listPath, shownMedals } from "./achievementlinks.server.ts";
import { homeWorld } from "./homeworld.server.ts";
import { homeGivers } from "./home.server.ts";
import { menuParts } from "./menu.server.ts";
import { photosOf } from "./photos.server.ts";
import { questRegions } from "./questlist.server.ts";

const cut = (id: string) => photosOf("menu", `lab-${id}`).scene!;
const entry = (name: string, href: string, art: MenuArt): MenuEntry => ({ name, href, art });

function parts() {
  const old = new Map(menuParts().groups.flatMap(({ entries }) => entries).map((each) => [each.href, each])); // prettier-ignore
  const artOf = (href: string): MenuArt => old.get(href)!.art;
  const alone = (href: string): MenuArt => ({ ...artOf(href), scene: undefined });
  /** A wide picture for a tile or the large frame, and something round for a small one. */
  const all = {
    quests: { ...entry("Quests", "/quests", { cutout: photosOf("person", "chief-renhai").cutout!, sun: "person", isStanding: true }) }, // prettier-ignore
    map: { ...entry("Map", "/map", { scene: { ...picture("map"), width: 3120, height: 3120 }, isClose: true }) }, // prettier-ignore
    items: entry("Items", "/items", artOf("/items")),
    places: entry("Places", "/places", { scene: cut("places") }),
    people: entry("People", "/people", { scene: cut("people") }),
    creatures: entry("Creatures", "/creatures", { scene: cut("creatures") }),
    factions: entry("Factions", "/factions", { scene: cut("factions") }),
    character: entry("Your character", "/character", { scene: cut("character") }),
    spells: entry("Spells", "/spells", { scene: cut("spells") }),
    rules: entry("Game Mechanics", rulesRoute, { scene: cut("rules") }),
    achievements: entry("Achievements", listPath, { medals: shownMedals() }),
    lore: entry("Lore", "/lore", { scene: cut("lore") }),
    words: entry("Words", "/words", { scene: cut("words") }),
    books: entry("Books", "/items/kinds/books", { scene: cut("books") }),
    pictures: entry("Pictures", "/pictures", { scene: cut("pictures") }),
    where: entry("Where is this?", "/where", { scene: cut("where") }),
  };
  const round = {
    ...all,
    people: entry("People", "/people", alone("/people")),
    creatures: entry("Creatures", "/creatures", alone("/creatures")),
    places: entry("Places", "/places", { scene: cut("r-places") }),
    lore: entry("Lore", "/lore", { scene: cut("r-lore") }),
    spells: entry("Spells", "/spells", {
      cutout: photosOf("menu", "lab-one-spells").cutout!,
      tone: "#1d2c4d",
    }),
    rules: entry("Mechanics", rulesRoute, {
      cutout: photosOf("menu", "lab-one-rules").cutout!,
      tone: "#17423f",
    }),
  };
  const kinds = menuParts().groups.find(({ id }) => id === "items")!.entries;
  /** The groups of the menu and of home. Lore leads to the words, and the pictures lead to the game. */
  const groups = [
    { name: "World", entries: [all.places, all.people, all.creatures, all.factions, all.lore, all.pictures] }, // prettier-ignore
    { name: "Character", entries: [all.character, all.spells, all.rules, all.achievements] },
  ];
  return { all, round, kinds, groups };
}
const own = parts();
export const labMenu = () => ({ ...own, hasMedals: achievements.length > 0 });
export type LabMenu = ReturnType<typeof labMenu>;
export const labHome = () => ({
  givers: homeGivers(),
  world: homeWorld(),
  regions: questRegions().map(({ id, name, picture, quests }) => ({ id, name, picture, quests: quests.map((quest) => quest.id) })), // prettier-ignore
});
export type LabHome = ReturnType<typeof labHome>;

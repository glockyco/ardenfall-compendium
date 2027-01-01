import { demoPath } from "../build.ts";
import { galleryName, galleryPath, guessName, guessPath, rulesRoute } from "../site.ts";
import type { MenuArt, MenuEntry, MenuParts } from "../menu.ts";
import { picture } from "../pictures.ts";
import { achievements, listPath, shownMedals } from "./achievementlinks.server.ts";
import { gallery, guesses, obtainable } from "./documents.server.ts";
import { greeting, wordsPath } from "./glossary.server.ts";
import { kindOf, kindsWith, listUrl } from "./kinds.ts";
import { lorePath, questions } from "./lore.server.ts";
import { photosOf } from "./photos.server.ts";
import { iconUrl } from "./pictures.ts";
import { kindPicture } from "./samples.server.ts";

const routes = Object.keys(import.meta.glob("/src/routes/**/+page.svelte")).map((file) =>
  file.replace(/^\/src\/routes|\/\([^)]+\)|\/\+page\.svelte$/g, ""),
);
/** A page that isn't built yet stays out of the menu. */
const hasPage = ({ href }: MenuEntry) => routes.includes(href);

/** The pictures of a page, chosen by eye with `scripts/menu-pictures.ts`. Only a figure has a sun behind it. */
function painted(id: string, sun?: MenuArt["sun"], isStanding?: true): MenuArt {
  const { scene, cutout } = photosOf("menu", id);
  if (!scene && !cutout) throw new Error(`the photos hold no picture menu/${id}`);
  return {
    ...(scene && { scene }),
    ...(cutout && { cutout, ...(sun && { sun }), ...(isStanding && { isStanding }) }),
  };
}

/** A kind by its picture, or else by its symbol. */
function kindArt(kind: ReturnType<typeof kindsWith>[number]): MenuArt {
  const cutout = kindPicture(kind);
  if (cutout) return { cutout, sun: "thing" };
  const icon = obtainable.items.find((item) => item.icon && kindOf(item.type) === kind)?.icon;
  return { sun: "thing", ...(icon ? { symbol: iconUrl(icon) } : {}) };
}

/** A view chosen by eye, or else whoever says the greeting at the head of the page. */
function wordsArt({ scene, figure }: NonNullable<typeof greeting>): MenuArt {
  if (photosOf("menu", "words").scene) return painted("words");
  return { ...(scene && { scene }), ...(figure && { cutout: figure, sun: "person", isStanding: true }) }; // prettier-ignore
}

/** The game that asks where a picture was taken. Without pictures for it there is none. */
export const guessEntry = (): MenuEntry | null =>
  guesses.length > 0 ? { name: guessName, href: guessPath, art: painted("guesses") } : null;

/** The pages of the menu in their order, each with what stands for it. */
export function menuParts(): MenuParts {
  const kinds = kindsWith(obtainable.items.map(({ type }) => type));
  const world: MenuEntry[] = [
    { name: "Places", href: "/places", art: painted("places") },
    { name: "People", href: "/people", art: painted("people", "person", true) },
    { name: "Creatures", href: "/creatures", art: painted("creatures", "creature") },
    { name: "Factions", href: "/factions", art: painted("factions", undefined, true) },
    ...(questions.size > 0 ? [{ name: "Lore", href: lorePath, art: painted("lore") }] : []),
    ...(greeting ? [{ name: "Language", href: wordsPath, art: wordsArt(greeting) }] : []),
    ...(gallery.length > 0
      ? [{ name: galleryName, href: galleryPath, art: painted("gallery") }]
      : []),
    ...[guessEntry()].filter((entry) => entry !== null),
  ];
  const character: MenuEntry[] = [
    {
      name: "Your character",
      href: "/character",
      art: { ...painted("character"), tone: "#3b1d4a" },
    },
    {
      name: "Spells",
      href: "/spells",
      art: { ...painted("spells"), tone: "#1d2c4d" },
    },
    {
      name: "Game Mechanics",
      href: rulesRoute,
      art: { ...painted("rules"), tone: "#17423f" },
    },
    ...(achievements.length > 0 ? [{ name: "Achievements", href: listPath, art: { medals: shownMedals() } }] : []), // prettier-ignore
  ];
  const first: MenuEntry[] = [
    ...(demoPath ? [{ name: "Demo guide", href: demoPath, art: painted("demo-guide") }] : []),
    { name: "Quests", href: "/quests", art: painted("quests", "person", true) },
    {
      name: "Map",
      href: "/map",
      art: { scene: { ...picture("map"), width: 3120, height: 3120 }, isClose: true },
    },
  ];
  return {
    first: first.filter(hasPage),
    groups: [
      { id: "world", name: "World", entries: world },
      {
        id: "items",
        name: "Items",
        entries: [
          ...kinds.map((kind) => ({ name: kind.short, href: listUrl(kind), art: kindArt(kind) })),
          { name: "All items", href: "/items", art: painted("items", "thing") },
        ],
      },
      { id: "character", name: "Character", entries: character.filter(hasPage) },
    ],
  };
}

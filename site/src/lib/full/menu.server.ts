import { hasGuide, hasQuestPages, isDemo } from "../build.ts";
import type { MenuArt, MenuEntry, MenuParts } from "../menu.ts";
import { picture } from "../pictures.ts";
import { guidePath, rulesPath } from "../site.ts";
import { items } from "./documents.server.ts";
import { kindOf, kindsWith, listUrl } from "./kinds.ts";
import { photosOf } from "./photos.server.ts";
import { iconUrl } from "./pictures.ts";
import { sampleOf } from "./samples.server.ts";

const routes = Object.keys(import.meta.glob("/src/routes/**/+page.svelte")).map((file) =>
  file.replace(/^\/src\/routes|\/\([^)]+\)|\/\+page\.svelte$/g, ""),
);
/** A page that isn't built yet stays out of the menu. */
const hasPage = ({ href }: MenuEntry) =>
  href === guidePath || (href === rulesPath ? hasGuide : routes.includes(href));

/** The pictures of a page, chosen by eye with `scripts/menu-pictures.ts`. */
function painted(id: string, sun?: MenuArt["sun"], isStanding?: true): MenuArt {
  const { scene, cutout } = photosOf("menu", id);
  if (!scene && !cutout) throw new Error(`the photos hold no picture menu/${id}`);
  return {
    ...(scene && { scene }),
    ...(cutout && { cutout }),
    ...(sun && { sun }),
    ...(isStanding && { isStanding }),
  };
}

/** A kind by the thing chosen for it, else by the one that its page starts with, else by its symbol. */
function kindArt(kind: ReturnType<typeof kindsWith>[number]): MenuArt {
  const cutout =
    photosOf("menu", kind.id).cutout ?? photosOf("kind", kind.id).cutout ?? sampleOf(kind)?.picture;
  if (cutout) return { cutout, sun: "thing" };
  const icon = [...items.values()].find((item) => item.icon && kindOf(item.type) === kind)?.icon;
  return icon ? { symbol: iconUrl(icon) } : { sun: "thing" };
}

/** The pages of the menu in their order, each with what stands for it. */
export function menuParts(): MenuParts {
  const kinds = kindsWith([...items.values()].map(({ type }) => type));
  const world: MenuEntry[] = [
    { name: "Places", href: "/places", art: painted("places") },
    { name: "People", href: "/people", art: painted("people", "person", true) },
    { name: "Creatures", href: "/creatures", art: painted("creatures", "creature") },
    { name: "Factions", href: "/factions", art: painted("factions", undefined, true) },
  ];
  const character: MenuEntry[] = [
    {
      name: "Attributes and skills",
      href: "/character",
      art: { ...painted("character"), tone: "#3b1d4a" },
    },
    {
      name: "Spells",
      href: "/spells",
      art: { ...painted("spells"), tone: "#1d2c4d" },
    },
    { name: "Races", href: "/races", art: painted("races", "thing", true) },
    { name: "Traits", href: "/traits", art: painted("traits", "thing", true) },
    { name: "How the game works", href: rulesPath, art: painted("rules") },
  ];
  const first: MenuEntry[] = [
    ...(isDemo ? [{ name: "Demo guide", href: "/demo-guide", art: painted("demo-guide") }] : []),
    {
      ...(hasQuestPages
        ? { name: "Quests", href: "/quests" }
        : { name: "Quest guide", href: guidePath }),
      art: painted("quests", "creature"),
    },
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
          ...kinds.map((kind) => ({ name: kind.title, href: listUrl(kind), art: kindArt(kind) })),
          { name: "All items", href: "/items", art: painted("items", "thing") },
        ],
      },
      { id: "character", name: "Character", entries: character.filter(hasPage) },
    ],
  };
}

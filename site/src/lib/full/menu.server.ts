import { demoPath, isDemo } from "../build.ts";
import { rulesRoute } from "../site.ts";
import type { MenuArt, MenuEntry, MenuParts } from "../menu.ts";
import { picture } from "../pictures.ts";
import { achievements, listPath, shownMedals } from "./achievementlinks.server.ts";
import { items } from "./documents.server.ts";
import { greeting, wordsPath } from "./glossary.server.ts";
import { kindOf, kindsWith, listUrl } from "./kinds.ts";
import { lorePath, pictureFor, questions } from "./lore.server.ts";
import { photosOf } from "./photos.server.ts";
import { placePath } from "./placelinks.ts";
import { regionsInOrder } from "./regionorder.server.ts";
import { iconUrl } from "./pictures.ts";
import { kindPicture } from "./samples.server.ts";

const routes = Object.keys(import.meta.glob("/src/routes/**/+page.svelte")).map((file) =>
  file.replace(/^\/src\/routes|\/\([^)]+\)|\/\+page\.svelte$/g, ""),
);
/** A page that isn't built yet stays out of the menu. */
const hasPage = ({ href }: MenuEntry) => routes.includes(href);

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

/** A kind by its picture, or else by its symbol. */
function kindArt(kind: ReturnType<typeof kindsWith>[number]): MenuArt {
  const cutout = kindPicture(kind);
  if (cutout) return { cutout, sun: "thing" };
  const icon = [...items.values()].find((item) => item.icon && kindOf(item.type) === kind)?.icon;
  return { sun: "thing", ...(icon ? { symbol: iconUrl(icon) } : {}) };
}

/** The pages of the menu in their order, each with what stands for it. */
export function menuParts(): MenuParts {
  const kinds = kindsWith([...items.values()].map(({ type }) => type));
  const medals: MenuEntry[] = achievements.length > 0 ? [{ name: "Achievements", href: listPath, art: { medals: shownMedals() } }] : []; // prettier-ignore
  const world: MenuEntry[] = [
    { name: "Places", href: "/places", art: painted("places") },
    { name: "People", href: "/people", art: painted("people", "person", true) },
    { name: "Creatures", href: "/creatures", art: painted("creatures", "creature") },
    { name: "Factions", href: "/factions", art: painted("factions", undefined, true) },
    ...(questions.size > 0
      ? [
          {
            name: "Lore",
            href: lorePath,
            art: { scene: pictureFor([...questions.values()].at(-1)!) },
          },
        ]
      : []),
    // Whoever says the greeting at the head of the page.
    ...(greeting
      ? [{ name: "Words", href: wordsPath, art: { ...(greeting.scene ? { scene: greeting.scene } : {}), ...(greeting.figure ? { cutout: greeting.figure } : {}), sun: "person", isStanding: true } } satisfies MenuEntry] // prettier-ignore
      : []),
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
    ...(isDemo ? [] : medals),
  ];
  const first: MenuEntry[] = [
    ...(demoPath ? [{ name: "Demo guide", href: demoPath, art: painted("demo-guide") }] : []),
    { name: "Quests", href: "/quests", art: painted("quests", "creature") },
    ...(isDemo ? medals : []),
    {
      name: "Map",
      href: "/map",
      art: { scene: { ...picture("map"), width: 3120, height: 3120 }, isClose: true },
    },
  ];
  const regions = regionsInOrder().map((region) => {
    const { scene } = photosOf("place", region.address);
    return { name: region.name, href: placePath(region), ...(scene ? { scene } : {}) };
  });
  return {
    regions,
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

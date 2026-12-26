import * as guide from "./content.ts";
import type { Fold, Text } from "./content.ts";
import { linked } from "../full/links.ts";
import { links } from "./rules.ts";

/** What the guide names beside the names of the page about the rules. Its own quest is no link. */
const names: Record<string, string> = {
  ...Object.fromEntries(Object.entries(links).filter(([, href]) => /^\/(?!quests\/)/.test(href))),
  Iago: "/people/iago-the-old",
  Yogek: "/people/hermit-yogek",
  "Giant Creature": "/creatures/giant-creature",
  Coratiba: "/creatures/coratiba",
  Coratibas: "/creatures/coratiba",
  "Hollow Horn": "/creatures/hollow-horn",
  Kimashi: "/creatures/kimashi",
  "Red Ogobi": "/creatures/red-ogobi",
  "Blossom of Serenity": "/items/blossom-of-serenity",
  "Mysterious Flower": "/items/mysterious-flower",
  "Vine of Chaos": "/items/vine-of-chaos",
  "Food Store Key": "/items/food-store-key",
  "Throwing Potion of Poison": "/items/throwing-potion-of-poison",
  "Potion of Lesser Enhance Intelligence": "/items/potion-of-enhance-intelligence",
  "Potions of Lesser Slowfall": "/items/potion-of-lesser-slowfall",
  "Underground Preservium": "/places/underground-preservium",
};

/** Links each page where a step or a part of the guide names it first. Every part needs its own. */
function linker() {
  const seen = new Set<string>();
  return (text: Text): Text => {
    const written = typeof text === "string" ? [text] : text;
    return written.flatMap((part) => {
      if (typeof part !== "string") return [part];
      const open = Object.entries(names).filter(([, href]) => !seen.has(href));
      return linked(
        part,
        open.map(([name, href]) => ({ name, href })),
      ).map((piece) => {
        const { text: said, href } = piece;
        if (href === undefined || seen.has(href)) return said;
        seen.add(href);
        return { text: said, href };
      });
    });
  };
}

const inFold = (link: (text: Text) => Text) => (fold: Fold) => ({
  ...fold,
  ...(fold.body ? { body: fold.body.map(link) } : {}),
});

/** The texts of the guide with their links. A step or an ending is one part, with all that it folds away. */
export const linkedGuide = {
  intro: linker()(guide.intro),
  steps: guide.steps.map((step) => {
    const link = linker();
    return { ...step, body: step.body.map(link), folds: step.folds.map(inFold(link)) };
  }),
  endings: guide.endings.map((ending) => {
    const link = linker();
    const { route, finish } = ending;
    return {
      ...ending,
      body: ending.body.map(link),
      ...(route
        ? { route: { ...route, stops: route.stops.map((stop) => ({ ...stop, body: stop.body.map(link) })) } } // prettier-ignore
        : {}),
      ...(finish ? { finish: link(finish) } : {}),
      folds: ending.folds.map(inFold(link)),
      after: ending.after.map(link),
    };
  }),
  goldIntro: guide.goldIntro.map(linker()),
  hermitDead: guide.hermitDead.map(linker()),
  achievements: guide.achievements.map(([name, how]) => [name, linker()(how)] as const),
};

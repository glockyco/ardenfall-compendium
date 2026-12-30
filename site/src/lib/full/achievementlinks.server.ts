import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AchievementsDocument } from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { endings, toneOf } from "#lib/guide/content.ts";
import { guidePath } from "#lib/site.ts";
import { documentsFolder } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import type { Medal } from "./medal.ts";
import { achievementPhoto } from "./photos.server.ts";

const file = join(documentsFolder, "achievements.json");
/** A game whose achievements nobody has written about has no pages about them. */
export const told = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as AchievementsDocument)
  : undefined;

export const listPath = "/achievements";
const colorOf = (explained: string | undefined) => {
  const ending = endings.find(({ id }) => `/${explained}` === `${guidePath}#${id}`);
  return ending && toneOf(ending.pin);
};

/** All of them, in the order of the list. */
export const achievements = (told?.all ?? []).map(({ key, address, name, texts, explained, group, isSecret }) => {
  /** Where the list shows it. A page that explains it leads there, and not to itself. */
  const entry = `${listPath}#${address}`;
  const [first] = explained;
  return {
    key,
    address,
    name,
    line: texts[0]!.text.replace(/\.$/, ""),
    // A list in groups says itself all that a player has to know.
    href: group !== null ? entry : first === undefined ? `${listPath}/${address}` : `/${first}`,
    entry,
    /** The pages that it is about, and the endings that give it. */
    about: explained.map((page) => `/${page}`),
    /** Whether it gives away how a quest can end. Then it stays closed until a reader asks for it. */
    isSecret,
    icon: achievementPhoto(address, "icon").src,
    tone: colorOf(first),
  };
}); // prettier-ignore

/** Those that a quest can make impossible, with all that the list says of them. */
export const missable = (told?.all ?? []).filter(({ isMissable }) => isMissable).map(({ address, name, texts }) => ({ name, texts, entry: `${listPath}#${address}`, icon: achievementPhoto(address, "icon").src })); // prettier-ignore

/** All of them for `Medals`, which says nothing about keys. */
export const medals = () =>
  achievements.map(({ address, name, line, href, icon, tone }): Medal => ({ address, name, line, href, icon, tone })); // prettier-ignore

/** Where an achievement is explained, by its address. */
export const achievementUrl = (address: string): string | undefined =>
  achievements.find((one) => one.address === address)?.href;

/** Those with a page of their own. */
export const withGuides = (told?.all ?? []).flatMap(({ guide, address }) => (guide ? [address] : [])); // prettier-ignore

/** Those that stand for all of them on a tile, chosen by eye. The middle one is in front. */
const SHOWN = isDemo
  ? ["a-gift-to-the-sea", "thief", "civilization-at-last"]
  : ["homecooked-meal", "grandmaster", "piercing-from-the-heavens"];
/** Those chosen, and others in place of any that the game no longer has. */
export function shownMedals(): string[] {
  const open = achievements.filter(({ isSecret }) => !isSecret);
  const chosen = SHOWN.flatMap((address) => open.find((one) => one.address === address) ?? []);
  return [...new Set([...chosen, ...open])].slice(0, SHOWN.length).map(({ icon }) => icon);
}

/** What the page of a quest says about its achievements. How many there are gives no ending away. */
export function awardsOf(quest: string): Piece[] | null {
  const path = `/quests/${quest}`;
  if (isDemo)
    return told && path === guidePath
      ? [{ text: "The Demo has seven more " }, { text: "achievements", href: listPath }, { text: "." }] // prettier-ignore
      : null;
  const count = achievements.filter(({ about }) => about.some((page) => page.split("#")[0] === path)).length; // prettier-ignore
  if (count === 0) return null;
  const words = count === 1 ? "1 achievement" : `${count} achievements`;
  return [
    { text: "This quest has " },
    { text: words, href: `${listPath}#${quest}` },
    { text: "." },
  ];
}

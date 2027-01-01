import type { AchievementsDocument } from "../../../../pipeline/src/publish/document.ts";
import { documentIn } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { achievementPhoto } from "./photos.server.ts";

export const told = documentIn<AchievementsDocument>("achievements");

export const listPath = "/achievements";

/** All of them, in the order of the list. */
export const achievements = told.all.map(({ address, name, texts, explained, isSecret }) => ({
    address,
    name,
    line: texts[0]!.text.replace(/\.$/, ""),
    /** Where the list shows it, which says all that a player has to know. */
    href: `${listPath}#${address}`,
    /** The pages that it is about, and the endings that give it. */
    about: explained.map((page) => `/${page}`),
    /** Whether it gives away how a quest can end. Then it stays closed until a reader asks for it. */
    isSecret,
    icon: achievementPhoto(address, "icon").src,
})); // prettier-ignore

/** Those that a quest can make impossible, with all that the list says of them. */
export const missable = told.all.filter(({ isMissable }) => isMissable).map(({ address, name, texts }) => ({ name, texts, entry: `${listPath}#${address}`, icon: achievementPhoto(address, "icon").src })); // prettier-ignore

/** Where an achievement is explained, by its address. */
export const achievementUrl = (address: string): string | undefined =>
  achievements.find((one) => one.address === address)?.href;

/** Those that stand for all of them on a tile, chosen by eye. The middle one is in front. */
const SHOWN = ["homecooked-meal", "grandmaster", "piercing-from-the-heavens"];
/** Those chosen, and others in place of any that the game no longer has. */
export function shownMedals(): string[] {
  const open = achievements.filter(({ isSecret }) => !isSecret);
  const chosen = SHOWN.flatMap((address) => open.find((one) => one.address === address) ?? []);
  return [...new Set([...chosen, ...open])].slice(0, SHOWN.length).map(({ icon }) => icon);
}

/** What the page of a quest says about its achievements. How many there are gives no ending away. */
export function awardsOf(quest: string): Piece[] | null {
  const path = `/quests/${quest}`;
  const count = achievements.filter(({ about }) => about.some((page) => page.split("#")[0] === path)).length; // prettier-ignore
  if (count === 0) return null;
  const words = count === 1 ? "1 achievement" : `${count} achievements`;
  return [
    { text: "This quest has " },
    { text: words, href: `${listPath}#${quest}` },
    { text: "." },
  ];
}

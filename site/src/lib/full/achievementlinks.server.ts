import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AchievementsDocument } from "../../../../pipeline/src/publish/document.ts";
import { endings, toneOf } from "#lib/guide/content.ts";
import { guidePath } from "#lib/site.ts";
import { documentsFolder } from "./documents.server.ts";
import type { Medal } from "./medal.ts";
import { achievementPhoto } from "./photos.server.ts";

const file = join(documentsFolder, "achievements.json");
/** A game whose achievements nobody has written about has no pages about them. */
export const told = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as AchievementsDocument)
  : undefined;

export const listPath = "/achievements";
const colorOf = (explained: string | null) => {
  const ending = endings.find(({ id }) => `/${explained}` === `${guidePath}#${id}`);
  return ending && toneOf(ending.pin);
};

/** All of them, in the order in which one character can get them. */
export const achievements = (told?.all ?? []).map(({ key, address, name, action, explained }) => ({
  key,
  address,
  name,
  line: action,
  href: explained === null ? `${listPath}/${address}` : `/${explained}`,
  /** Where the list shows it. A page that explains it leads there, and not to itself. */
  entry: `${listPath}#${address}`,
  icon: achievementPhoto(address, "icon").src,
  tone: colorOf(explained),
}));

/** All of them for `Medals`, which says nothing about keys. */
export const medals = () =>
  achievements.map(({ address, name, line, href, icon, tone }): Medal => ({ address, name, line, href, icon, tone })); // prettier-ignore

/** Where an achievement is explained, by its address. */
export const achievementUrl = (address: string): string | undefined =>
  achievements.find((one) => one.address === address)?.href;

/** The achievement that the game gives under this key. A quest names it by that. */
export function achievementAt(key: string) {
  const found = achievements.find((one) => one.key === key);
  if (!found) throw new Error(`nobody has written about the achievement ${key}`);
  return found;
}

/** Those with a page of their own. */
export const withGuides = (told?.all ?? []).flatMap(({ guide, address }) => (guide ? [address] : [])); // prettier-ignore

/** The three that stand for all of them on a tile, the middle one in front. */
export function shownMedals(): string[] {
  return ["a-gift-to-the-sea", "thief", "civilization-at-last"].map((address) => {
    const icon = achievements.find((one) => one.address === address)?.icon;
    if (!icon) throw new Error(`there is no icon of the achievement ${address}`);
    return icon;
  });
}

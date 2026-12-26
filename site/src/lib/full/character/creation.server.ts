import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CreationDocument, Reward } from "../../../../../pipeline/src/publish/document.ts";
import { castUrl, lookOf } from "../cast.server.ts";
import { photosOf } from "../photos.server.ts";
import { documentsFolder } from "../documents.server.ts";
import type { Piece } from "../links.ts";
import { figureOf, viewOf, type Look } from "../photos.ts";
import { questUrl } from "../quests.server.ts";

/** What a player chooses for a new character. */
export const creation = JSON.parse(
  readFileSync(join(documentsFolder, "creation.json"), "utf8"),
) as CreationDocument;

/** One reward as a row. */
export interface RewardRow {
  id: string;
  name: string;
  href: string | undefined;
  look: Look | undefined;
  lines: Piece[][];
}
/** The item itself, a pile of the money, or else the place or whoever gives it. */
const lookFor = ({ kind, item, page, places }: Reward): Look =>
  (item?.address && lookOf(item.address)) ||
  (kind === "money" && lookOf("diyuul-pile")) ||
  (page && figureOf(page.kind, photosOf(page.kind, page.address).cutout)) ||
  places.flatMap(({ address }) => viewOf(photosOf("place", address).scene) ?? [])[0] ||
  "";
export function rowOf(reward: Reward): RewardRow {
  const { kind, text, item, from, page, places, quest, also, instead } = reward;
  const who = page && castUrl(page);
  const url = quest === null ? undefined : questUrl(quest);
  // Another way is about its quest. Everything else is what someone gives.
  const isWay = kind === "way" && quest !== null;
  // Each place has a shortcut of its own. "Between" or a bare "and" would read as a way from one to the other.
  const first = places.length > 1 ? ", one each in " : " in ";
  const at = places.flatMap(({ name, address }, index) => [
    { text: index === 0 ? first : index === places.length - 1 ? " and " : ", " },
    { text: name, href: `/places/${address}` },
  ]);
  const lines: Piece[][] = [
    ...(isWay ? [[{ text }]] : []),
    ...(from === null ? [] : [[{ text: from, ...(who ? { href: who } : {}) }, ...at]]),
    ...(isWay || quest === null ? [] : [[{ text: quest, ...(url ? { href: url } : {}) }]]),
    ...(instead.length > 0 ? [[{ text: `Or with ${instead.join(" or ")}` }]] : []),
    ...(also.length > 0 ? [[{ text: `Also needs ${also.join(" and ")}` }]] : []),
  ];
  return {
    id: `${text} ${from} ${quest}`,
    name: isWay ? quest : text,
    href: isWay ? url : item?.address ? `/items/${item.address}` : undefined,
    look: lookFor(reward),
    lines,
  };
}

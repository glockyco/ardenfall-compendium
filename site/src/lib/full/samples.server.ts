import type { ItemDocument } from "../../../../pipeline/src/publish/document.ts";
import { items } from "./documents.server.ts";
import { recipesOf } from "./itemsources.server.ts";
import { kindOf, type Kind } from "./kinds.ts";
import { photosOf } from "./photos.server.ts";
import { isLong, type Photo } from "./photos.ts";
import { confirmed } from "./sources.ts";

/** What stands for a kind, if there is one: what a reader expects first under its title. */
const typical: Record<string, (item: ItemDocument) => boolean> = {
  weapons: ({ type }) => type === "Light Weapon",
  armor: ({ type, versions }) => type !== "Mage Armor" && versions[0]!.facts.slot === "Chest",
  clothes: ({ type }) => type === "Clothing",
  food: ({ type, versions }) =>
    type === "Food" && versions.some((version) => recipesOf(version).length > 0),
  keys: ({ type }) => type === "Key",
};
const waysTo = ({ versions }: ItemDocument) =>
  versions.reduce((sum, { sources }) => sum + confirmed(sources).length, 0);

/** The one of a kind that players come across most often, with its picture. */
export function sampleOf(kind: Kind): { item: ItemDocument; picture: Photo } | undefined {
  const isTypical = typical[kind.id] ?? (() => true);
  return [...items.values()]
    .filter(({ type }) => kindOf(type) === kind)
    .flatMap((item) => {
      const picture = photosOf("item", item.address).cutout;
      return picture && !isLong(picture) && waysTo(item) > 0 ? [{ item, picture }] : [];
    })
    .toSorted(
      (a, b) =>
        Number(isTypical(b.item)) - Number(isTypical(a.item)) ||
        waysTo(b.item) - waysTo(a.item) ||
        a.item.name.localeCompare(b.item.name, "en"),
    )[0];
}

/** The picture of a kind, the same in the menu, on home and on Items: the thing chosen for it, or else a typical one. */
export const kindPicture = (kind: Kind): Photo | undefined =>
  photosOf("menu", kind.id).cutout ?? photosOf("kind", kind.id).cutout ?? sampleOf(kind)?.picture;

import { achievements, listPath } from "#lib/full/achievementlinks.server.ts";
import { creatures, items, people, placeDocuments, spells } from "#lib/full/documents.server.ts";
import { menuParts } from "#lib/full/menu.server.ts";
import { photosOf, questScene } from "#lib/full/photos.server.ts";
import { placesInOrder } from "#lib/full/placeviews.server.ts";

const { first, groups } = menuParts();
const entries = [...first, ...groups.flatMap(({ entries }) => entries)];
const artOf = (href: string) => entries.find((entry) => entry.href === href)!.art;

/** What the compendium holds, with a link to each kind. */
export const load = () => ({
  holds: [
    { name: `${items.size} items`, href: "/items", art: artOf("/items") },
    { name: `${spells.size} spells`, href: "/spells", art: artOf("/spells") },
    { name: `${creatures.size} creatures`, href: "/creatures", art: artOf("/creatures") },
    { name: `${people.size} people`, href: "/people", art: artOf("/people") },
    {
      name: `${placesInOrder()?.length ?? placeDocuments.size} places`,
      href: "/places",
      art: artOf("/places"),
    },
    { name: `${achievements.length} achievements`, href: listPath, art: artOf(listPath) },
  ],
  played: photosOf("place", "strange-cavern").scene,
  written: questScene("between-a-rock-and-a-hard-place"),
});

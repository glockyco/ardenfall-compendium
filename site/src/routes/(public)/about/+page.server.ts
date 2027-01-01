import { achievements, listPath } from "#lib/full/achievementlinks.server.ts";
import { creatures, items, people, placeDocuments, spells } from "#lib/full/documents.server.ts";
import { menuParts } from "#lib/full/menu.server.ts";
import { questScene } from "#lib/full/photos.server.ts";
import { picture } from "#lib/pictures.ts";

const { first, groups } = menuParts();
const entries = [...first, ...groups.flatMap(({ entries }) => entries)];
/** One kind of page with their number. */
const kindOf = (href: string, count: number, name: string) => {
  const { art } = entries.find((entry) => entry.href === href)!;
  return { name: `${count} ${name}`, href, art };
};

/** What the compendium holds, with a link to each kind. */
export const load = () => ({
  holds: [
    kindOf("/items", items.size, "items"),
    kindOf("/spells", spells.size, "spells"),
    kindOf("/creatures", creatures.size, "creatures"),
    kindOf("/people", people.size, "people"),
    kindOf("/places", placeDocuments.size, "places"),
    kindOf(listPath, achievements.length, "achievements"),
  ],
  // Whether something frees the way through these vines was one of the things that only a test could tell.
  played: picture("frost-vines"),
  written: questScene("between-a-rock-and-a-hard-place"),
});

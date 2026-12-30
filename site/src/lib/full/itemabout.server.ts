import type { ItemDocument } from "../../../../pipeline/src/publish/document.ts";
import type { AboutVersion } from "./facts.ts";
import { offerOf } from "./selling.server.ts";
import { idOf } from "./sources.ts";
import { detailsOf } from "./weapons.server.ts";

/** The versions of an item with what the browser needs for their numbers. The text of a book stays on its page. */
export const aboutVersions = ({ address, type, versions }: ItemDocument): AboutVersion[] =>
  versions.map((version) => {
    const { book: _, teaches, ...given } = version.facts;
    // The effects of a recipe are those of what it makes, and nobody drinks or eats the recipe.
    const effects = given.effects.map((effect) => ({ ...effect, when: teaches ? null : effect.when })); // prettier-ignore
    const facts = { ...given, effects };
    return {
      id: idOf(version),
      name: version.name,
      label: version.label,
      facts: { ...facts, details: detailsOf(address, facts) },
      offer: offerOf(type, version),
    };
  });

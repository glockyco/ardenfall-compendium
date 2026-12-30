import type { ItemDocument } from "../../../../pipeline/src/publish/document.ts";
import { effectsIn } from "./effects.ts";
import type { AboutVersion } from "./facts.ts";
import { offerOf } from "./selling.server.ts";
import { idOf } from "./sources.ts";
import { detailsOf } from "./weapons.server.ts";

/** The versions of an item with what the browser needs for their numbers. The text of a book stays on its page. */
export const aboutVersions = ({ address, type, versions }: ItemDocument): AboutVersion[] =>
  versions.map((version) => {
    const { book: _, teaches: __, ...given } = version.facts;
    const facts = { ...given, effects: effectsIn(version.facts) };
    return {
      id: idOf(version),
      name: version.name,
      label: version.label,
      facts: { ...facts, details: detailsOf(address, facts) },
      offer: offerOf(type, version),
    };
  });

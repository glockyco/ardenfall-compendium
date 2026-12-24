import type { Plays } from "../reach/plays.ts";
import type { Audience } from "../reach/reach.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { SpellDocument } from "./document.ts";
import { publishItems, type PublishedItems } from "./items.ts";
import { publishCast, type PublishedCast } from "./people.ts";
import { publishPlaces, type PublishedPlaces } from "./places.ts";
import { publishSpells } from "./spells.ts";

/** Every document of a site. */
export interface Published {
  readonly items: PublishedItems;
  readonly places: PublishedPlaces;
  readonly cast: PublishedCast;
  readonly spells: readonly SpellDocument[];
}

export function publishSite(loaded: LoadedSnapshot, audience: Audience, plays: Plays): Published {
  const items = publishItems(loaded, audience, plays);
  const places = publishPlaces(items);
  return { items, places, cast: publishCast(items, places), spells: publishSpells(items) };
}

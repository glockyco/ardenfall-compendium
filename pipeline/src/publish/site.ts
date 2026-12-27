import type { Plays } from "../reach/plays.ts";
import type { Audience } from "../reach/reach.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { AchievementsDocument, SpellDocument } from "./document.ts";
import { type PublishedFactions, publishFactions } from "./factions.ts";
import { publishItems, type PublishedItems } from "./items.ts";
import { publishCast, type PublishedCast } from "./people.ts";
import { publishPlaces, type PublishedPlaces } from "./places.ts";
import { type PublishedQuests, publishQuests } from "./quest-pages.ts";
import { publishSpells } from "./spells.ts";

/** Every document of a site. */
export interface Published {
  readonly items: PublishedItems;
  readonly places: PublishedPlaces;
  readonly cast: PublishedCast;
  readonly spells: readonly SpellDocument[];
  readonly factions: PublishedFactions;
  readonly quests: PublishedQuests;
  /** Null as long as no written text tells of them. */
  readonly achievements: AchievementsDocument | null;
}

export function publishSite(loaded: LoadedSnapshot, audience: Audience, plays: Plays): Published {
  const items = publishItems(loaded, audience, plays);
  const places = publishPlaces(items);
  const cast = publishCast(items, places);
  const factions = publishFactions(items, places, cast);
  const quests = publishQuests(items, places);
  return {
    items,
    places,
    cast,
    spells: publishSpells(items),
    factions,
    quests,
    achievements: null,
  };
}

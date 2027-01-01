import type { Wording } from "./wording.ts";
import type { Plays } from "../reach/plays.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type {
  AchievementsDocument,
  BugDocument,
  EnchantmentDocument,
  LoreDocument,
  WrittenDocument,
  SpellDocument,
  WordDocument,
} from "./document.ts";
import { publishEnchantments } from "./enchantments.ts";
import { type PublishedFactions, publishFactions } from "./factions.ts";
import { publishItems, type PublishedItems } from "./items.ts";
import { publishCast, type PublishedCast } from "./people.ts";
import { publishPlaces, type PublishedPlaces } from "./places.ts";
import { type PublishedQuests, publishQuests } from "./quest-pages.ts";
import { publishSpells } from "./spells.ts";
import { publishWords } from "./words.ts";

/** Every document of a site. */
export interface Published {
  readonly items: PublishedItems;
  readonly places: PublishedPlaces;
  readonly cast: PublishedCast;
  readonly spells: readonly SpellDocument[];
  readonly factions: PublishedFactions;
  readonly quests: PublishedQuests;
  /** The words of the world that the game explains itself. */
  readonly words: readonly WordDocument[];
  readonly enchantments: readonly EnchantmentDocument[];
  /** Null as long as no written text tells of them. */
  readonly achievements: AchievementsDocument | null;
  /** The same. */
  readonly lore: LoreDocument | null;
  /** The same. */
  readonly start: WrittenDocument | null;
  /** The ways up to the floating islands, each step with the name of one. The same. */
  readonly islands: WrittenDocument | null;
  /** The known bugs of the game, in the order of the page. */
  readonly bugs: readonly BugDocument[];
}

export function publishSite(loaded: LoadedSnapshot, plays: Plays, wording: Wording): Published {
  const items = publishItems(loaded, plays, wording);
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
    words: publishWords({ items, cast }),
    enchantments: publishEnchantments(items),
    achievements: null,
    lore: null,
    start: null,
    islands: null,
    bugs: [],
  };
}

import type { Icon } from "../../../contract/generated/snapshot.ts";

// The documents that the site renders. Every string is worded for players here, in the pipeline, so the
// site only lays it out. A value that an item lacks is null, and a list that has nothing is empty.

/** A name on a page, with the address of its own page when it has one. */
export interface Link {
  readonly name: string;
  readonly address: string | null;
}

export interface ItemDocument {
  readonly kind: "item";
  /** Readable and stable, such as `potion-of-luck`. It holds no id. */
  readonly address: string;
  readonly name: string;
  /** What tells the page apart from another one with the same name, such as `light armor`. */
  readonly addition: string | null;
  /** The other names of its versions, for the search. */
  readonly alsoCalled: readonly string[];
  /** What kind of thing it is, such as `Shortbow` or `Throwing potion`. */
  readonly type: string;
  readonly icon: Icon | null;
  /** The plain version first, then from weak to strong. */
  readonly versions: readonly Version[];
  readonly uses: Uses;
}

export interface Version {
  /** The name in the game, with what an enchantment adds to it. */
  readonly name: string;
  /** How a list of versions calls it, such as `Greater`. Null for the only version. */
  readonly label: string | null;
  readonly icon: Icon | null;
  readonly facts: Facts;
  /** Certain ones first, then shops, then chances. */
  readonly sources: readonly Source[];
  /** Said in place of the table when there is no source. */
  readonly withoutSource: string | null;
}

/** What the game's tooltip shows, and the numbers behind it that a player compares. */
export interface Facts {
  readonly description: string | null;
  /** Where it is worn or held, such as `Head`. */
  readonly slot: string | null;
  readonly twoHanded: boolean;
  /** In the money of the game, before a merchant's price. */
  readonly value: number;
  readonly weight: number;
  readonly damage: number | null;
  readonly heavyAttackDamage: number | null;
  /** Reduces each hit by this much. */
  readonly physicalThreshold: number | null;
  readonly magicThreshold: number | null;
  readonly addedMana: number | null;
  readonly manaCost: number | null;
  /** In seconds. */
  readonly cooldown: number | null;
  /** The skill that the item works with, and the level that it asks for. */
  readonly skill: { readonly name: string; readonly minimum: number } | null;
  /** Further numbers, such as the chance of a critical hit. */
  readonly details: readonly { readonly label: string; readonly value: string }[];
  /** What it does, in the order of the game's tooltip. */
  readonly effects: readonly EffectText[];
  /** The numbers of what a drink, food or throw applies, to sort and compare. */
  readonly applies: readonly Applied[];
  readonly enchantments: readonly string[];
  readonly questItem: boolean;
  readonly illegal: boolean;
  readonly book: BookFacts | null;
  readonly teaches: RecipeFacts | null;
}

export interface EffectText {
  /** What sets it off, such as `On Hit`. Null when it always applies. */
  readonly when: string | null;
  readonly text: string;
}

export interface Applied {
  readonly effect: string;
  readonly level: number;
  /** In seconds, or null without an end. */
  readonly seconds: number | null;
}

export interface BookFacts {
  /** One text a page, with line breaks. */
  readonly pages: readonly string[];
  readonly pictureSha256: string | null;
  /** What reading it to the end raises once. */
  readonly raises: { readonly name: string; readonly by: number } | null;
}

export interface RecipeFacts {
  readonly name: string;
  /** Where it is made, such as `Alchemy` or `Cooking`. */
  readonly craft: string;
  readonly products: readonly RecipeProductFacts[];
  readonly ingredients: readonly IngredientFacts[];
}

export interface RecipeProductFacts {
  readonly item: Link;
  /** The Alchemy skill that gives this product, or null when any does. */
  readonly skill: { readonly from: number; readonly to: number | null } | null;
}

export interface IngredientFacts {
  readonly count: number;
  /** The item, or the property that it needs, such as `Healing`. */
  readonly name: string;
  /** The items that will do. All of the count have to be the same one. */
  readonly items: readonly Link[];
}

export type SourceKind =
  | "lying"
  | "container"
  | "body"
  | "shop"
  | "person"
  | "creature"
  | "minko"
  | "plant"
  | "gift"
  | "reward"
  | "recipe"
  | "start";

export interface Source {
  readonly kind: SourceKind;
  /** The container, person, creature, quest or recipe. Null when the kind and the place say it all. */
  readonly from: string | null;
  /** Null for a source without a place, such as a recipe. */
  readonly place: Place | null;
  /** Each spot on the map. */
  readonly spots: readonly Spot[];
  /** How many equal containers, people or plants stand in the place. Of creatures there can be more. */
  readonly count: number;
  /** How many of the item one of them gives. */
  readonly amount: Range;
  readonly chance: Chance;
  /** What a new character pays for one. Only a shop has a price. */
  readonly price: number | null;
  readonly conditions: readonly Condition[];
  readonly recipe: RecipeFacts | null;
}

export interface Range {
  readonly from: number;
  readonly to: number;
}

/** Shares from 0 to 1. */
export type Chance =
  | { readonly kind: "certain" }
  | {
      readonly kind: "chance";
      /** Of one container, from the worst to the best of the place. */
      readonly each: Range;
      /** Of at least one of the item in the whole place. */
      readonly any: number;
    };

export type ConditionKind =
  | "locked"
  | "theft"
  | "take"
  | "quest"
  | "needs"
  | "later"
  | "appears"
  | "respawn"
  | "regrows"
  | "stock"
  | "display"
  | "skill"
  | "learn";

export interface Condition {
  readonly kind: ConditionKind;
  /** The whole sentence. */
  readonly text: string;
  /** The same in a few words without a full stop, such as `Lockpick: Medium`, for a row of a table. */
  readonly short: string;
  /** The keys and items that the text names. */
  readonly items: readonly Link[];
}

export interface Place {
  /** Such as `Westford`, `North of Westford` or the name of a cave. */
  readonly name: string;
  /** The page of the place. That of Westford also covers what lies north of it. */
  readonly address: string;
  /** The part of the world around it. */
  readonly region: string | null;
  /** Where the ways into an interior lie. Empty outdoors. */
  readonly entrances: readonly {
    readonly place: string;
    readonly address: string;
    readonly spot: Spot;
  }[];
}

/** In metres. X grows to the east and Z to the north. */
export interface Spot {
  readonly map: "world" | "interior";
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The names that stand on the map. */
export interface PlacesDocument {
  readonly outdoors: readonly OutdoorPlace[];
  readonly interiors: readonly {
    readonly name: string;
    readonly address: string;
    readonly entrances: Place["entrances"];
  }[];
}

/** Several places can have one name, such as the stops of a caravan. */
export interface OutdoorPlace {
  readonly name: string;
  readonly address: string;
  /** True for a wide part of the world, which `region` of other places names. */
  readonly isRegion: boolean;
  /** The part of the world around it. Null for such a part itself. */
  readonly region: string | null;
  /** Where the map of the game marks it, or its middle when the map doesn't. */
  readonly centre: Spot;
}

export interface Uses {
  readonly ingredientOf: readonly {
    readonly recipe: Link;
    readonly count: number;
    /** The property that the recipe asks for, or null when it asks for this item. */
    readonly as: string | null;
  }[];
  readonly opens: readonly {
    readonly name: string;
    readonly place: Place;
    readonly spot: Spot;
  }[];
  readonly quests: readonly {
    /** Null when the game shows no name for the quest. */
    readonly quest: string | null;
    readonly text: string;
  }[];
}

/** A place by the name of a spot, such as `North of Westford`, and the page that covers it. */
export interface PlaceLink {
  readonly kind: "place";
  readonly name: string;
  readonly address: string;
}

/**
 * A place with a name of its own. In every row, `where` is null for the place itself and otherwise says how
 * the spot around it is called, such as `North of Westford`. A list that has nothing is empty.
 */
export interface PlaceDocument {
  readonly kind: "place";
  /** Readable, such as `old-mill`. It is unique among places, and an item can have the same one. */
  readonly address: string;
  readonly name: string;
  /** What tells it apart from another place with the same name, such as `in Westmark`. */
  readonly addition: string | null;
  readonly type: "Region" | "Town" | "Outdoor place" | "Interior";
  readonly region: PlaceLink | null;
  /** Where the map of the game marks it, or its middle. Null for an interior and for some regions. */
  readonly centre: Spot | null;
  /** The smaller places in it. */
  readonly places: readonly PlaceLink[];
  /** How to get into an interior, in one or two sentences. Null outdoors. */
  readonly access: string | null;
  readonly ways: readonly Way[];
  /** People who take a player here or away for money. */
  readonly rides: readonly Ride[];
  /** The doors that lead to no other area. */
  readonly doors: readonly PlaceRow[];
  readonly people: readonly Resident[];
  readonly creatures: readonly Resident[];
  readonly quests: readonly QuestStart[];
  readonly shops: readonly PlaceShop[];
  /** What is worth the way, see `worthwhile.ts`. */
  readonly finds: readonly PlaceFind[];
  readonly plants: readonly PlaceFind[];
  /** Chests, crates and bodies. */
  readonly containers: readonly PlaceRow[];
  /** Said when all the lists above are empty. */
  readonly nothing: string | null;
}

/** A passage to another area, or between two parts of the place. */
export interface Way {
  /** The place on the other side. */
  readonly to: PlaceLink;
  readonly where: string | null;
  readonly here: Spot;
  readonly there: Spot;
  /** Null when nobody can go from here to the other side. */
  readonly out: Passage | null;
  /** Null when nobody can come from the other side. */
  readonly in: Passage | null;
  /** Said about a way that goes in one direction only. */
  readonly oneWay: string | null;
}

export interface Passage {
  /** What stands on the door. */
  readonly door: string | null;
  readonly conditions: readonly Condition[];
}

export interface Ride {
  readonly from: PlaceLink;
  readonly to: PlaceLink;
  readonly who: string;
  readonly spot: Spot;
  readonly price: number;
}

/** Equal things in one place, such as three barrels. */
export interface PlaceRow {
  readonly name: string;
  readonly where: string | null;
  readonly count: number;
  readonly spots: readonly Spot[];
  readonly conditions: readonly Condition[];
}

export interface Resident extends PlaceRow {
  /** `count` is the least number, or the least that come together when they may be away. This is the most. */
  readonly most: number;
  readonly level: Range;
  /** That at least one of them is there. */
  readonly chance: Chance;
}

export interface QuestStart {
  readonly quest: string;
  /** Null for an object without a name. */
  readonly from: string | null;
  readonly where: string | null;
  readonly spots: readonly Spot[];
  /** What a player needs for it. */
  readonly conditions: readonly Condition[];
}

export interface PlaceShop {
  readonly merchant: string;
  readonly where: string | null;
  readonly spots: readonly Spot[];
  /** The kinds of things, the largest choice first, such as `Potions`. */
  readonly sells: readonly string[];
  readonly conditions: readonly Condition[];
}

export interface PlaceFind {
  readonly item: Link;
  /** Which of several versions with this name it is, such as `Needs Light Armor 10`. */
  readonly version: string | null;
  /** What kind of thing it is, as on the page of the item. */
  readonly type: string;
  readonly value: number;
  readonly kind: SourceKind;
  readonly from: string | null;
  readonly where: string | null;
  readonly count: number;
  readonly amount: Range;
  readonly chance: Chance;
  readonly spots: readonly Spot[];
  readonly conditions: readonly Condition[];
  /** How many more sources of it this place has. The page of the item lists them. */
  readonly more: number;
  /** Why it is worth the way. Empty for a plant. */
  readonly reasons: readonly FindReason[];
}

export interface FindReason {
  readonly kind: "raises" | "only" | "recipe" | "valuable";
  readonly text: string;
  readonly short: string;
}

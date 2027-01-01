import type { Service } from "./service-words.ts";
import type {
  Beginning,
  Curve,
  CurveName,
  Derived,
  GrownText,
  Growth,
  Locks,
  Mixed,
  Pockets,
  Scale,
} from "../rules/scaling.ts";
import type { Blocking, Craft, Icon } from "../../../contract/generated/snapshot.ts";

// The documents that the site renders. Every string is worded for players here, in the pipeline, so the
// site only lays it out. A value that an item lacks is null, and a list that has nothing is empty.

/** A name on a page, with the address of its own page when it has one. */
export interface Link {
  readonly name: string;
  readonly address: string | null;
}

/** The page of someone whom a player can meet. */
export interface CastLink {
  readonly kind: "person" | "creature";
  readonly name: string;
  readonly address: string;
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
  /** The first sentence of the page. Null when no way to it is known. */
  readonly easiest: Easiest | null;
  /** The plain version first, then from weak to strong. */
  readonly versions: readonly Version[];
  readonly uses: Uses;
  /** Whether a player can get any of it. When nobody can, `versions` holds what the files of the game have. */
  readonly obtainable: boolean;
  /** Why nobody can get it, as a sentence, where that helps someone who knows it from the game. */
  readonly whyNot: string | null;
  /** How many versions the page leaves out, because only the files of the game have them. */
  readonly onlyInFiles: number;
}

/** The easiest way to get the item, by the rule in `easiest.ts`. */
export interface Easiest {
  /** The whole sentence, such as `Gekki sells it for 6 in Sinang Hollow.` */
  readonly text: string;
  /** The name of the version that it is about. Null on a page with one version. */
  readonly version: string | null;
  readonly kind: SourceKind;
  readonly page: CastLink | null;
  readonly place: PlaceLink | null;
  readonly price: number | null;
  readonly chance: Chance;
  /** The one that matters most. */
  readonly condition: Condition | null;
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
  /** The merchants who pay the full share of its value. Everyone else pays the smaller one or refuses it. */
  readonly dealers: readonly CastLink[];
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
  /**
   * What a shot of a bow does with an arrow that a player gets early. The game adds the damage of the arrow to that of
   * the bow before skill and attribute count. Null for everything but bows.
   */
  readonly shot: { readonly arrow: Link; readonly damage: number } | null;
  /** The seconds that a quick attack or a shot takes for someone who attacks without a pause and hits. */
  readonly attackSeconds: number | null;
  /** Whether a fault of the game makes its quick attacks miss almost always. */
  readonly hardlyHits: boolean;
  readonly heavyAttackDamage: number | null;
  /** How the damage or the physical armor follows the character. The numbers beside it are those of the tooltip. */
  readonly scale: Scale | null;
  /** The same for the magic armor. */
  readonly magicScale: Scale | null;
  /** For an arrow, whose damage the game adds to that of the bow. */
  readonly addsToBow: boolean;
  /** Its part of the armor that all worn pieces make together. */
  readonly physicalArmor: number | null;
  readonly magicArmor: number | null;
  readonly addedMana: number | null;
  /** What a cast uses. */
  readonly manaCost: number | null;
  /** In seconds. */
  readonly cooldown: number | null;
  /** The attribute that its damage or its spells depend on, such as `Agility`. */
  readonly attribute: string | null;
  /** The skill that it depends on, and the level that it asks for. */
  readonly skill: {
    readonly name: string;
    readonly minimum: number;
    /** Whether the item does nothing below that level. Otherwise it is weaker there. */
    readonly isRequired: boolean;
  } | null;
  /** Further numbers, such as the chance of a critical hit. */
  readonly details: readonly {
    readonly label: string;
    readonly value: string;
    /** What limits the value, in a few words, such as `heavy attacks only`. */
    readonly note: string | null;
    /** The same limit as a sentence, for a page that shows it away from the value. */
    readonly remark: string | null;
  }[];
  /** What it does, in the order of the game's tooltip. */
  readonly effects: readonly EffectText[];
  /** What it adds to the attributes and skills of whoever wears, drinks or casts it. */
  readonly bonuses: readonly Bonus[];
  /** The numbers of what a drink, food or throw applies, to sort and compare. */
  readonly applies: readonly Applied[];
  readonly enchantments: readonly string[];
  readonly questItem: boolean;
  readonly illegal: boolean;
  readonly book: BookFacts | null;
  readonly teaches: RecipeFacts | null;
  /** The spells that a slate, scroll or stave casts. A stave has one for each button. */
  readonly spells: readonly SpellLink[];
}

export interface SpellLink {
  readonly name: string;
  readonly address: string;
}

/** Its numbers are those of a new character. */
export interface EffectText extends GrownText {
  /** What sets it off, such as `On Hit`. Null when it always applies. */
  readonly when: string | null;
  /** The name of the enchantment that does it. Null for everything else. */
  readonly from: string | null;
}

export interface Bonus {
  /** The attribute or the skill, by its id in `character.json`. */
  readonly stat: string;
  readonly points: Growth;
  /** Null when it is the same for everyone. */
  readonly scale: Scale | null;
  /** Null for what lasts as long as one wears it, and for a time that only the text says. */
  readonly seconds: number | null;
  /** Whether it only works while it rains. */
  readonly isInRain: boolean;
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
  /** The skill that decides what comes of it. */
  readonly skill: string;
  readonly products: readonly RecipeProductFacts[];
  readonly ingredients: readonly IngredientFacts[];
}

export interface RecipeProductFacts {
  readonly item: Link;
  /** The level of the skill that gives this product, or null when any does. */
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
  /** The page of that person or creature. Null for everything else, and for people with a random name. */
  readonly page: CastLink | null;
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

/** What a player has to do, wait for or risk. The text and its short form are made from the facts beside them. */
export type Condition =
  | LockCondition
  | TakeCondition
  | MomentCondition
  | RewardCondition
  | NeedCondition
  | AppearCondition
  | SkillCondition
  | LearnCondition
  | AwayCondition
  | PlainCondition;

interface Told {
  /** The whole sentence. */
  readonly text: string;
  /** The same in a few words without a full stop, such as `Locked (Medium)`, for a row of a table. */
  readonly short: string;
  /** The keys and items that the text names. */
  readonly items: readonly Link[];
  /** The factions that the text names. */
  readonly factions: readonly string[];
  /** The quests that the text names. */
  readonly quests: readonly string[];
  /** The people that the text or its secret names. */
  readonly people: readonly string[];
}

export interface LockCondition extends Told {
  readonly kind: "locked";
  /** Whether it is the lock of the thing itself or that of a door on the way there. */
  readonly of: "itself" | "door";
  /** The first sentence without its full stop, such as `Behind a locked door` or `Locked from 22:00 to 6:30`. */
  readonly where: string;
  /** The rest, such as `You need a lockpick (Hard).`. Null for doors on the way when `where` says it all. */
  readonly opens: string | null;
  /** How hard it is to pick, such as `Hard`. Null when no lockpick opens it. */
  readonly level: string | null;
  /** Whether it is closed only at some hours. */
  readonly isByHours: boolean;
  /** For a door on the way, whether opening it is a crime. That of the thing itself stands beside it as a theft. */
  readonly isCrime: boolean;
}

/** How a player gets something from someone who has it on them. */
export interface TakeCondition extends Told {
  /** `kill` for someone who would leave a new character alone and has to die for it. */
  readonly kind: "take" | "kill";
  /** Whether a thief always finds it in their pockets. */
  readonly isInPockets: boolean;
  /** Whether a thief finds it only while they don't wear it. */
  readonly isInPocketsUnworn: boolean;
  /** Whether they always wear it. */
  readonly isWorn: boolean;
  /** Who has it, such as `Ann` or `an Outlaw`. Null for a crowd without a name. */
  readonly who: string | null;
  /** The text where another way to get it from them stands before it. */
  readonly also: string;
}

/** Something that is there or on offer only from some point of the game on, or only during a quest. */
export interface MomentCondition extends Told {
  readonly kind: "later" | "quest";
  /** Null for what a quest offers from its start. */
  readonly moment: Moment | null;
  /** The quest at whose end the offer is over. Null for everything else. */
  readonly during: string | null;
}

export interface Moment {
  /**
   * `until` for what isn't there before, `after` for someone who moves there then, `once` for what someone offers from
   * then on, and `sale` for goods.
   */
  readonly relation: "until" | "after" | "once" | "sale";
  /**
   * What a player has done then, such as `you have lit the lamp`, or `a choice in the quest "The Lamp"`
   * when that would give the quest away. Null when we only know that it comes later.
   */
  readonly clause: string | null;
  /**
   * The step or the choice that the clause keeps to itself, such as `you choose "Break the lamp"`. The site shows it
   * once a reader asks for it. Null when the clause says all.
   */
  readonly secret: string | null;
}

/** For which end of a quest someone gets a reward. */
export interface RewardCondition extends Told {
  readonly kind: "reward";
  readonly when: "success" | "failure" | "choice";
}

/** What a player has to have, to be or to hand over. */
export interface NeedCondition extends Told {
  readonly kind: "needs";
  /** Null for a sentence that fits into no other one, such as `Everyone with him: Ann.`. */
  readonly ask: {
    /**
     * `has` for what a player has, `plays` for what kind of character they play, `gives` for what they hand over and
     * `if` for what a new character has and can lose, such as `your reputation with Westford is Neutral or better`.
     */
    readonly form: "has" | "plays" | "gives" | "if";
    /** Such as `Speech 40 or Strength 12`. */
    readonly words: string;
    /** Whether the words name a choice. */
    readonly isEither: boolean;
  } | null;
  /** The quest after which someone no longer sells to a player. */
  readonly until: string | null;
}

/** Something that comes and goes. */
export interface AppearCondition extends Told {
  readonly kind: "appears";
  /** The hours in which it is there every day, such as `22:00 to 6:30`. */
  readonly hours: string | null;
  /** On how many days it is there, such as `14%`. */
  readonly share: string | null;
}

/** The level of a skill at which a recipe gives this product. The short form names both. */
export interface SkillCondition extends Told {
  readonly kind: "skill";
  /** Whether a new character has it, because it only says when a better product comes out. */
  readonly isMet: boolean;
}

/** How a player learns a recipe. */
export interface LearnCondition extends Told {
  readonly kind: "learn";
  /** Such as `from Recipe: Stew` or `in a conversation`. Null for a recipe that every character knows. */
  readonly how: string | null;
}

export interface PlainCondition extends Told {
  readonly kind:
    /** The only way there, when nobody walks, jumps or swims there. */
    | "way"
    /** The same for a thing that a player needs to get there, so this can't be the first one of it. */
    | "itself"
    | "theft"
    /** Someone or the game itself hands it over, such as a Minko that drops it. */
    | "given"
    /** What such a kill costs when someone sees it. */
    | "bounty"
    | "respawn"
    | "regrows"
    | "stock"
    | "display";
}

/** How far to look up or down for something, such as `About 9 m up.` */
export interface AwayCondition extends Told {
  readonly kind: "away";
  readonly is: "above" | "below";
  /** In metres. Both are the same for a single thing. */
  readonly from: number;
  readonly to: number;
}

export type ConditionKind = Condition["kind"];

export interface Place {
  /** Such as `Westford`, `North of the Wisp Field`, `Near Old Mill Cellar` or the name of a cave. */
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

/** A picture of the gallery. */
export interface GalleryDocument {
  readonly address: string;
  /** What it shows, in the words of the person who chose it. */
  readonly title: string;
  /** The address of the region in which it was taken. */
  readonly region: string;
  /** What it is mostly about. A cave is an interior. */
  readonly kind: "places" | "interiors" | "creatures" | "people";
  /** The pages of what it shows, such as `people/mirk`. The first one matters most. */
  readonly shows: readonly string[];
  /** The time in the game, from 0 to 24. */
  readonly hour: number;
  /** Where the camera stood, and where it looked in degrees from north through east. Null in an interior. */
  readonly camera: { readonly x: number; readonly y: number; readonly heading: number } | null;
  /** Where an upright cut has its middle, from 0 at the left to 1. */
  readonly middle: number;
  /** The one at the top of the page. */
  readonly isOpening: boolean;
}

/** A picture of the guessing game and where it was taken. */
export interface GuessDocument {
  /** Letters that don't tell the place, because the address of the picture shows while a player guesses. */
  readonly address: string;
  /** The place that it shows, by its address. */
  readonly place: string;
  /** The name of the region around the place. */
  readonly region: string;
  /** It shows something that stands only there, such as a tower. A round begins with these. */
  readonly isEasy: boolean;
  readonly x: number;
  readonly y: number;
}

/** A place that the game names and that no player gets to. */
export interface ClosedPlaceDocument {
  readonly name: string;
  readonly address: string;
  /** Where it lies, such as `North Wood is a region east of Westford.`. Null when its land isn't in the game either. */
  readonly opening: string | null;
  /** The address of the closest settlement, from which players see it. Null without its land. */
  readonly beside: string | null;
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
    /** Whose door or chest it is, without people whose name many share. */
    readonly owners: readonly CastLink[];
    readonly place: Place;
    readonly spot: Spot;
  }[];
  readonly quests: readonly {
    /** Null when the game shows no name for the quest. */
    readonly quest: string | null;
    readonly text: string;
    /** The people and creatures that the text names. */
    readonly people: readonly string[];
  }[];
}

/** A place by the name of a spot, such as `North of Westford`, and the page that covers it. */
export interface PlaceLink {
  readonly kind: "place";
  readonly name: string;
  readonly address: string;
}

/** What someone wrote about a place. */
export type PlaceText = Pick<PlaceDocument, "about" | "spoilers">;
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
  /** Null when the game doesn't say what kind of place it is. */
  readonly type: "Region" | "Settlement" | "Place" | "Interior" | null;
  /** An interior where someone fights a player. Others, such as a cellar, are only interiors. */
  readonly isDungeon: boolean;
  /**
   * The levels of those who attack a player there on sight, in a region with those at its places. It leaves out who
   * comes only with a quest or stands on a floating island. `most` holds most of them. Null where nobody attacks.
   */
  readonly enemies: { readonly all: Range; readonly most: Range } | null;
  /** The first sentence of the page: where it is, by its region and the nearest town. */
  readonly opening: string | null;
  /** The same as a line below the title, such as `North of Westford, in the Old Fens`. It names no lock and no passage. */
  readonly whereabouts: string | null;
  /** What it is and how to get in or up, as someone wrote it. Empty when nobody has written about it. */
  readonly about: readonly GuideText[];
  /** The secrets of the place. The page keeps them closed, and the title only says that there is one. */
  readonly spoilers: readonly { readonly title: string; readonly texts: readonly GuideText[] }[];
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
  /** What a player comes for, see `worthwhile.ts`. */
  readonly finds: readonly PlaceFind[];
  readonly plants: readonly PlaceFind[];
  /** Chests, crates and bodies. */
  readonly containers: readonly PlaceRow[];
  readonly vines: readonly PlaceVines[];
  readonly sparks: readonly PlaceSparks[];
  /** Said when all the lists above are empty. */
  readonly nothing: string | null;
}

/** Vines that block a way until a player breaks them. */
export interface PlaceVines {
  readonly name: string;
  /** What breaks them. */
  readonly text: string;
  readonly spots: readonly Spot[];
}
/** Glowing sparks that help whoever steps into them. */
export type PlaceSparks = PlaceVines;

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
  readonly page: CastLink | null;
  readonly spot: Spot;
  readonly price: number;
  /** Where in the place it ends, such as `East of Westford`. Null when the name of the place says enough. */
  readonly arrival: PlaceLink | null;
  /** What a player needs before they are taken along. */
  readonly conditions: readonly Condition[];
  /** Said in place of the conditions by someone who takes nobody along. */
  readonly refusal: string | null;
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
  readonly page: CastLink | null;
  /** Whether any of them attacks a player on sight. */
  readonly attacks: boolean;
  /** `count` is the least number, or the least that come together when they may be away. This is the most. */
  readonly most: number;
  readonly level: Range;
  /** That at least one of them is there. */
  readonly chance: Chance;
  /** The labels of the forms on their page that they have here. Empty without a page. */
  readonly forms: readonly string[];
}

export interface QuestStart {
  readonly quest: string;
  /** Null for an object without a name. */
  readonly from: string | null;
  readonly page: CastLink | null;
  readonly where: string | null;
  readonly spots: readonly Spot[];
  /** What a player needs for it. */
  readonly conditions: readonly Condition[];
}

export interface PlaceShop {
  readonly merchant: string;
  readonly page: CastLink | null;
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
  /** The facts that it stands here for. Empty for a plant. */
  readonly reasons: readonly FindReason[];
}

export interface FindReason {
  readonly kind: "raises" | "gear" | "only";
  readonly text: string;
  readonly short: string;
}

/** A place where someone is. `place` has the name of the spot, such as `North of Westford`. */
export interface Habitat {
  readonly place: PlaceLink;
  readonly spots: readonly Spot[];
  /** `count`, `most` and `forms` as in `Resident`. */
  readonly count: number;
  readonly most: number;
  readonly level: Range;
  readonly forms: readonly string[];
  readonly chance: Chance;
  readonly conditions: readonly Condition[];
}

/** What someone is like at a level at which a player meets them. */
export interface Form {
  /** Such as `Level 3`, and more where two forms have one level. */
  readonly label: string;
  /** What stands above its health, such as `Burning Wolf` for a wolf with that effect. */
  readonly name: string;
  readonly level: number;
  readonly health: number;
  /** Null when it is nothing. */
  readonly physicalArmor: number | null;
  readonly magicArmor: number | null;
  readonly experience: number;
  /** The attacks of its own. Who fights with a weapon, a spell or a potion has none for that. */
  readonly attacks: readonly AttackRow[];
  /** Shares from 0 to 1. A negative one is a weakness. */
  readonly resistances: readonly { readonly against: string; readonly share: number }[];
  /** What is on it all the time, such as `Burning`. */
  readonly effects: readonly string[];
}

/** What an attack leaves on whom it reaches. */
export interface AttackEffect extends Applied {
  /** It raises attributes or skills, so it is for the side of the creature and not for the player. */
  readonly helps: boolean;
}

/** What one attack shoots. The shots of a volley leave at once, side by side. */
export interface Shooting {
  readonly volley: number;
  readonly volleys: number;
  /** Whether a volley goes in all directions. */
  readonly isAround: boolean;
  /** Whether every shot hurts. Otherwise only the first one that hits does. */
  readonly eachHurts: boolean;
}

/** Attacks that do the same. */
export interface AttackRow {
  /** `Waking` is what a sleeping creature does to everyone around it when it wakes. */
  readonly kind: "Melee" | "Ranged" | "Charge" | "Leap" | "Teleport" | "Area" | "Waking";
  /** Of one hit, before armour. Null for an attack that only moves or applies something. */
  readonly damage: number | null;
  /** Such as `Fire`. Null for plain damage. */
  readonly damageType: string | null;
  readonly isMagic: boolean;
  /** How often one attack strikes. Null without damage. */
  readonly hits: Range | null;
  /** The ways in which it shoots. Empty for an attack that doesn't. */
  readonly shots: readonly Shooting[];
  /** In metres, how far it shoots, leaps, charges or reaches around itself. Null for a strike. */
  readonly range: number | null;
  /** Who can take damage off it by blocking with a melee weapon. */
  readonly block: Exclude<Blocking, "withPerk">;
  readonly canParry: boolean;
  /** The chance to ignore armour, and to stun. */
  readonly pierceChance: number | null;
  readonly stunChance: number | null;
  readonly applies: readonly AttackEffect[];
}

/** An item that someone sells, gives or leaves behind. */
export interface CastItem {
  readonly item: Link;
  /** Which of several versions with this name it is. */
  readonly version: string | null;
  readonly type: string;
  readonly value: number;
  readonly amount: Range;
  /** Of one creature that a player kills, or of one stock. */
  readonly chance: Chance;
  /** What a new character pays. Only a shop has a price. */
  readonly price: number | null;
  readonly conditions: readonly Condition[];
}

/**
 * What a creature leaves behind. The chance is that of a kill, from the least to the most of those that can carry it.
 * It is certain only when every one of them carries it for sure.
 */
export interface Drop extends CastItem {
  /** Whether every one of them carries it with this chance. Otherwise only some do, such as those at one place. */
  readonly isSure: boolean;
  /** How many of them carry it. */
  readonly carriers: number;
}

interface CastDocument {
  /** Readable, such as `red-ogobi`. It is unique within the kind. */
  readonly address: string;
  readonly name: string;
  readonly places: readonly Habitat[];
  /** From the lowest level to the highest. */
  readonly forms: readonly Form[];
}

/** The first sentences of the page of someone: what they do for a player and where, or who they are. */
export interface PersonOpening {
  /** The first one without its full stop, because a page can go on with what else is true of them. */
  readonly first: string;
  readonly others: readonly string[];
  /** The place that it names first, or a spot near one when it names no place itself. */
  readonly place: PlaceLink | null;
  /** The quests that it names. */
  readonly quests: readonly string[];
  /** The texts of the conditions that it tells. */
  readonly tells: readonly string[];
}

/** What a player faces in people who attack on sight. */
export interface Fight {
  readonly level: Range;
  readonly health: Range;
  /** The most that a blow or an arrow of theirs does before armor, without enchantments. Null for who has no weapon. */
  readonly hit: number | null;
}

export interface PersonDocument extends CastDocument {
  readonly kind: "person";
  readonly opening: PersonOpening;
  readonly race: string | null;
  readonly gender: string | null;
  readonly age: string | null;
  /** The groups that the game shows to players, such as a village. */
  readonly groups: readonly string[];
  readonly sells: readonly CastItem[];
  /** What changes their prices during the game, one sentence for each. */
  readonly priceChanges: readonly { readonly text: string; readonly quest: string | null }[];
  /** Null for who doesn't trade. */
  readonly buys: Purchases | null;
  readonly gives: readonly CastItem[];
  /** What they take from the player in a conversation. */
  readonly takes: readonly PersonNeed[];
  /** The skills that they train. */
  readonly teaches: readonly {
    readonly skill: string;
    /** What the dearest point costs. Null when the game doesn't say it. */
    readonly price: number | null;
    /** Up to which value of the skill they train someone, which is their own. */
    readonly upTo: number;
    readonly conditions: readonly Condition[];
  }[];
  /** What else they do for a player. */
  readonly services: readonly PersonService[];
  readonly rides: readonly {
    readonly to: PlaceLink;
    readonly price: number;
    /** Where in the place it ends. Null when the name of the place says enough. */
    readonly arrival: PlaceLink | null;
    readonly conditions: readonly Condition[];
    readonly refusal: string | null;
  }[];
  /** The quests that start with them. */
  readonly quests: readonly {
    readonly quest: string;
    readonly conditions: readonly Condition[];
  }[];
  /** How strong those are who attack a player on sight. Null for who leaves a player alone. */
  readonly fight: Fight | null;
  readonly canBePickpocketed: boolean;
  /** What a player finds on their body or in their pockets. */
  readonly carries: readonly CastItem[];
  /** The quests that nobody can start or complete any more when they die, by when that happens. */
  readonly losses: readonly {
    readonly quest: string;
    readonly stages: readonly ("before" | "during")[];
  }[];
  /** What they say about themselves, in their own words. Null when nothing of the kind is known. */
  readonly voice: string | null;
  /** What they say. Several of one name on a page each have their own talk. */
  readonly talks: readonly Talk[];
  /** What they do through the day. Null for several people on one page and for who only stands there. */
  readonly day: Day | null;
  /** The days of a few people who share a name, each with what tells them apart, such as `Woman in Bisawa`. */
  readonly days: readonly { readonly who: string; readonly day: Day }[];
  /** Whether a player can pay a bounty to them. */
  readonly takesBounty: boolean;
  /** Null for someone without a home that a page shows. */
  readonly home: Household | null;
  /** The hours from 0 to 24 in which they don't open their shop. Empty when nothing proves any. */
  readonly closed: readonly { readonly from: number; readonly to: number }[];
}

/** What someone says, in the words of the game. */
export interface Talk {
  /** Who of several people says it, such as `The one in Westford`. Null when the page has only one talk. */
  readonly who: string | null;
  /** What they say when a player first speaks to them. */
  readonly first: readonly Beat[];
  /** What they say instead to some, or later. */
  readonly others: readonly { readonly when: string; readonly lines: readonly TalkLine[] }[];
  readonly topics: readonly TalkTopic[];
  /** What a quest changes. It can give the end of the quest away, so a page keeps it closed. */
  readonly quests: readonly TalkLater[];
}
export interface TalkLater {
  readonly quest: string;
  readonly answers: readonly {
    /** The question that gets another answer. Null for a greeting. */
    readonly ask: string | null;
    /** Such as `If you have freed the goose`. */
    readonly when: string;
    readonly beats: readonly Beat[];
  }[];
}
/** Something that a player can say, with what it takes, such as `Needs the Mystic trait.` */
export interface TalkAsk {
  readonly text: string;
  readonly needs: readonly string[];
}
export interface TalkTopic {
  /** Several questions can lead to one answer. */
  readonly asks: TalkAsk[];
  /** The question that has to come first. */
  readonly after: string | null;
  readonly beats: readonly Beat[];
}
export interface TalkReply {
  readonly asks: readonly TalkAsk[];
  readonly beats: readonly Beat[];
}
/** What someone says to a player of one kind. Null for the usual one. */
export interface TalkCase {
  readonly when: string | null;
  readonly beats: readonly Beat[];
}
export interface TalkLine {
  /** The name of someone else who joins in. Null for the person of the page. */
  readonly speaker: string | null;
  readonly parts: readonly {
    readonly text: string;
    /** What they do while they speak. */ readonly isAct: boolean;
  }[];
}
export interface TalkEffect {
  readonly text: string;
  readonly item: Link | null;
  readonly quest: string | null;
}
/** One step of a conversation. */
export type Beat =
  | { readonly kind: "says"; readonly lines: readonly TalkLine[] }
  | { readonly kind: "effects"; readonly effects: readonly TalkEffect[] }
  | { readonly kind: "replies"; readonly replies: readonly TalkReply[] }
  | { readonly kind: "cases"; readonly cases: readonly TalkCase[] }
  /** One of them, by chance. */
  | { readonly kind: "chance"; readonly cases: readonly TalkCase[] }
  /** They go on as they do after another question. No document has it, because the rest of the answer takes its place. */
  | { readonly kind: "asked"; readonly ask: string };

export interface PersonService {
  /** To restore all health, to rent a bed, which does the same, or to repair things. */
  readonly kind: "heal" | "bed" | "repair";
  /** For a repair, the price of one point of durability. Null when the game doesn't name one price. */
  readonly price: number | null;
  /** After which quests it costs nothing. With the price 0 they never do it before that. */
  readonly free: {
    /** With whether every end of one counts or only some choices in it. */
    readonly quests: readonly { readonly name: string; readonly isAnyEnd: boolean }[];
  } | null;
  /** The standing that it takes, such as `Accepted`. Null when a new character has it. */
  readonly from: string | null;
  /** The best standing at which they still do it. Null when they do it at every better one too. */
  readonly upTo: string | null;
}

/** What a merchant gives for the things of a new character. */
export interface Purchases {
  /** How much they have to spend. */
  readonly money: number;
  /** Of the value, in percent. */
  readonly share: number;
  /** The same for things that they don't deal in. Null when they deal in everything. */
  readonly otherShare: number | null;
  /** Whether they also take stolen and illegal things. */
  readonly takesStolen: boolean;
}

/** The day of someone as long as no quest changes it. */
export interface Day {
  /** They follow each other from 0 to 24. */
  readonly parts: readonly DayPart[];
}

export interface DayPart {
  /** The hours of the day. People start a little later than the hour. */
  readonly from: number;
  readonly to: number;
  readonly act: Act;
  /** Such as `Sleeps at home` or `Keeps the shop`. */
  readonly doing: string;
  /** Whether they do it in a home of their own. */
  readonly isAtHome: boolean;
  /** Null for a place that no page shows. */
  readonly place: PlaceLink | null;
  /** Where they do it, or the middle of the ground on which they do it. */
  readonly spot: Spot | null;
  /** The ground that they keep to. Null for someone who stays in the spot. */
  readonly ground: Reach | null;
  /** The stops of a round in the order in which they walk it. From the last one they go to the first. */
  readonly round: readonly Spot[];
}

/** What someone does at an hour of the day, as far as it has a drawing of its own. */
export type Act =
  "sleep" | "rest" | "fire" | "walk" | "stand" | "shop" | "work" | "music" | "guard" | "fish";

/** Ground around a spot, seen from above: a circle or an outline. */
export interface Reach {
  readonly x: number;
  readonly z: number;
  /** Of the circle, in metres. Null for an outline. */
  readonly radius: number | null;
  /** Of the outline, one beside the other. Empty for a circle. */
  readonly corners: readonly { readonly x: number; readonly z: number }[];
}

/** Who lives in the home of someone, and when all of them are out. */
export interface Household {
  readonly ground: Reach;
  /** The others who sleep there, with the name as it stands in the middle of a sentence, such as `a Dock Guard`. */
  readonly others: readonly { readonly name: string; readonly called: string }[];
  /** The hours of the day in which nobody of them has anything to do there. */
  readonly empty: readonly { readonly from: number; readonly to: number }[];
}

export interface PersonNeed {
  readonly item: Link;
  readonly count: number;
  /** Null when no quest is part of it, or when the game shows no name for it. */
  readonly quest: string | null;
}

/** What a creature does until it notices someone. `mixed` when they don't all do the same. */
export interface Rest {
  readonly does: "stands" | "sleeps" | "mixed";
  /** From how near a sleeping one wakes, in metres. Null for one that doesn't sleep or wakes in another way. */
  readonly wakes: number | null;
  /** How far it sees ahead, in metres. It drops who is farther away than that. Null when that differs. */
  readonly sees: number | null;
}

/** What the journal says about a creature once a player has killed enough of them. */
export interface CreatureNotes {
  /** In the order in which the game gives them. */
  readonly texts: readonly string[];
  /** How many a player kills for the first note, and then again for each further one. */
  readonly kills: number;
  /** Other creatures whose deaths count as well. */
  readonly others: readonly CastLink[];
}

export interface CreatureDocument extends CastDocument {
  readonly kind: "creature";
  /** Null for a creature about which the journal says nothing. */
  readonly notes: CreatureNotes | null;
  /** The first sentence of the page: where it lives. */
  readonly opening: string;
  /** Whether all of them were placed by hand, such as for a quest. */
  readonly isPlaced: boolean;
  readonly rest: Rest;
  readonly boss: boolean;
  /** What its armor does to the hits of a player, over all its forms. Null without armor. */
  readonly armor: string | null;
  /** The same for the forms of each place, where that isn't the same everywhere. */
  readonly armorAt: readonly { readonly forms: readonly string[]; readonly armor: string | null }[];
  /** From the most likely to the rarest. */
  readonly drops: readonly Drop[];
  /** What those in one place drop, where that isn't the same everywhere. */
  readonly dropsAt: readonly {
    readonly place: PlaceLink;
    /** How many `carriers` count. */
    readonly count: number;
    readonly drops: readonly Drop[];
  }[];
}

export interface SpellDocument {
  readonly kind: "spell";
  /** Readable, such as `fireball`. */
  readonly address: string;
  readonly name: string;
  /** What tells it apart from another spell with the same name. */
  readonly addition: string | null;
  readonly icon: Icon | null;
  /** Such as `Elemental Magic`. */
  readonly skill: string | null;
  /** For whom its numbers are, and what attribute and skill change. Null when they change nothing. */
  readonly strength: string | null;
  /** One for each item that casts it, from weak to strong. */
  readonly castings: readonly Casting[];
  /** Whether a player can get an item that casts it. When nobody can, `castings` holds what the files of the game have. */
  readonly obtainable: boolean;
  /** How many items with it the page leaves out, because only the files of the game have them. */
  readonly onlyInFiles: number;
}

export interface SummonedForm {
  readonly level: number;
  readonly health: number;
  /** Of its attacks on other characters, before their armor. Null when it has none or nobody knows. */
  readonly hardestHit: number | null;
}

/** The creatures that one casting calls, by the share of the item's strength that the character reaches. */
export interface Summoned {
  readonly count: number;
  /** The page of the same creature in the wild. Without one, the document doesn't name it. */
  readonly page: CastLink | null;
  readonly scale: Scale;
  /** From the weakest to the strongest. Each holds from its share up to that of the next. */
  readonly forms: readonly (SummonedForm & { readonly from: number })[];
}

export interface Casting {
  readonly item: Link;
  readonly version: string | null;
  /** Such as `Elemental Magic Slate`, as on the page of the item. */
  readonly type: string;
  /** Which attack of a stave with two spells it is. Null for the only one. */
  readonly slot: "Primary" | "Secondary" | null;
  /** What it does with this item, for a new character. */
  readonly effects: readonly GrownText[];
  /** With this item, as in its facts. */
  readonly manaCost: number;
  /** In seconds. */
  readonly cooldown: number | null;
  /** The level of the skill that the item asks for. Null when it asks for none. */
  readonly minimumSkill: number | null;
  /** The easiest way to get the item. Null without a known one. */
  readonly source: Source | null;
  /** The same way as a sentence. */
  readonly way: Easiest | null;
  /** What it calls to the side of the player. Null for a spell that calls nobody. */
  readonly summons: Summoned | null;
}

/** An effect that someone can have without choosing it, such as `Wet`. */
export interface StateDocument {
  readonly name: string;
  readonly icon: Icon;
  /** The names of the others here that it ends and keeps away. */
  readonly ends: readonly string[];
}

/** What a player chooses for a new character. */
export interface CreationDocument {
  /** How many traits a player picks. */
  readonly picks: number;
  /** How many skills a player makes major ones. */
  readonly majorSkills: number;
  /** What every attribute starts with, before a player spreads the points. */
  readonly attributeBase: number;
  readonly attributePoints: number;
  readonly traits: readonly TraitChoice[];
  readonly races: readonly RaceChoice[];
  /** What a level brings. */
  readonly levelPoints: readonly LevelPoints[];
  /** What each attribute and each skill opens, from the lowest points on. */
  readonly openings: readonly StatOpening[];
  /** What a reply adds to an attribute or a skill for good. */
  readonly lasting: readonly LastingBonus[];
}
export interface LevelPoints {
  readonly isAttribute: boolean;
  /** The first level that brings them. */
  readonly first: number;
  /** After how many levels they come again. */
  readonly each: number;
  readonly points: number;
  /** How many of them one skill takes, and one that the player made a major skill. Null for attributes. */
  readonly most: { readonly skill: number; readonly major: number } | null;
}
export interface LastingBonus {
  readonly stat: string;
  readonly points: number;
  /** Null for something in the world. */
  readonly quest: string | null;
  /** The thing in the world. Null in a quest. */
  readonly from: string | null;
  /** In the words of the game. */
  readonly reply: string;
  /** Where the thing stands, and the points that it asks for there. Empty in a quest. */
  readonly places: readonly {
    readonly place: PlaceLink;
    readonly needs: { readonly stat: string; readonly points: number } | null;
  }[];
  /** What else the reply does to the player, such as `You also gain 20 health and lose 2 Charisma.` */
  readonly also: string | null;
}
/** What a player gets into with this many points, such as a reply or a gap. Locks stand in `Locks`. */
export interface StatOpening {
  readonly stat: string;
  readonly points: number;
  readonly rewards: readonly Reward[];
}
export interface TraitChoice {
  readonly name: string;
  readonly address: string;
  /** In the words of the game. */
  readonly description: string;
  readonly icon: Icon | null;
  readonly needs: { readonly stat: string; readonly points: number } | null;
  /** What its replies bring, the most useful first. */
  readonly rewards: readonly Reward[];
}
export interface RaceChoice {
  readonly name: string;
  /** Its other names in talks and on people. The character creation doesn't show them. */
  readonly called: readonly string[];
  readonly address: string;
  readonly description: string;
  readonly skills: readonly { readonly stat: string; readonly points: number }[];
  /** What the replies bring that only this race has. */
  readonly rewards: readonly Reward[];
}
/** What a reply brings that only some characters have. */
export interface Reward {
  readonly kind:
    | "money"
    | "item"
    | "standing"
    | "experience"
    | "shortcut"
    /** A thing that a reply clears away or changes, by its name. */
    | "object"
    /** Something locked that a reply opens, by its name. */
    | "lock"
    | "reputation"
    | "way"
    /** Nothing but the XP of its check. */
    | "reply";
  /** Such as `200 Diyuul`. */
  readonly text: string;
  readonly item: Link | null;
  /** Who gives it, or what stands there. */
  readonly from: string | null;
  /** The replies that lead to it, in the words of the game, such as `(Brute) "Hand it over."`. */
  readonly reply: string | null;
  /**
   * The XP that the check of the reply gives, once. It follows the level of who hears it, so it is a range when several
   * can. Null when the reply has no check.
   */
  readonly experience: Range | null;
  readonly page: CastLink | null;
  /** For a shortcut or an object, the places that have one. None leads from one place to another. */
  readonly places: readonly PlaceLink[];
  readonly quest: string | null;
  /** Where the thing stands that opens. Null for everything else. */
  readonly spot: Spot | null;
  /** What else it takes, such as an item. */
  readonly also: readonly RewardNeed[];
  /** What does as well, such as `Agility 6`. */
  readonly instead: readonly RewardNeed[];
}
/** What a reply asks for besides, in words such as `Agility 6 or an iron key`. */
export interface RewardNeed {
  readonly text: string;
  /** The points that the text names, such as `Agility 6`, with their attribute or skill. */
  readonly stats: readonly { readonly words: string; readonly stat: string }[];
}

/** What the pages in the browser need to calculate for the reader's character, by the rules of the game. */
export interface CharacterDocument {
  /** The attributes first, each group in the order of the game. */
  readonly stats: readonly CharacterStat[];
  readonly curves: Partial<Readonly<Record<CurveName, Curve>>>;
  readonly derived: readonly DerivedValue[];
  readonly locks: Locks;
  readonly pockets: Pockets;
  readonly trade: Trade;
  readonly movement: readonly Movement[];
  readonly beginning: Beginning;
  readonly most: {
    readonly level: number;
    /** The highest points that levels bring a skill to before the game ends, which in a short one aren't all of them. */
    readonly skill: number;
  };
}
export interface CharacterStat {
  /** By this name a `Scale` asks for it. */
  readonly id: string;
  /** What the game calls it, such as `Intellect`. */
  readonly name: string;
  readonly address: string;
  readonly isAttribute: boolean;
  readonly icon: { readonly sha256: string; readonly tint: string | null } | null;
  /** What a new character has with 5 points in each attribute. A major skill starts higher. */
  readonly start: number;
  readonly startAsMajor: number | null;
  /** The attributes that decide with how many points a skill starts. Empty for an attribute. */
  readonly from: readonly { readonly attribute: string; readonly share: number }[];
  readonly most: number;
}
/** How the prices of merchants follow the character. Their opinion changes them too. */
export interface Trade extends Mixed {
  /** What a merchant asks for each Diyuul of the value, over the result of the rule. */
  readonly asks: number;
  /** What one pays for each Diyuul of the value, times the result of the rule. */
  readonly pays: number;
  /** The part of that for things that the merchant doesn't deal in. */
  readonly paysOther: number;
  /** What a merchant asks less from who they like, and more from who they don't. */
  readonly opinion: {
    /** What each point of Charisma above or below `neutral` adds to what they think of a player. */
    readonly perCharisma: number;
    readonly neutral: number;
    /** How much an opinion above and below 0 weighs. */
    readonly better: number;
    readonly worse: number;
    /** Between these the result stays. */
    readonly least: number;
    readonly most: number;
  };
}
export interface Movement extends Mixed {
  readonly name: "Running" | "Jumping" | "Dodging";
}
/** Such as the health of the player. */
export interface DerivedValue extends Derived {
  readonly name: string;
}

/** The page of a quest that a player can start. */
export interface QuestDocument {
  readonly kind: "quest";
  /** Readable, such as `the-lost-lantern`. */
  readonly address: string;
  readonly name: string;
  /** The first sentence of the page: who starts it and where. */
  readonly opening: string;
  /** What it is about, in the words of the journal. Null when the journal says nothing at the start. */
  readonly about: string | null;
  /** Everyone and everything that it starts with, the usual one first. */
  readonly starts: readonly QuestGiver[];
  /** What has to hold before it can start. */
  readonly needs: readonly QuestNote[];
  /** What closes it for good. It says nothing about how the quest goes. */
  readonly closes: readonly QuestNote[];
  /** Ways to end it before anyone has given it to the player. */
  readonly early: readonly QuestOption[];
  /** Which steps a player can leave out for some of the options. */
  readonly shortcuts: readonly string[];
  /** In the order in which most players come to them. */
  readonly steps: readonly QuestStep[];
  /** What a player gets in every good end. */
  readonly rewards: readonly QuestReward[];
  /** How a player gets more by what they say at the start. */
  readonly bargains: readonly string[];
  /** What someone gives only when a player asks for it after the end. */
  readonly afterwards: readonly QuestAfter[];
  /** The other quests that a player can start because of it, in the order in which that is possible. */
  readonly leadsTo: readonly QuestFollow[];
  /** The other quests that nobody can start any more because of it, in the same order. */
  readonly blocks: readonly QuestFollow[];
  /** What else is different after every good end. */
  readonly changes: readonly QuestNote[];
  /** What the journal says at the end when every good end has it. It gives the end away. */
  readonly ending: readonly string[];
  /** What someone wrote about the way through it. The page then shows this instead of the steps. */
  readonly guide: QuestGuide | null;
}

/** A name in a written text that has a page. All members but one of the pages are null. */
export interface GuideLink {
  /** As it stands in the text, such as `Ada` for `Old Ada`. */
  readonly text: string;
  readonly item: Link | null;
  readonly place: PlaceLink | null;
  readonly cast: CastLink | null;
  readonly spell: SpellLink | null;
  readonly quest: QuestLink | null;
  readonly achievement: AchievementLink | null;
  /** The group whose opinion of a player the text tells of. A village can have the name of one. */
  readonly faction: FactionLink | null;
  /** The version of the item that the text names, by its label, such as `Supreme`. */
  readonly version: string | null;
}
export interface GuideText {
  /** The words in front that set it apart, such as "No way back". */
  readonly mark: string | null;
  readonly text: string;
  /** Each page once in a step, where the step names it first. */
  readonly links: readonly GuideLink[];
}
/** A row such as "Shop: open". */
export interface GuideFact {
  readonly label: string | null;
  readonly value: GuideText;
}
export interface GuideEnding {
  /** Its address on the page. */
  readonly id: string;
  readonly name: string;
  readonly facts: readonly GuideFact[];
  /** What people do for a player from this ending on, or no longer do. */
  readonly services: readonly ServiceFact[];
}
/** A step, or one of the ways within a step. */
export interface GuidePart {
  /** Its own address on the page. */
  readonly id: string | null;
  readonly title: GuideText | null;
  readonly isOptional: boolean;
  /** The ids of the endings that need it, in the order of the endings. Empty in a quest without any. */
  readonly endings: readonly string[];
  /**
   * What the parts below it are. `decision`: each leads to other endings. `ways`: one of them is enough.
   * `steps`: one comes after the other. `points`: things to do or to know, in order when they are numbered.
   */
  readonly below: "decision" | "ways" | "steps" | "points";
  readonly isNumbered: boolean;
  readonly texts: readonly GuideText[];
  readonly parts: readonly GuidePart[];
  /** The page whose picture it shows, such as `places/westford`, or `none`. Null when the site chooses. */
  readonly picture: string | null;
  /** The page whose spot the map shows, such as `people/old-ada`. Null when `spots` or the title says it. */
  readonly at: string | null;
  readonly spots: readonly Spot[];
  /** What the picture shows, for readers who can't see it. Null when the text says enough. */
  readonly alt: string | null;
  /** A way that is hard to find, as spots of the world map. */
  readonly path: readonly { readonly x: number; readonly y: number }[];
  /** What only some readers need. It stays closed. */
  readonly folds: readonly GuidePart[];
  /** Whether it is something to say or do that ends the quest for good. */
  readonly losesQuest: boolean;
  /** Whether it tells of a bug of the game. */
  readonly isBug: boolean;
  /** The items that a player gets there, by their addresses. Their pages show the step. */
  readonly gets: readonly string[];
}
/** What someone or something has to do with a quest, for their own page. */
export interface GuideRole {
  /** The page, such as `people/old-ada`. */
  readonly page: string;
  readonly text: GuideText;
  /** What a fight against them does to the quest, which their own numbers can't tell. */
  readonly fight: GuideText | null;
}
export interface QuestGuide {
  /** The picture at the top, such as `places/westford`. Null when the site chooses. */
  readonly banner: string | null;
  /** Empty when the text tells no roles. */
  readonly roles: readonly GuideRole[];
  readonly intro: readonly GuideText[];
  readonly glance: readonly GuideFact[];
  readonly endings: readonly GuideEnding[];
  /** What holds for every ending, or what a quest without endings gives. */
  readonly shared: readonly GuideText[];
  readonly changes: readonly GuideText[];
  readonly steps: readonly GuidePart[];
  readonly problems: readonly GuidePart[];
}

export interface FactionLink {
  readonly name: string;
  readonly address: string;
}
export interface AchievementLink {
  readonly name: string;
  readonly address: string;
}
/** An achievement of the game. Steam has its icon and says how many players have it. */
export interface AchievementDocument {
  readonly kind: "achievement";
  readonly address: string;
  readonly name: string;
  /** By this the game asks Steam for it. */
  readonly key: string;
  /** What to do for it, short enough for a tile, then what else a player has to know. */
  readonly texts: readonly GuideText[];
  /**
   * The pages and the parts of them that explain it, such as `quests/lost-goose#home`. Several endings of a quest can
   * give the same one.
   */
  readonly explained: readonly string[];
  /** The id of its group. */
  readonly group: string;
  /** Whether it gives away how a quest can end. */
  readonly isSecret: boolean;
  /** Whether a quest can make it impossible for a character. The texts say when. */
  readonly isMissable: boolean;
}
export interface AchievementGroup {
  readonly id: string;
  /** Our own word for them. A `name` would be the game's. */
  readonly heading: string;
  /** What holds for all of them. */
  readonly texts: readonly GuideText[];
}
/** A written text that belongs to no quest: the walkthrough of the start of the game, or the ways up to the floating islands. */
export interface WrittenDocument {
  readonly name: string;
  readonly guide: QuestGuide;
}
/** A known bug of the game. */
export interface BugDocument {
  /** Its address on the page. */
  readonly id: string;
  /** What a player notices. */
  readonly title: string;
  readonly text: readonly GuideText[];
  /** What gives a quest away, behind the words that ask for it. */
  readonly secret: { readonly title: string; readonly texts: readonly GuideText[] } | null;
  /** What a player can do. Empty when nothing helps. */
  readonly help: readonly GuideText[];
  readonly how: readonly GuideText[];
  readonly cause: readonly GuideText[];
  /** What the pages of what it is about say, such as `items/broken-oar` and `game-mechanics#oars`. */
  readonly notes: readonly { readonly page: string; readonly text: string }[];
  /** The page whose picture it shows. */
  readonly picture: string;
  /** Other words with which players look for it. */
  readonly search: string;
  /** The last version in which somebody saw it. */
  readonly seen: string;
  /** The version in which it was gone. */
  readonly fixed: string | null;
}
export interface AchievementsDocument {
  readonly groups: readonly AchievementGroup[];
  /** In the order of the list. */
  readonly all: readonly AchievementDocument[];
}

export interface QuestLink {
  readonly name: string;
  readonly address: string;
}

/** Another quest that hangs on one. */
export interface QuestFollow {
  readonly quest: QuestLink;
  /** Such as `After this quest`. */
  readonly when: string;
}

export interface QuestGiver {
  /** Null for an object without a name. */
  readonly name: string | null;
  readonly page: CastLink | null;
  readonly place: PlaceLink;
  readonly spots: readonly Spot[];
  readonly conditions: readonly Condition[];
}

/** A sentence, with the pages of what it names. */
export interface QuestNote {
  readonly text: string;
  readonly quest: QuestLink | null;
  readonly pages: readonly CastLink[];
  readonly about: NoteFact | null;
}

export interface ServiceFact {
  readonly kind: "service";
  readonly who: string;
  readonly service: Service;
  readonly isLost: boolean;
}

/** What a sentence says, for a page that has to decide by it. */
export type NoteFact =
  | ServiceFact
  | {
      readonly kind: "prices";
      readonly whose: readonly string[];
      readonly way: "rise" | "fall";
    }
  /** What goes on, although another way to the same end takes it away. */
  | { readonly kind: "kept"; readonly services: readonly ServiceFact[] }
  /** They attack a player who talks to them. */
  | { readonly kind: "fight"; readonly who: string }
  /** They don't talk to a player any more. */
  | { readonly kind: "silence"; readonly who: string }
  /** These people die. */
  | { readonly kind: "death"; readonly whose: readonly string[] }
  /** What a player has to do in another quest before this one can start. */
  | QuestFirst;
export interface QuestFirst {
  readonly kind: "first";
  /**
   * How far the other one has to be: complete, started or at a step after which this one can also start. For
   * `continue` it still has to be open.
   */
  readonly does: "complete" | "start" | "reach" | "continue";
  /** Whether only some characters have to, such as those of one people. */
  readonly isForSome: boolean;
}

export interface QuestStep {
  /** The task in the words of the journal. */
  readonly title: string;
  readonly optional: boolean;
  /** What the journal says when the task begins. */
  readonly journal: readonly string[];
  /** Whom a player talks to or fights for it. */
  readonly people: readonly QuestPerson[];
  readonly items: readonly QuestItem[];
  /** Null when the data doesn't say where. */
  readonly place: PlaceLink | null;
  readonly spots: readonly Spot[];
  /** Such as a skill that every way asks for. */
  readonly conditions: readonly Condition[];
  readonly choice: QuestChoice | null;
  /** Other tasks of the journal that lead on just as well, when no result depends on which one it is. */
  readonly instead: readonly QuestStep[];
  /** The tasks of which each does this one, so that one is enough. */
  readonly anyOf: readonly QuestStep[];
  /** What it saves, or what has to come before it. */
  readonly note: string | null;
  /** What people give a player on the way, and what to avoid. */
  readonly hints: readonly QuestNote[];
}

export interface QuestPerson {
  readonly name: string;
  readonly page: CastLink | null;
  /** How many of them. */
  readonly count: number;
  readonly part: "talk" | "fight";
}

export interface QuestItem {
  readonly item: Link;
  readonly count: number;
  /** The easiest way to it, as on its own page. Null for something that the quest itself hands over. */
  readonly way: string | null;
  /** The creatures that the way names. */
  readonly from: readonly CastLink[];
}

/** Ways to go on that lead to different results. */
export interface QuestChoice {
  readonly options: readonly QuestOption[];
}

export interface QuestOption {
  /** Everything that a player can say or do for exactly this result, the easiest first. */
  readonly ways: readonly QuestDeed[];
  /** Whether the quest is over at once, for a choice in which some options end it and others don't. */
  readonly ends: boolean;
  /** Whether the quest fails with it. */
  readonly fails: boolean;
  /** What has to come before it. */
  readonly note: string | null;
  /** How the talk is decided, when it counts the replies for each side. */
  readonly counted: CountedTalk | null;
  /** What the other one says to it, when nothing else tells the options apart. */
  readonly answer: string | null;
  /** What comes of it: whether the quest goes on, and what else changes. */
  readonly outcome: readonly QuestNote[];
  /** What else is different afterwards, and not after every other choice. */
  readonly changes: readonly QuestNote[];
  /** What the journal says about it. */
  readonly journal: readonly string[];
  /** The tasks that only this choice leads to. */
  readonly steps: readonly QuestStep[];
  /** What a player gets here and not for every other choice. */
  readonly rewards: readonly QuestReward[];
}

/** A conversation in which the side with the most replies wins. */
export interface CountedTalk {
  /** A reply that speaks for the result. */
  readonly title: string;
  /** Everything to say for one way there, from the first reply that sets it apart. */
  readonly way: readonly string[];
  readonly rule: string;
  /** Every reply that speaks for the result. Empty when only the other side has a rule. */
  readonly replies: readonly {
    readonly text: string;
    readonly conditions: readonly Condition[];
    readonly isDouble: boolean;
  }[];
}

export interface QuestAfter {
  readonly people: readonly QuestPerson[];
  readonly place: PlaceLink | null;
  readonly spots: readonly Spot[];
  /** What a player can say for it. Empty when talking to them is enough. */
  readonly ways: readonly QuestDeed[];
  /** The options that lead to an end after which it is possible. Empty when every end allows it. */
  readonly after: readonly string[];
  readonly rewards: readonly QuestReward[];
}

export interface QuestDeed {
  /** What a player does, without what comes of it. */
  readonly kind: "say" | "kill" | "do";
  /** What to say before it. */
  readonly before: readonly string[];
  /** The reply that the player picks, in the words of the game, or whom or what it is about. */
  readonly label: string;
  /** What to say after that. */
  readonly then: readonly string[];
  /** Where to do it, when that is elsewhere than the step. */
  readonly place: PlaceLink | null;
  readonly conditions: readonly Condition[];
  /** Whom the player talks to, attacks or kills for it. */
  readonly pages: readonly CastLink[];
}

export interface QuestReward {
  /** Such as `400 Pennies` or `+100 standing with Westford`. */
  readonly text: string;
  readonly item: Link | null;
  /** For a change of the reputation. */
  readonly standing: { readonly faction: string; readonly by: number } | null;
}

/** A faction that the game shows to a player. */
export interface FactionDocument {
  readonly kind: "faction";
  readonly address: string;
  readonly name: string;
  readonly icon: Icon | null;
  /** Who they are and what they want, from a written text. Empty without one. */
  readonly about: readonly SaidFact[];
  /** The place where most of its members live. Null when they live in many. */
  readonly home: PlaceLink | null;
  /** What a player gets from a step on that a new character doesn't have, from low to high. */
  readonly gains: readonly StandingEffect[];
  /** What a new character has and loses at a step. */
  readonly losses: readonly StandingEffect[];
  /** What makes the standing better, quests first. The biggest change stands first. */
  readonly raises: readonly ChangedStanding[];
  readonly lowers: readonly ChangedStanding[];
  readonly worn: readonly WornStanding[];
  /** Everyone in it whom a player can meet. */
  readonly members: readonly CastLink[];
  /** The members whose prices follow the standing. */
  readonly traders: readonly CastLink[];
}

/** A sentence with who says it in the game. */
export interface SaidFact {
  readonly text: GuideText;
  readonly people: readonly CastLink[];
  readonly books: readonly Link[];
  /** Whether the game explains the word itself, as it does with those that it colors in a conversation. */
  readonly isWord: boolean;
}

/** A word of the world that the game explains itself when a player points at it. */
export interface WordDocument {
  readonly name: string;
  /** Other ways to write it, such as `Otsoboros`. */
  readonly others: readonly string[];
  /** The game can explain one word twice. */
  readonly meanings: readonly string[];
  /** Such as `Karu Language`. Null when the game names none. */
  readonly language: string | null;
  /** Null without a written list. */
  readonly group: Group | null;
  /** Lines in which someone says it. Empty without a written list. */
  readonly quotes: readonly Quotation[];
}

/** Sentences of ours. The links stand in the text in their order. */
export interface LoreText {
  readonly text: string;
  readonly links: readonly { readonly text: string; readonly href: string }[];
}
/** The words of a person or a book. One of the two is null. */
export interface LoreSaidDocument {
  readonly person: CastLink | null;
  readonly book: Link | null;
  /**
   * `[...]` marks a cut, other words in brackets are ours, and what someone does while they speak stands between
   * stars, as the game has it.
   */
  readonly quote: string;
  /** The conversation on their page, by its number from 0, and the question that they answer with it. */
  readonly answer: { readonly talk: number; readonly ask: string } | null;
}
/** What someone says about a question. */
export interface LoreVoiceDocument extends LoreSaidDocument {
  /** Who they are, in a few words. */
  readonly who: LoreText;
  /** What a reader has to know besides. */
  readonly note: LoreText | null;
}
/** A public post of the developers. */
export interface LorePost {
  readonly quote: string;
  readonly href: string;
  readonly title: string;
  readonly site: string;
  readonly date: string;
}
export interface LoreAnswersDocument {
  /** One voice alone, or two that answer each other. */
  readonly exchanges: readonly (readonly LoreVoiceDocument[])[];
  readonly post: LorePost | null;
}
/** A question about the world, with everyone who answers it. */
export interface LoreQuestionDocument extends LoreAnswersDocument {
  readonly address: string;
  readonly title: string;
  readonly intro: LoreText | null;
  /** For search engines. */
  readonly description: string;
  /** What a player may type besides the words of the title. */
  readonly search: string;
  /** Whose scene it shows, such as `places/westford`. */
  readonly picture: string;
  /**
   * Which part of the picture stays in view at the head of the page, from 0 for the upper edge to 100 for the lower
   * one, so that the title covers nothing that matters. Null leaves it to the site.
   */
  readonly focus: number | null;
  /** The pages of what it is about, which lead to it. */
  readonly pages: readonly string[];
  /** What a quest reveals, below a question that gives nothing away. */
  readonly spoilers: readonly (LoreAnswersDocument & {
    readonly title: string;
    readonly quest: string;
  })[];
  /** The addresses of the questions that follow from it. */
  readonly next: readonly string[];
}
/** What the page `/lore` tells before the questions. */
export interface LoreOverviewDocument {
  /** Whose scene stands at the head of the page, such as `places/westford`. */
  readonly picture: string;
  readonly intro: readonly LoreText[];
  readonly post: LorePost | null;
  /** Who rules, each with what the developers add. */
  readonly powers: {
    readonly title: string;
    readonly text: LoreText | null;
    readonly post: LorePost | null;
    readonly all: readonly {
      readonly name: string;
      /** The page, or null for one without it. */
      readonly href: string | null;
      /** The pages of the regions that they rule. */
      readonly rules: readonly string[];
      readonly text: LoreText;
      readonly post: LorePost | null;
    }[];
  };
  /** What happened, in one line of events for each part of the world. No source ties the lines together. */
  readonly history: {
    readonly title: string;
    readonly post: LorePost | null;
    readonly lines: readonly {
      readonly title: string;
      readonly events: readonly {
        readonly name: string;
        /** Such as `About ten years ago`. */
        readonly when: string;
        readonly picture: string;
        readonly text: LoreText;
      }[];
    }[];
  };
  /** The pages that tell more about one subject. */
  readonly subjects: {
    readonly title: string;
    readonly all: readonly {
      readonly name: string;
      readonly href: string;
      readonly line: string;
    }[];
  };
}
/** What the page of a place, a faction or a creature tells about it. */
export interface LorePageDocument {
  /** Such as `/places/ishgana`, or `/lore/spirits` for a subject that has no other page. */
  readonly page: string;
  /** What opens the page of such a subject. Null on a page of something else. */
  readonly head: {
    readonly title: string;
    readonly intro: LoreText;
    /** What a player may type besides the words of the title. */
    readonly search: string;
    /** The same as those of a question. */
    readonly picture: string;
    readonly focus: number | null;
    /** The pages that lead to it. */
    readonly pages: readonly string[];
  } | null;
  readonly sections: readonly {
    readonly title: string;
    /** One of the three is there, and the others are null. */
    readonly blocks: readonly {
      readonly text: LoreText | null;
      readonly said: LoreSaidDocument | null;
      readonly post: LorePost | null;
    }[];
  }[];
  /** The books to read on, each with what it is about. */
  readonly books: readonly { readonly book: Link; readonly line: string }[];
}
export interface LoreDocument {
  readonly overview: LoreOverviewDocument;
  readonly description: string;
  readonly groups: readonly { readonly title: string; readonly questions: readonly string[] }[];
  /** Books that belong together, with what they are about. */
  readonly books: readonly { readonly text: string; readonly books: readonly Link[] }[];
  readonly questions: readonly LoreQuestionDocument[];
  readonly pages: readonly LorePageDocument[];
}

/** A heading of ours under which a list puts several things. */
export interface Group {
  readonly id: string;
  readonly title: string;
}

/** The game's own words with whoever says them, or with the books that hold them. */
export interface Quotation {
  readonly text: string;
  readonly people: readonly CastLink[];
  readonly books: readonly Link[];
}

/**
 * An enchantment that an item of the pages has. The effects of an item name it with `from` and `when`, and hold what it
 * does there.
 */
export interface EnchantmentDocument {
  readonly name: string;
  /** What sets it off. The game gives one name to several that differ in this. */
  readonly when: string | null;
  /** What the game puts beside the name of an item that has it, such as `Barbed` or `of the Victor`. */
  readonly called: readonly string[];
  readonly icon: Icon | null;
  /** What it does for a player. Null without a written list. */
  readonly group: Group | null;
}

export interface StandingEffect {
  /** For a gain the step from which a player has it. For a loss the step at which it ends, and worse ones. */
  readonly step: string;
  /** Whether it goes by what the person thinks of the player. The standing is only a part of that. */
  readonly isPersonal: boolean;
  /** What it is, and what someone says or does without it. */
  readonly text: string;
  readonly without: string;
  /** What ends at a step, for a sentence that goes on with the steps at which it holds: `Ann only sells to you`. */
  readonly only: string;
  /** What a player gets, in a few words such as `a house`. Null for what is only said. */
  readonly brief: string | null;
  readonly page: CastLink | null;
  readonly item: Link | null;
  /** The quests that the text names. */
  readonly quests: readonly string[];
}

export interface ChangedStanding {
  /** Several when it depends on how the quest goes. */
  readonly amounts: readonly number[];
  readonly quest: string | null;
  /** To whom a player says something, and what. Null for what the quest itself changes. */
  readonly page: CastLink | null;
  readonly reply: string | null;
  /** The object that a player uses for it instead, such as a plaque. */
  readonly object: string | null;
  /** Where the object stands. */
  readonly place: PlaceLink | null;
  /** What a player has to know besides, such as after how long it works again. */
  readonly note: string | null;
}

/** Clothes that belong together. One piece does as much as all of them, as in `GetFactionEquipmentModifier`. */
export interface WornStanding {
  /** What the game calls them in a conversation, such as `Raggy Clothing`. */
  readonly name: string;
  readonly items: readonly Link[];
  readonly amount: number;
}

/** The numbers and names on the page about the rules. Shares and speeds are in percent. */
export interface RulesDocument {
  /** How many times the damage a headshot does. */
  readonly headshot: number;
  readonly bounties: {
    /** How many times the value of a stolen thing. */
    readonly theftTimes: number;
    readonly theftLeast: number;
    readonly lock: number;
    readonly assault: number;
    readonly kill: number;
  };
  readonly guards: {
    readonly stopAt: number;
    /** How much bounty costs a day in jail. */
    readonly bountyForDay: number;
  };
  /** With this Alchemy a potion does what its text says. */
  readonly fullAlchemy: number;
  readonly belowSkill: { readonly item: number; readonly enchantments: number };
  readonly broken: { readonly item: number; readonly enchantments: number };
  /** The XP that each level needs for the next one. */
  readonly levels: readonly { readonly level: number; readonly xp: number }[];
  /** What moving costs. The speeds are in percent of the one without a key. */
  readonly moving: {
    readonly runSpeed: number;
    readonly crouchSpeed: number;
    /** With a piece of heavy armor or several. */
    readonly heavyArmorSpeed: number;
    readonly jumpStamina: number;
    readonly dodgeStamina: number;
    /** The seconds until an empty bar is full, with the most and the least Agility. */
    readonly refill: { readonly from: number; readonly to: number };
    readonly fall: {
      /** So many meters hurt nobody. */
      readonly free: number;
      readonly least: number;
      readonly eachMeter: number;
    };
    readonly breath: {
      readonly seconds: number;
      readonly eachEndurance: number;
      /** The health that a second without breath costs. */
      readonly damage: number;
    };
  };
  readonly saving: {
    /** The minutes between two automatic saves. */
    readonly minutes: number;
    /** How many saves of one kind stay. */
    readonly kept: number;
    /** With an enemy so near, in meters, a player can neither save by key nor rest. */
    readonly enemies: number;
  };
  readonly difficulties: readonly {
    readonly name: string;
    /** What is left of the damage that a player does and takes. */
    readonly dealt: number;
    readonly taken: number;
  }[];
  readonly resting: {
    /** What heals a player who waits. */
    readonly supplies: Link;
    /** A day of the game in minutes. */
    readonly day: number;
    /** What a night in a rented bed adds to each gain of XP, and for how many minutes. */
    readonly rested: { readonly xp: number; readonly minutes: number };
  };
  readonly growth: {
    readonly lastLevel: number;
    /** The most points of an attribute for a new character, and later. */
    readonly attribute: { readonly start: number; readonly most: number };
    /** What each major skill gets by itself on every second level. */
    readonly majorSkill: number;
  };
  readonly blocking: {
    /** What is left of the damage of a blocked hit. */
    readonly damage: number;
    /** A block counts as a parry when it begins so many seconds before the hit. */
    readonly parrySeconds: number;
    readonly parryStuns: number;
    /** So many levels above the player, an attacker is parried only with this chance. */
    readonly above: number;
    readonly chance: number;
    /** The Stamina that a blocked hit costs with the rarest kind, a club. `weapons` has the others. */
    readonly club: number;
  };
  readonly stagger: {
    /** The share of the health of an enemy that hits have to take. */
    readonly health: number;
    readonly seconds: number;
  };
  readonly armor: {
    /** What gets through any armor. */
    readonly least: number;
    readonly ratings: readonly number[];
    /** What is left of a hit, for each of the ratings. */
    readonly hits: readonly { readonly hit: number; readonly left: readonly number[] }[];
  };
  /** The kinds of melee weapons. Multiples of the damage stand as they are, such as 1.5. */
  readonly weapons: readonly {
    readonly name: string;
    /** In percent of its own animation, so only weapons of one kind compare by it. */
    readonly speed: number;
    /** What a quick attack takes that hits. */
    readonly seconds: number;
    readonly heavy: number;
    readonly critical: { readonly chance: number; readonly times: number };
    readonly stealth: number;
    readonly bleeds: number;
    readonly stuns: number;
    readonly stamina: { readonly attack: number; readonly heavy: number; readonly block: number };
    /** While a player holds the button for a heavy attack. */
    readonly chargeSpeed: number;
  }[];
  readonly running: {
    /** The Stamina that a second of running costs with a drawn weapon, in light and in heavy armor. */
    readonly light: number;
    readonly heavy: number;
    /** The seconds until Stamina comes back, after using it and after using it up. */
    readonly pause: number;
    readonly emptyPause: number;
  };
  /** The speed of someone who carries too much. */
  readonly overburdened: number;
  /** The chance that a physical hit or a deep fall makes a player Dirty. */
  readonly dirty: number;
  /** The creatures about which the journal says more after every so many that a player kills. */
  readonly journal: readonly { readonly kills: number; readonly names: readonly string[] }[];
  /** What a heavy attack does besides its damage. Distances are in metres. */
  readonly heavyAttacks: {
    readonly dash: { readonly dagger: number; readonly katana: number };
    /** The radius around the blow of a greataxe, and the share of its damage that others take in there. */
    readonly slam: { readonly metres: number; readonly share: number };
  };
  /** The points of damage that daggers add against someone stunned: the weakest for a new character, and the strongest with the highest skill. */
  readonly onStunned: Range;
  /** The Stamina that a shot costs, by the kind of bow. */
  readonly shots: readonly { readonly name: string; readonly stamina: number }[];
  /** From how many metres enemies outdoors hear steps. */
  readonly hearing: {
    /** 0 when nobody hears them at all. */
    readonly steps: readonly {
      readonly stealth: number;
      readonly crouched: number;
      readonly usual: number;
      readonly running: number;
    }[];
    /** With so much Stealth, nobody hears a crouched player. */
    readonly silentFrom: number;
    /** What is left of the distances inside, and through a wall. In percent. */
    readonly inside: number;
    readonly hidden: number;
  };
  /** From how many metres most enemies see a player, and how many degrees to each side. */
  readonly sight: {
    readonly day: number;
    readonly night: number;
    readonly angle: number;
    readonly near: { readonly angle: number; readonly metres: number };
  };
  readonly night: {
    /** The hours in which it is dark outside. */
    readonly from: number;
    readonly to: number;
    readonly torch: { readonly item: Link; readonly metres: number };
    /** Everything that lets its bearer see in the dark. */
    readonly eyes: readonly Link[];
  };
  readonly crime: {
    /** What refusing to go to jail adds to the bounty. */
    readonly refusal: number;
    /** Above this, guards attack at once. */
    readonly attackAt: number;
    /** The places with a jail whose chest holds what the guards took. */
    readonly keeps: readonly PlaceLink[];
  };
  /** How much less someone likes a player for something, in points. */
  readonly offences: {
    /** For a reply whose check fails. */
    readonly failedCheck: number;
    /** For a killing that they see, until the player has no bounty any more. */
    readonly kill: number;
    /** For each hit against them, and how much of it a paid bounty doesn't undo. */
    readonly hit: number;
    readonly hitForGood: number;
    /** For something of theirs, by its value, and how much of it stays at most. */
    readonly theft: { readonly least: number; readonly most: number };
    readonly theftForGood: number;
  };
  readonly lockpick: Link;
  readonly repair: {
    /** What a person asks for each missing point of durability. */
    readonly cost: number;
    readonly kit: Link;
    readonly uses: number;
    /** What one use restores. */
    readonly points: number;
    readonly share: number;
  };
  /** After how many days a merchant has new goods and money again. */
  readonly merchants: { readonly goods: number; readonly money: number };
  readonly brewing: {
    readonly stations: readonly {
      readonly craft: Craft;
      readonly name: string;
      readonly place: PlaceLink;
      readonly spot: Spot;
    }[];
    /** What lets a player brew or cook anywhere. */
    readonly carried: readonly { readonly craft: Craft; readonly item: Link }[];
    /** What a new character can already make. */
    readonly known: readonly { readonly craft: Craft; readonly item: Link }[];
  };
}

/** What holds for the standing with every faction. */
export interface StandingsDocument {
  /** From the worst to the best. */
  readonly steps: readonly {
    readonly name: string;
    /** The first number of the step. Null for the worst one, which has no end. */
    readonly from: number | null;
    /** The number of the step that is nearest to that of a new character. */
    readonly edge: number;
    /** By how many percent a price changes there. */
    readonly prices: number;
    /** The same at the other end of the step. Null for the worst one, where it means nothing any more. */
    readonly pricesAtEnd: number | null;
  }[];
  /** What people think of clothes, whatever faction they belong to. */
  readonly worn: readonly WornStanding[];
}

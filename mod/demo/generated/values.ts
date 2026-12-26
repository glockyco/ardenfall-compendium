// Generated from mod/demo/Records.cs by contract/generate. Change the C# records, not this file.

export interface Brew {
  id: string;
  assetName: string;
  name: string | null;
  knownAtStart: boolean;
  taughtBy: readonly Ref[];
  minimumSkill: number | null;
  ingredients: readonly BrewIngredient[];
  drinkable: readonly BrewResult[];
  throwable: readonly BrewResult[];
}

export interface BrewIngredient {
  tag: Ref;
  count: number;
}

export interface BrewResult {
  item: Ref;
  fromSkill: number;
  toSkill: number;
}

export interface Buyer {
  charisma: number;
  speech: number;
}

export interface CarriedItem {
  item: Ref;
  count: number;
  durability: number | null;
}

export interface Companion {
  source: Ref;
  health: LeveledValue;
  damageToOthers: LeveledValue;
}

export interface Creature {
  character: Ref;
  level: number;
  health: number;
  armor: number;
  attacks: readonly CreatureAttack[];
  wakingDamage: number | null;
}

export interface CreatureAttack {
  assetName: string;
  damage: number;
}

export interface DemoValues {
  merchants: readonly Merchant[];
  creatures: readonly Creature[];
  brews: readonly Brew[];
  loadouts: readonly Loadout[];
  repeatedUses: readonly RepeatedUse[];
  companions: readonly Companion[];
}

export interface ItemFilter {
  only: readonly Ref[] | null;
}

export type Kind =
  | "item"
  | "itemCategory"
  | "itemTag"
  | "lootList"
  | "shop"
  | "tradeDiscount"
  | "recipe"
  | "spell"
  | "effect"
  | "enchantment"
  | "character"
  | "person"
  | "race"
  | "playableRace"
  | "stat"
  | "perk"
  | "trait"
  | "faction"
  | "map"
  | "cell"
  | "regionArea"
  | "barrier"
  | "bubbleLift"
  | "entryArea"
  | "switch"
  | "place"
  | "crimeRegion"
  | "door"
  | "portal"
  | "container"
  | "vines"
  | "placedItem"
  | "plant"
  | "craftingStation"
  | "usableObject"
  | "spawner"
  | "encounter"
  | "quest"
  | "dialogue"
  | "knowledge"
  | "rumour"
  | "tutorial";

export interface LeveledValue {
  slot: number | null;
  base: number;
  perLevel: number;
  rounded: boolean;
}

export interface Loadout {
  character: Ref;
  fromLevel: number;
  carries: readonly CarriedItem[];
}

export interface Merchant {
  id: string;
  level: number;
  gold: number;
  stockDays: number;
  goldDays: number;
  buysIllegalItems: boolean;
  trades: readonly ItemFilter[];
  buyer: Buyer;
  rolls: number;
  stock: readonly Ware[];
  discounts: readonly Ref[];
}

export interface Ref {
  kind: Kind;
  id: string;
}

export interface RepeatedUse {
  item: Ref;
  effect: Ref;
  levels: readonly number[];
}

export interface Ware {
  item: Ref;
  chance: number | null;
  minCount: number;
  maxCount: number;
  averageCount: number;
  price: number;
  discountedPrices: readonly number[];
}

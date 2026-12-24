import type { Brew, DemoValues, Merchant, Ware } from "../../../mod/demo/generated/values.ts";
import type {
  Build,
  CountedRef,
  GameAnswer,
  LeveledRef,
  LootList,
  Recipe,
  Shop,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber, type StatCheck } from "../rules/checks.ts";
import { valueAt } from "../snapshot/facts.ts";
import { indexSnapshot, type LoadedSnapshot, type RowIndex } from "../snapshot/load.ts";
import { demoList } from "./loot.ts";

const PRODUCT = "Ardenfall Demo 2025";

/** People can be above the level that a player can reach, and nobody in the game comes near this one. */
const HIGHEST_LEVEL = 100;

export function isDemo({ productName }: Pick<Build, "productName">): boolean {
  return productName === PRODUCT;
}

/** What the Demo doesn't have at all, so that an empty list is the truth. */
const ABSENT = [
  "regionAreas",
  "crimeRegions",
  "encounters",
  "knowledge",
  "rumours",
] as const satisfies readonly (keyof Snapshot)[];

/** Turns what the rules of the Demo make of its rows into rows that the rules of the full game read alike. */
export function withDemoRules({ snapshot, rows }: LoadedSnapshot): LoadedSnapshot {
  const levelCap = balanceNumber(snapshot.balance, "RPGBalance.levelCap");
  // Its names are patterns such as "Potion of {lvl} {name}", which only the game fills.
  const names = new Map(
    snapshot.gameAnswers.flatMap(({ about, question, answer }) =>
      about.kind === "item" && question === "name" ? [[about.id, answer.join("\n")] as const] : [],
    ),
  );
  const loaded = indexSnapshot({
    ...snapshot,
    ...emptied(snapshot),
    items: snapshot.items.map((item) =>
      item.name?.includes("{") === true ? { ...item, name: names.get(item.id) ?? item.name } : item,
    ),
    gameAnswers: snapshot.gameAnswers.map((answer) => withRealLevels(answer, rows)),
    lootLists: snapshot.lootLists.map((list) => demoList(list, HIGHEST_LEVEL)),
  });
  return {
    ...loaded,
    rules: { ...loaded.rules, checkThreshold: (check) => threshold(check, levelCap) },
  };
}

/**
 * The Demo's tooltips compute the mana and the highest level of a target with the first level of a spell, and
 * casting it uses the second. Both numbers are put right here. One that the first level doesn't explain
 * stays, so that the check of the snapshot reports it.
 */
function withRealLevels(given: GameAnswer, rows: RowIndex): GameAnswer {
  const { about, question, answer } = given;
  const spell = about.kind === "item" ? rows.item.get(about.id)?.spell : undefined;
  if (question !== "tooltip" || spell == null) return given;
  let cast: LeveledRef | null = spell.primary;
  return {
    ...given,
    answer: answer.map((line) => {
      if (line.startsWith("<b>Primary")) cast = spell.primary;
      if (line.startsWith("<b>Secondary")) cast = spell.secondary;
      const { ref, levels = [] } = cast ?? {};
      const [first = 0, second = first] = levels;
      if (line.startsWith(MANA) && first !== second)
        return `${MANA}${Number(spell.manaCost.toFixed(2))}`;
      const shown = UP_TO_LEVEL.exec(line);
      if (shown === null) return line;
      const limit = (rows.spell.get(ref?.id ?? "")?.casts ?? [])
        .flatMap(({ action: { maxTargetLevel } }) => maxTargetLevel ?? [])
        .find((value) => valueAt(value, [first, first]) === Number(shown[1]));
      return limit === undefined
        ? line
        : line.replace(UP_TO_LEVEL, `up to Level ${valueAt(limit, levels)}`);
    }),
  };
}

const UP_TO_LEVEL = /up to Level (\d+)/;
const MANA = "Mana Usage: ";

/** `StatCheck.CalculateStatCheck` of the Demo. */
function threshold({ level, difficulty, isAttribute }: StatCheck, levelCap: number): number {
  const float = Math.fround;
  const step = { low: 1, medium: 2, high: 3 }[difficulty] * (isAttribute ? 3 : 30);
  const share = Math.min(Math.max(float(level / float(levelCap * float(2 / 3))), float(0.05)), 1);
  return Math.ceil(float(float(step * share) / 5)) * 5;
}

/** Members with a gap don't come along when a snapshot is copied. They stay gaps, which refuse to be read. */
function emptied({ gaps }: Snapshot): Partial<Snapshot> {
  return Object.fromEntries(
    gaps.flatMap(({ record, member }) => (record === "Snapshot" ? [[member, []] as const] : [])),
  );
}

/** Puts the Demo's own values where the full game has its shops and recipes. */
export function withDemoValues(
  { snapshot, rules }: LoadedSnapshot,
  values: DemoValues,
): LoadedSnapshot {
  const isAnswered = ({ record, member }: Snapshot["gaps"][number]) =>
    (record === "Snapshot" &&
      (member === "shops" || member === "recipes" || ABSENT.some((absent) => absent === member))) ||
    (record === "CharacterFacts" && member === "shop");
  for (const member of ABSENT) {
    const gap = snapshot.gaps.find((one) => one.record === "Snapshot" && one.member === member);
    if (gap?.reason !== "notInGame")
      throw new Error(`The snapshot doesn't say that the Demo has no ${member}.`);
  }
  const unknown = snapshot.gaps.find((gap) => gap.record === "Snapshot" && !isAnswered(gap));
  if (unknown !== undefined)
    throw new Error(`Nothing says yet what stands in for the ${unknown.member} of the Demo.`);
  const merchants = new Map(values.merchants.map((merchant) => [merchant.id, merchant]));
  const brewed = new Set(values.brews.flatMap(({ ingredients }) => ingredients.map(({ tag }) => tag.id))); // prettier-ignore
  const loaded = indexSnapshot({
    ...snapshot,
    regionAreas: [],
    crimeRegions: [],
    encounters: [],
    knowledge: [],
    rumours: [],
    gaps: snapshot.gaps.filter((gap) => !isAnswered(gap)),
    shops: values.merchants.map(shopOf),
    recipes: values.brews.map(recipeOf),
    lootLists: [...snapshot.lootLists, ...values.merchants.flatMap(({ id, stock }) => stock.map((ware, at) => wareList(id, ware, at)))], // prettier-ignore
    people: snapshot.people.map((person) =>
      merchants.has(person.id)
        ? { ...person, facts: { ...person.facts, shop: { kind: "shop", id: person.id } } }
        : person,
    ),
    // The full game marks what its alchemy uses.
    itemTags: snapshot.itemTags.map((tag) =>
      brewed.has(tag.id) ? { ...tag, tagType: "Alchemy" } : tag,
    ),
  });
  const brews = new Map(values.brews.map((brew) => [brew.id, brew]));
  const highest = Math.max(
    ...values.brews.flatMap(({ drinkable, throwable }) =>
      [...drinkable, ...throwable].map(({ toSkill }) => toSkill),
    ),
  );
  // The row with the highest level that a character reaches comes first.
  const loadouts = Map.groupBy(
    [...values.loadouts].sort((a, b) => b.fromLevel - a.fromLevel),
    ({ character }) => character.id,
  );
  const fighters = new Map(
    values.creatures.map((row) => [`${row.character.id} ${row.level}`, row] as const),
  );
  const merchantOf = (id: string): Merchant => {
    const merchant = merchants.get(id);
    if (merchant === undefined) throw new Error(`The Demo has no merchant ${id}.`);
    return merchant;
  };
  return {
    ...loaded,
    rules: {
      ...rules,
      carries: (character, level) =>
        loadouts.get(character.id)?.find(({ fromLevel }) => fromLevel <= level)?.carries ??
        character.carries,
      fighter: (characterId, _, level) => {
        const row = fighters.get(`${characterId} ${level}`);
        if (row === undefined)
          throw new Error(`The Demo has no values for ${characterId} at level ${level}.`);
        return {
          health: row.health,
          physicalThreshold: row.armor,
          magicThreshold: 0,
          damage: ({ assetName }) =>
            row.attacks.find((attack) => attack.assetName === assetName)?.damage ?? null,
          wakingDamage: row.wakingDamage,
        };
      },
      lastSkill: (recipeId, itemId) => {
        const brew = brews.get(recipeId);
        const results = [...(brew?.drinkable ?? []), ...(brew?.throwable ?? [])];
        const last = results.find(({ item }) => item.id === itemId)?.toSkill ?? highest;
        return last < highest ? last : null;
      },
      stockDays: (id) => merchantOf(id).stockDays,
      price: (id, _, isItem) => {
        const ware = merchantOf(id).stock.find(({ item }) => isItem(item.id));
        if (ware === undefined) throw new Error(`The merchant ${id} doesn't sell the item.`);
        return ware.price;
      },
    },
  };
}

const wareId = (merchantId: string, at: number) => `ware ${at} of ${merchantId}`;

/** In the Demo a shop is a person, so it has the id of one. */
function shopOf({ id, level, gold, buysIllegalItems, stock, discounts }: Merchant): Shop {
  const lists = stock.map((_, at): CountedRef => ({ ref: { kind: "lootList", id: wareId(id, at) }, count: 1 })); // prettier-ignore
  return {
    id,
    assetName: id,
    level,
    gold,
    buysIllegalItems,
    trades: [],
    stock: [{ switchId: null, enabledAtStart: true, lists, items: [] }],
    discounts,
  };
}

/** A list that gives a ware as often as the rolls of the Demo did. */
function wareList(merchantId: string, ware: Ware, at: number): LootList {
  const { item, chance, minCount, maxCount } = ware;
  const nothing = { item: null, list: null, groups: [], weightsByLevel: null };
  const entries = [
    { ...nothing, item, minCount, maxCount, weight: chance ?? 1 },
    ...(chance === null ? [] : [{ ...nothing, minCount: 1, maxCount: 1, weight: 1 - chance }]),
  ];
  const id = wareId(merchantId, at);
  return {
    id,
    assetName: id,
    durability: null,
    groups: [{ takesAll: false, minDraws: 1, maxDraws: 1, entries }],
  };
}

function recipeOf(brew: Brew): Recipe {
  const { id, assetName, name, knownAtStart, minimumSkill, ingredients } = brew;
  return {
    id,
    assetName,
    name,
    description: null,
    tab: "DrinkablePotion",
    minimumSkill,
    products: [brew.drinkable, brew.throwable].flatMap((results) =>
      [...results]
        .sort((a, b) => a.fromSkill - b.fromSkill)
        .map(({ item, fromSkill }) => ({ item, minimumSkill: fromSkill })),
    ),
    ingredients: ingredients.map(({ tag, count }) => ({ item: null, tag, count })),
    knownAtStart,
  };
}

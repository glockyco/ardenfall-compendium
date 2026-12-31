import type { DemoValues, Merchant, Ware } from "../../../mod/demo/generated/values.ts";
import type {
  Build,
  CountedRef,
  GameAnswer,
  LeveledRef,
  LootList,
  Shop,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber, type PassedCheck, type StatCheck } from "../rules/checks.ts";
import { roundHalfToEven } from "../rules/rounding.ts";
import { valueAt } from "../snapshot/facts.ts";
import { DEMO_PRODUCT_NAME } from "../snapshot/identity.ts";
import { indexSnapshot, type LoadedSnapshot, type RowIndex } from "../snapshot/load.ts";
import { demoList } from "./loot.ts";

/** People can be above the level that a player can reach, and nobody in the game comes near this one. */
const HIGHEST_LEVEL = 100;

export function isDemo({ productName }: Pick<Build, "productName">): boolean {
  return productName === DEMO_PRODUCT_NAME;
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
    rules: {
      ...loaded.rules,
      // Its live site stays as it is until the full game takes its place.
      onlyProven: true,
      // Its build 22145060 draws no seed for whoever it spawns.
      rollsAnew: false,
      skillAt: null,
      checkThreshold: (check) => threshold(check, levelCap),
      checkExperience: (check) => experience(check, levelCap),
      experienceAfter: (level) => {
        const number = (name: string) =>
          balanceNumber(snapshot.balance, `RPGBalance.experienceRequirement${name}`);
        return Math.ceil(number("Add") + number("Mult") * level ** number("Exp"));
      },
      manaInTooltip: (itemId) => {
        const spell = rows.item.get(itemId)?.spell;
        const shown = snapshot.gameAnswers
          .find(({ about, question }) => about.id === itemId && question === "tooltip")
          ?.answer.find((line) => line.startsWith(MANA));
        if (spell == null || shown === undefined) return null;
        const mana = Math.trunc(Number(shown.slice(MANA.length)));
        return mana === Math.trunc(spell.manaCost) ? null : mana;
      },
    },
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
const threshold = ({ level, difficulty, isAttribute }: StatCheck, levelCap: number): number =>
  scaled({ low: 1, medium: 2, high: 3 }[difficulty] * (isAttribute ? 3 : 30), level, levelCap);

/**
 * `ChoiceCheck.TryGiveXP`: for a trait or a race `CalculateRaceCheckXP`, and for a stat `CalculateStatCheckXP` of what
 * `CalculateStatCheck` makes of the difficulty. That counts a custom one as the fourth and leaves out its own number.
 */
function experience({ level, stat }: PassedCheck, levelCap: number): number {
  const step =
    stat === null
      ? 30
      : { low: 1, medium: 2, high: 3, custom: 4 }[stat.difficulty] * (stat.isAttribute ? 3 : 30);
  return roundHalfToEven(scaled(step, level, levelCap) * 1.5);
}

function scaled(step: number, level: number, levelCap: number): number {
  const float = Math.fround;
  const share = Math.min(Math.max(float(level / float(levelCap * float(2 / 3))), float(0.05)), 1);
  return Math.ceil(float(float(step * share) / 5)) * 5;
}

/** Members with a gap don't come along when a snapshot is copied. They stay gaps, which refuse to be read. */
function emptied({ gaps }: Snapshot): Partial<Snapshot> {
  return Object.fromEntries(
    gaps.flatMap(({ record, member }) => (record === "Snapshot" ? [[member, []] as const] : [])),
  );
}

/** Puts the Demo's own values where the full game has its shops. */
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
  const loaded = indexSnapshot({
    ...snapshot,
    regionAreas: [],
    crimeRegions: [],
    encounters: [],
    knowledge: [],
    rumours: [],
    gaps: snapshot.gaps.filter((gap) => !isAnswered(gap)),
    shops: values.merchants.map(shopOf),
    // Its potions have recipes, but only `AlchemyInteractive` opens the window for them, and no scene has one.
    recipes: [],
    items: snapshot.items.map((item) =>
      item.teachesRecipe === null ? item : { ...item, teachesRecipe: null },
    ),
    lootLists: [...snapshot.lootLists, ...values.merchants.flatMap(({ id, stock }) => stock.map((ware, at) => wareList(id, ware, at)))], // prettier-ignore
    people: snapshot.people.map((person) =>
      merchants.has(person.id)
        ? { ...person, facts: { ...person.facts, shop: { kind: "shop", id: person.id } } }
        : person,
    ),
  });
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
          physicalArmor: row.armor,
          magicArmor: 0,
          damage: ({ assetName }) =>
            row.attacks.find((attack) => attack.assetName === assetName)?.damage ?? null,
          wakingDamage: row.wakingDamage,
        };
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
function shopOf({ id, level, gold, buysIllegalItems, trades, stock, discounts }: Merchant): Shop {
  const lists = stock.map((_, at): CountedRef => ({ ref: { kind: "lootList", id: wareId(id, at) }, count: 1 })); // prettier-ignore
  return {
    id,
    assetName: id,
    level,
    gold,
    buysIllegalItems,
    trades,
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

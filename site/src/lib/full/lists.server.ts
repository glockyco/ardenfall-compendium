import type { Facts, ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { character } from "#lib/build.ts";
import type { Scale } from "../../../../pipeline/src/rules/scaling.ts";
import { damageOf, perSecondOf, strengthsOf } from "./shots.ts";
import { amountOf } from "../../../../pipeline/src/publish/numbers.ts";
import { atPlace } from "../../../../pipeline/src/publish/at-place.ts";
import { scaleIn } from "./character/steps.ts";
import { lookOf } from "./cast.server.ts";
import { rowUrl } from "./itemlinks.server.ts";
import { isSettlement, items, placeDocuments, spells } from "./documents.server.ts";
import { effectsIn, isPlainWhen } from "./effects.ts";
import { PER_SECOND } from "./facts.ts";
import { formOf, kindOf, type Kind } from "./kinds.ts";
import {
  type Asked,
  type Casting,
  type Cell,
  cellOf,
  type Column,
  type Filter,
  type Growing,
  type Listing,
  type Row,
  type Sale,
} from "./listing.ts";
import { leftOut, range, rankOf, type Source, ways, waysOf as waysTo } from "./sources.ts";
import { placeNamed, questNamed, wayBy } from "./named.server.ts";
import { isSameForAll } from "./needs.ts";
import { nearStart } from "./nearstart.ts";
import { offerOf } from "./selling.server.ts";
import { castsOf, lineOf } from "./spells.server.ts";
import { interiorAt, openedBy } from "./uses.server.ts";
import { beginningOf } from "./reading.ts";
import { linksOf } from "./ways.server.ts";
import { and, placeInText } from "./words.ts";
import { FIXED, type Named } from "./links.ts";

type Entry = { item: ItemDocument; version: Version };
type ColumnOf = Column & { cell: (entry: Entry) => Cell | Growing | Casting | Sale | Asked };
interface Plan {
  /** What it is in a few words, below its name. */
  line?: (entry: Entry) => string;
  /** The pages of what the line names. */
  names?: (entry: Entry) => Named[];
  /** Whether the line goes on with what the item does, which no column says. */
  hasEffects?: boolean;
  columns: ColumnOf[];
  sort: Listing["sort"];
  /** Filters besides the type and the way to get it. */
  filters?: { id: string; label: string; of: (entry: Entry) => string[] }[];
  /** What a new player looks for. Where some lies near the start of the game, it stands above the list. */
  isNeeded?: (entry: Entry) => boolean;
  /** Whether each version has a row of its own, because versions differ in what they do. */
  byVersion?: boolean;
}

const unique = (values: readonly string[]) => [...new Set(values)];

const number = (
  id: string,
  label: string,
  of: (facts: Facts) => number | null | undefined,
  unit = "",
): ColumnOf => ({
  id,
  label,
  cell: ({ version }) => cellOf(of(version.facts) || null, unit),
});
/** A number that follows the reader's character, as on the page of the item. */
const growing = (
  id: string,
  label: string,
  of: (facts: Facts) => number | null,
  by: (facts: Facts) => Scale | null = ({ scale }) => scale,
): ColumnOf => ({
  id,
  label,
  isStrength: true,
  cell: ({ version: { facts } }) => {
    const number = of(facts);
    return { grows: number ? { number, scale: by(facts) } : null };
  },
});

/** The best price that a merchant pays, for the reader's character. */
const sells: ColumnOf = {
  id: "sells",
  label: "Selling price",
  cell: ({ item, version }) => {
    const offer = offerOf(item.type, version);
    return { offer: offer && { value: offer.value, isOwn: offer.isOwn } };
  },
};
/** What merchants ask the reader's character for it. */
const buys: ColumnOf = {
  id: "buys",
  label: "Buying price",
  isPartial: true,
  cell: ({ version }) => ({
    asked: version.sources.some(({ kind }) => kind === "shop") ? version.facts.value : null,
  }),
};
/** What it brings for the room that it takes. */
const perWeight: ColumnOf = {
  id: "per-weight",
  label: "Price per weight",
  cell: (entry) => {
    const own = entry.version.facts.weight;
    return own > 0 ? { ...(sells.cell(entry) as Sale), weight: own } : { text: "" };
  },
};
const weight = number("weight", "Weight", (facts) => facts.weight);
const slotFilter = { id: "slot", label: "Slot", of: ({ version }: Entry) => (version.facts.slot ? [version.facts.slot] : []) }; // prettier-ignore
/** The level that it asks for. The line below the name says of which skill. */
const skill: ColumnOf = {
  id: "skill",
  label: "Needs",
  cell: ({ version: { facts } }) => {
    const { skill: asked, effects } = facts;
    if (!asked) return { text: "" };
    const minimum = facts.scale === null && isSameForAll(effects) ? 0 : asked.minimum;
    if (minimum <= 1) return { text: "No skill", number: 0 };
    const scale = facts.scale ?? effects.flatMap((effect) => scaleIn(effect) ?? [])[0];
    // Some slates work the same at every skill, but still ask for one.
    const id = character.stats.find(({ name }) => name === asked.name)!.id;
    return { ...cellOf(minimum), asks: scale ?? { curve: "slate", attribute: null, skill: id, minimum } }; // prettier-ignore
  },
};

const effect: ColumnOf = {
  id: "effect",
  label: "Effect",
  isText: true,
  cell: ({ item, version }) => {
    const casts = castsOf(item.address, version.name);
    const spell = spells.get(version.facts.spells[0]?.address ?? "");
    return casts ? { casts, does: spell ? lineOf(spell) : "" } : { text: "" };
  },
};
/** What a cast spends. */
const mana: ColumnOf = {
  id: "mana",
  label: "Mana",
  cell: ({ version: { facts } }) => cellOf(facts.manaCost),
};

/** What a player deals with quick attacks or shots that hit. Nothing for what a player throws beside another weapon. */
const perSecond: ColumnOf = {
  id: "per-second",
  label: PER_SECOND,
  isStrength: true,
  isPartial: true,
  cell: ({ version: { facts } }) => {
    const number = perSecondOf(facts);
    return { grows: number === null ? null : { number, scale: facts.scale } };
  },
};

const properties = ({ item }: Entry) =>
  unique(item.uses.ingredientOf.flatMap(({ as }) => (as ? [as] : []))).sort();
const schoolOf = (type: string) => /^\S+ Magic(?= )/.exec(type)?.[0] ?? "";
/** Such as "Light Weapon, both hands". */
const worn = ({ item, version }: Entry) =>
  [item.type, version.facts.slot?.toLowerCase(), version.facts.hardlyHits && "quick attacks almost never hit"].filter(Boolean).join(", "); // prettier-ignore

const plans: Record<string, Plan> = {
  weapons: {
    line: worn,
    columns: [perSecond, growing("damage", "Damage", damageOf), skill, weight, buys, sells],
    sort: { by: "per-second", down: true },
    isNeeded: ({ version }) => damageOf(version.facts) !== null && !version.facts.addsToBow,
    filters: [slotFilter],
  },
  armor: {
    line: worn,
    columns: [
      growing("physical", "Physical armor", (facts) => facts.physicalArmor),
      growing("magic", "Magic armor", (facts) => facts.magicArmor, (facts) => facts.magicScale), // prettier-ignore
      skill,
      weight,
      buys,
      sells,
    ],
    sort: { by: "physical", down: true },
    filters: [slotFilter],
  },
  clothes: {
    line: ({ version }) => version.facts.slot ?? "",
    columns: [weight, buys, sells],
    sort: { by: "name", down: false },
    filters: [slotFilter],
  },
  jewelry: {
    columns: [buys, sells],
    sort: { by: "name", down: false },
    byVersion: true,
  },
  potions: { columns: [buys, sells], sort: { by: "name", down: false } },
  food: { columns: [buys, sells], sort: { by: "name", down: false } },
  magic: {
    line: ({ item }) => schoolOf(item.type),
    hasEffects: false,
    columns: [
      effect,
      mana,
      number("cooldown", "Cooldown", (facts) => facts.cooldown, " s"),
      skill,
      buys,
      sells,
    ],
    sort: { by: "source", down: false },
    filters: [
      { id: "form", label: "Form", of: ({ item }) => [formOf(item.type)] },
      { id: "school", label: "School", of: ({ item }) => [schoolOf(item.type)].filter(Boolean) },
    ],
  },
  ingredients: {
    line: (entry) => properties(entry).join(", "),
    columns: [
      {
        id: "recipes",
        label: "Recipes",
        cell: ({ item }) => cellOf(item.uses.ingredientOf.length || null),
      },
      buys,
      sells,
    ],
    sort: { by: "recipes", down: true },
    filters: [{ id: "property", label: "Property", of: properties }],
  },
  recipes: {
    line: ({ version }) => {
      const { name, ingredients = [] } = version.facts.teaches ?? {};
      const needed = and(ingredients.map(({ count, name: own }) => amountOf(own, count)));
      return name ? `Makes ${name}${needed ? ` from ${needed}` : ""}` : "";
    },
    names: ({ version }) =>
      (version.facts.teaches?.ingredients ?? []).flatMap(({ items: some }) => linksOf(some)),
    columns: [buys, sells],
    sort: { by: "name", down: false },
    filters: [
      {
        id: "craft",
        label: "Craft",
        of: ({ version }) => (version.facts.teaches ? [version.facts.teaches.craft] : []),
      },
    ],
  },
  books: {
    line: ({ item, version }) => {
      const { raises, pages = [] } = version.facts.book ?? {};
      const start = beginningOf(item.name, pages);
      return [raises ? `Raises ${raises.name} by ${raises.by}.` : "", start && `"${start}"`].filter(Boolean).join(" "); // prettier-ignore
    },
    columns: [buys, sells],
    sort: { by: "name", down: false },
  },
  keys: {
    line: ({ item: { uses, ...item } }) =>
      unique([
        ...uses.opens.map(
          (door) => `Opens ${placeInText(openedBy(item.name, door))} ${atPlace(door.place.name)}`,
        ),
        ...uses.quests.map(({ quest, text }) => (quest ? `Quest: ${quest}` : text)),
      ]).join(". "),
    names: ({ item: { uses } }) => [
      ...uses.opens.flatMap(({ name, place }) => [
        ...placeNamed(interiorAt(name) ?? place),
        ...placeNamed(place),
      ]),
      ...uses.quests.flatMap(({ quest }) => (quest ? questNamed(quest) : [])),
    ],
    columns: [],
    sort: { by: "name", down: false },
  },
  other: { columns: [buys, sells, weight, perWeight], sort: { by: "sells", down: true } },
};

/** What an item is in a few words, below its name. */
export const noteOf = (item: ItemDocument, version: Version): string =>
  plans[kindOf(item.type).id]!.line?.({ item, version }) ?? "";

/** What a version does, each with what sets it off. */
const effectsOf = ({ facts }: Version): Row["effects"] =>
  effectsIn(facts).map(({ when, text, grows }) => ({
    when: isPlainWhen(when) ? null : when,
    text,
    grows,
  }));

/** Such as `Lesser` and `Supreme`, because a guide asks for one of them by name. Nothing where the others have names of their own. */
function gradesOf(others: readonly Version[]): string[] {
  const known = others.filter(({ sources }) => sources.length > 0);
  const isStrength = ({ label, name }: Version) => label !== null && label !== name && name.includes(label); // prettier-ignore
  return known.every(isStrength) ? known.map(({ label }) => label!) : [];
}

/** The first way in a few words. The price has a column of its own. */
const wayWithin = (sources: readonly Source[]) => wayBy(sources.map((source) => ({ ...source, price: null })), null, true); // prettier-ignore
/** How strong the creatures are that attack a player where something lies. Those of a town belong to its people. */
function dangerAt(source: Source | undefined): string | null {
  const place = source?.place && placeDocuments.get(source.place.address);
  if (
    !place ||
    isSettlement(place) ||
    !/^(?:lying|plant|container|body|creature)$/.test(source.kind)
  )
    return null;
  const isThere = (where: string | null) => (where ?? place.name) === source.place!.name;
  const levels = place.creatures
    .filter(({ where, attacks }) => attacks && isThere(where))
    .map(({ level }) => level);
  if (levels.length === 0) return null;
  const from = Math.min(...levels.map((each) => each.from));
  const to = Math.max(...levels.map((each) => each.to));
  return `Creatures of level ${range({ from, to })}`.replace(/(?<=level.*) | (?=\d)/g, FIXED);
}

function rowOf(entry: Entry, plan: Plan): Row {
  const { item, version } = entry;
  const many = item.versions.length > 1;
  const name = many ? version.name : item.name;
  const sources = version.sources;
  const href = rowUrl(item, version);
  const others = plan.byVersion ? [] : item.versions.filter((each) => each !== version);
  return {
    item: plan.byVersion ? href : item.address,
    href,
    name: item.addition ? `${name} (${item.addition})` : name,
    look: lookOf(item.address),
    note: plan.line?.(entry) ?? "",
    names: plan.names?.(entry) ?? [],
    effects: plan.hasEffects === false ? [] : effectsOf(version),
    cells: plan.columns.map((column) => column.cell(entry)),
    strengths: strengthsOf(version.facts),
    source: sources.length > 0 ? wayWithin(sources) : null,
    danger: dangerAt(sources[0]),
    more: leftOut(version, others, { names: gradesOf(others) }),
    rank: rankOf(sources),
    ways: Object.fromEntries(
      waysTo(sources)
        .slice(1)
        .map(({ title, rows }) => [
          title,
          { source: wayWithin(rows), rank: rankOf(rows), danger: dangerAt(rows[0]) },
        ]),
    ),
    tag: version.facts.illegal ? "Illegal" : null,
    picks: {
      type: [item.type],
      // Every way to get it, in the words of the filter.
      from: waysTo(sources).map(({ title }) => title),
      ...Object.fromEntries((plan.filters ?? []).map(({ id, of }) => [id, of(entry)])),
    },
    words: version.facts.enchantments.join(" "),
  };
}

export function listingOf(kind: Kind): Listing {
  const plan = plans[kind.id];
  if (!plan) throw new Error(`the list "${kind.id}" has no columns`);
  const entries = [...items.values()]
    .filter(({ type }) => kindOf(type) === kind)
    .flatMap((item) => item.versions.map((version): Entry => ({ item, version })));
  const full = entries.map((entry) => rowOf(entry, plan));
  // A column in which no row says anything goes.
  const isUsed = (cell: Row["cells"][number]) => ("grows" in cell ? cell.grows !== null : "asked" in cell ? cell.asked !== null : "offer" in cell ? cell.offer !== null : "casts" in cell || cell.text !== ""); // prettier-ignore
  const used = plan.columns.map((_, at) => full.some(({ cells }) => isUsed(cells[at]!)));
  const rows = full.map((row) => ({ ...row, cells: row.cells.filter((_, at) => used[at]) }));
  const columns = plan.columns.filter((_, at) => used[at]).map(({ cell: _, ...column }) => column);
  const isSorted =
    /^(?:name|source)$/.test(plan.sort.by) || columns.some(({ id }) => id === plan.sort.by);
  const worth = columns.some(({ id }) => id === "sells") ? { by: "sells", down: true } : { by: "name", down: false }; // prettier-ignore
  const sort = isSorted ? plan.sort : worth;
  const order: Record<string, readonly string[]> = {
    type: kind.types,
    from: ways.map(({ title }) => title),
  };
  const filters: Filter[] = [
    // The form and the school say the same as the types of magic.
    ...(kind.id === "magic" ? [] : [{ id: "type", label: "Kind" }]),
    ...(plan.filters ?? []),
    { id: "from", label: "Source" },
  ]
    .map(({ id, label }) => {
      const found = unique(rows.flatMap(({ picks }) => picks[id] ?? []));
      return { id, label, options: order[id]?.filter((value) => found.includes(value)) ?? found.sort() }; // prettier-ignore
    })
    .filter(({ options }) => options.length > 1);
  /** Things to buy, unless a player only finds most of them. */
  const isBought = (at: number) => rows.filter(({ source, cells }) => source && isUsed(cells[at]!)).length * 2 >= rows.filter(({ source }) => source).length; // prettier-ignore
  const main = columns.find(({ id, isText }, at) => !isText && id !== "weight" && (id !== "buys" || isBought(at)))?.id ?? null; // prettier-ignore
  const near = plan.isNeeded ? nearStart(entries, plan.isNeeded) : [];
  const first = near.map(({ entry, source }): Row => {
    const row = rows[entries.indexOf(entry)]!;
    return { ...row, source: wayWithin([source]), danger: null, more: null };
  });
  return { columns, main, filters, sort, rows, first };
}

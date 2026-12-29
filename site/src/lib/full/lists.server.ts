import type { Facts, ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { character, isDemo } from "#lib/build.ts";
import type { GrownText, Scale } from "../../../../pipeline/src/rules/scaling.ts";
import { damageOf } from "./shots.ts";
import { amountOf } from "../../../../pipeline/src/publish/numbers.ts";
import { atPlace } from "../../../../pipeline/src/publish/at-place.ts";
import { scaleIn } from "./character/steps.ts";
import { lookOf } from "./cast.server.ts";
import { items, spells } from "./documents.server.ts";
import { isPlainWhen, shared } from "./effects.ts";
import { manaOf } from "./facts.ts";
import { kindOf, type Kind } from "./kinds.ts";
import {
  type Casting,
  type Cell,
  type Column,
  type Filter,
  type Growing,
  type Listing,
  rangeOf,
  type Row,
  type Sale,
} from "./listing.ts";
import {
  confirmed,
  easiestVersion,
  idOf,
  leftOut,
  rankOf,
  ways,
  waysOf as waysTo,
} from "./sources.ts";
import { placeNamed, questNamed, wayBy, wayToItem } from "./named.server.ts";
import { isSameForAll } from "./needs.ts";
import { offerOf } from "./selling.server.ts";
import { castsOf, lineOf } from "./spells.server.ts";
import { interiorAt, openedBy } from "./uses.server.ts";
import { linksOf } from "./ways.server.ts";
import { detailsOf, speedLabel } from "./weapons.server.ts";
import { and } from "./words.ts";
import type { Named } from "./links.ts";

type Entry = { item: ItemDocument; versions: readonly Version[] };
type ColumnOf = Column & { cell: (entry: Entry) => Cell | Growing | Casting | Sale };
interface Plan {
  /** What it is in a few words, below its name. */
  line?: (entry: Entry) => string;
  /** The pages of what the line names. */
  names?: (entry: Entry) => Named[];
  /** Whether that line has the number that a player compares, so that a phone needs no other. */
  isTold?: boolean;
  /** Whether the line goes on with what the item does, which no column says. */
  hasEffects?: boolean;
  columns: ColumnOf[];
  sort: Listing["sort"];
  /** Filters besides the type and the way to get it. */
  filters?: { id: string; label: string; of: (entry: Entry) => string[] }[];
  /** Whether each version has a row, because versions differ in what they do. */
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
  cell: ({ versions }) =>
    rangeOf(
      versions.flatMap(({ facts }) => of(facts) || []),
      unit,
    ),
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
  cell: ({ versions }) => ({
    grows: versions.flatMap(({ facts }) => {
      const number = of(facts);
      return number ? [{ number, scale: by(facts), isAdded: facts.addsToBow }] : [];
    }),
  }),
});

/** The best price that a merchant pays, for the reader's character. */
const sells: ColumnOf = {
  id: "sells",
  label: "Sells for",
  cell: ({ item, versions }) => ({
    offers: versions.flatMap((version) => {
      const offer = offerOf(item.type, version);
      return offer ? [{ value: offer.value, isOwn: offer.isOwn }] : [];
    }),
  }),
};
/** What it brings for the room that it takes. */
const perWeight: ColumnOf = {
  id: "per-weight",
  label: "Price per weight",
  cell: (entry) => {
    const own = entry.versions[0]!.facts.weight;
    return own > 0 ? { ...(sells.cell(entry) as Sale), weight: own } : { text: "" };
  },
};
const weight = number("weight", "Weight", (facts) => facts.weight);
const slotsOf = ({ versions }: Entry) =>
  unique(versions.flatMap(({ facts }) => (facts.slot ? [facts.slot] : [])));
const slotFilter = { id: "slot", label: "Slot", of: slotsOf };
const idOfStat = (versions: readonly Version[]) => {
  const name = versions.flatMap(({ facts }) => facts.skill?.name ?? [])[0];
  return character.stats.find((stat) => stat.name === name)!.id;
};
/** The level that it asks for. The line below the name says of which skill. */
const skill: ColumnOf = {
  id: "skill",
  label: "Needs skill",
  cell: ({ versions }) => {
    const asked = versions.flatMap(({ facts }) =>
      facts.skill
        ? [facts.scale === null && isSameForAll(facts.effects) ? 0 : facts.skill.minimum]
        : [],
    );
    const range = rangeOf(asked.map((minimum) => (minimum > 1 ? minimum : 0)));
    const [first] = versions;
    const scale =
      first!.facts.scale ?? first!.facts.effects.flatMap((effect) => scaleIn(effect) ?? [])[0];
    if (range.high === 0) return { ...range, text: "None" };
    // Some slates work the same at every skill, but still ask for one.
    const asks = scale ?? { curve: "slate", attribute: null, skill: idOfStat(versions), minimum: range.high! }; // prettier-ignore
    return { ...range, asks };
  },
};

/** The numbers of the strongest version, because the page has the others. */
const effect: ColumnOf = {
  id: "effect",
  label: "Effect",
  isText: true,
  cell: ({ item, versions }) => {
    const casts = castsOf(item.address, versions.at(-1)!.name);
    const spell = spells.get(versions[0]!.facts.spells[0]?.address ?? "");
    return casts ? { casts, does: spell ? lineOf(spell) : "" } : { text: "" };
  },
};
/** What a cast spends. The page of the item says where a player has to have more. */
const mana: ColumnOf = {
  id: "mana",
  label: "Mana",
  cell: ({ versions }) => {
    const asked = versions.flatMap(({ facts }) => (facts.manaCost === null ? [] : manaOf(facts)));
    return rangeOf(asked.map(({ spent }) => spent));
  },
};

/** How fast a weapon is, in percent of the game's own measure where nobody has counted its attacks. */
const speed: ColumnOf = {
  id: "speed",
  label: speedLabel,
  isPartial: true,
  cell: ({ item: { address }, versions }) =>
    rangeOf(
      versions.flatMap(({ facts }) => {
        const found = detailsOf(address, facts).find(({ label }) => label === speedLabel);
        return found ? [Number.parseFloat(found.value)] : [];
      }),
      isDemo ? "" : "%",
    ),
};

const properties = ({ item }: Entry) =>
  unique(item.uses.ingredientOf.flatMap(({ as }) => (as ? [as] : []))).sort();
const formOf = (type: string) => type.split(" ").at(-1)!;
const schoolOf = (type: string) => /^\S+ Magic(?= )/.exec(type)?.[0] ?? "";
/** Such as "Light Weapon, both hands". */
const worn = (entry: Entry) =>
  [entry.item.type, slotsOf(entry).join(" or ").toLowerCase()].filter(Boolean).join(", ");

const plans: Record<string, Plan> = {
  weapons: {
    line: worn,
    columns: [growing("damage", "Damage", damageOf), speed, skill, weight, sells],
    sort: { by: "damage", down: true },
    filters: [slotFilter],
  },
  armor: {
    line: worn,
    columns: [
      growing("physical", "Physical armor", (facts) => facts.physicalArmor),
      growing("magic", "Magic armor", (facts) => facts.magicArmor, (facts) => facts.magicScale), // prettier-ignore
      skill,
      weight,
      sells,
    ],
    sort: { by: "physical", down: true },
    filters: [slotFilter],
  },
  clothes: {
    line: (entry) => slotsOf(entry).join(" or "),
    columns: [weight, sells],
    sort: { by: "name", down: false },
    filters: [slotFilter],
  },
  jewelry: { isTold: true, columns: [sells], sort: { by: "name", down: false }, byVersion: true },
  potions: { isTold: true, columns: [sells], sort: { by: "name", down: false } },
  food: { isTold: true, columns: [sells], sort: { by: "name", down: false } },
  magic: {
    line: ({ item }) => schoolOf(item.type),
    hasEffects: false,
    columns: [
      effect,
      mana,
      number("cooldown", "Cooldown", (facts) => facts.cooldown, " s"),
      skill,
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
        cell: ({ item }) => rangeOf([item.uses.ingredientOf.length].filter(Boolean)),
      },
      sells,
    ],
    sort: { by: "recipes", down: true },
    filters: [{ id: "property", label: "Property", of: properties }],
  },
  recipes: {
    line: ({ versions }) => {
      const { name, ingredients = [] } = versions[0]!.facts.teaches ?? {};
      const needed = and(ingredients.map(({ count, name: own }) => amountOf(own, count)));
      return name ? `Makes ${name}${needed ? ` from ${needed}` : ""}` : "";
    },
    names: ({ versions }) =>
      (versions[0]!.facts.teaches?.ingredients ?? []).flatMap(({ items: some }) => linksOf(some)),
    columns: [sells],
    sort: { by: "name", down: false },
    filters: [
      {
        id: "craft",
        label: "Craft",
        of: ({ versions }) => versions.flatMap(({ facts }) => facts.teaches?.craft ?? []),
      },
    ],
  },
  books: {
    line: ({ versions }) => {
      const raises = versions[0]!.facts.book?.raises;
      return raises ? `Raises ${raises.name} by ${raises.by}` : "";
    },
    columns: [sells],
    sort: { by: "name", down: false },
  },
  keys: {
    line: ({ item: { uses, ...item } }) =>
      unique([
        ...uses.opens.map(
          (door) => `Opens ${openedBy(item.name, door)} ${atPlace(door.place.name)}`,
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
  other: { columns: [sells, weight, perWeight], sort: { by: "sells", down: true } },
};

/** What an item is in a few words, below its name. */
export const noteOf = (item: ItemDocument, versions: readonly Version[]): string =>
  plans[kindOf(item.type).id]!.line?.({ item, versions }) ?? "";

/** The effects of every version, when they say the same around other numbers. */
function effectsOf(versions: readonly Version[]): GrownText[][] {
  const all = versions.map(({ facts }) => facts.effects);
  const texts = all.map((own) => own.map(({ text }) => text));
  const [first = []] = texts;
  const isAlike = texts.every((own) => own.length === first.length) && shared(texts).length === first.length; // prettier-ignore
  if (!isAlike) return [];
  return all.map((own) =>
    own.map(({ when, text, grows }, at) => {
      // An effect that something else sets off says so once.
      const isTold = isPlainWhen(when) || own[at - 1]?.when === when;
      return { text: isTold ? text : `${when}: ${text}`, grows };
    }),
  );
}

/** Every way to get any of the versions, in the words of the filter. */
function waysOf(versions: readonly Version[]): string[] {
  return unique(versions.flatMap(({ sources }) => waysTo(sources).map(({ title }) => title)));
}

/** Such as `Lesser` and `Supreme`, because a guide asks for one of them by name. Nothing where the others have names of their own. */
function strengthsBeside(first: Version | undefined, versions: readonly Version[]): string[] {
  const others = versions.filter((each) => each !== first && confirmed(each.sources).length > 0);
  const isStrength = ({ label, name }: Version) => label !== null && label !== name && name.includes(label); // prettier-ignore
  return first && others.every(isStrength) ? others.map(({ label }) => label!) : [];
}

function rowOf(entry: Entry, plan: Plan): Row {
  const { item, versions } = entry;
  const single = plan.byVersion ? versions[0]! : null;
  // The same way that the page begins with.
  const first = easiestVersion({ ...item, versions: [...versions] });
  const many = item.versions.length > 1;
  const name = single && many ? single.name : item.name;
  return {
    href: `/items/${item.address}${single && many ? `#${idOf(single)}` : ""}`,
    name: item.addition ? `${name} (${item.addition})` : name,
    look: lookOf(item.address),
    note: plan.line?.(entry) ?? "",
    names: plan.names?.(entry) ?? [],
    effects: plan.hasEffects === false ? [] : effectsOf(versions),
    cells: plan.columns.map((column) => column.cell(entry)),
    source: single && many ? (first ? wayBy(confirmed(first.sources)) : null) : wayToItem(item),
    more: leftOut(versions, "version", strengthsBeside(first, versions)),
    rank: rankOf(first ? confirmed(first.sources) : []),
    unconfirmed: first ? null : (versions.find((each) => each.unconfirmed)?.unconfirmed ?? null),
    picks: {
      type: [item.type],
      from: waysOf(versions),
      ...Object.fromEntries((plan.filters ?? []).map(({ id, of }) => [id, of(entry)])),
    },
    words: unique(versions.flatMap(({ name: own, facts }) => [own, ...facts.enchantments]))
      .filter((word) => word !== name)
      .join(" "),
  };
}

export function listingOf(kind: Kind): Listing {
  const plan = plans[kind.id];
  if (!plan) throw new Error(`the list "${kind.id}" has no columns`);
  const entries = [...items.values()]
    .filter(({ type }) => kindOf(type) === kind)
    .flatMap((item): Entry[] =>
      plan.byVersion
        ? item.versions.map((version) => ({ item, versions: [version] }))
        : [{ item, versions: item.versions }],
    );
  const full = entries.map((entry) => rowOf(entry, plan));
  // The Demo has nothing for some columns, such as recipes or magic armor.
  const isUsed = (cell: Row["cells"][number]) => ("grows" in cell ? cell.grows.length > 0 : "offers" in cell ? cell.offers.length > 0 : "casts" in cell || cell.text !== ""); // prettier-ignore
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
  return { columns, main: plan.isTold ? null : (columns[0]?.id ?? null), filters, sort, rows };
}

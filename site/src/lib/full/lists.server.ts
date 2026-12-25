import type { Facts, ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { amountOf } from "../../../../pipeline/src/publish/numbers.ts";
import { items } from "./documents.server.ts";
import { kindOf, type Kind } from "./kinds.ts";
import { sorted, type Cell, type Column, type Filter, type Listing, type Row } from "./listing.ts";
import { iconUrl } from "./pictures.ts";
import { photosOf } from "./photos.server.ts";
import { thumbOf } from "./photos.ts";
import {
  confirmed,
  easiest,
  easiestVersion,
  gist,
  idOf,
  money,
  ways,
  waysOf as waysTo,
} from "./sources.ts";

type Entry = { item: ItemDocument; versions: readonly Version[] };
type ColumnOf = Column & { cell: (entry: Entry) => Cell };
interface Plan {
  columns: ColumnOf[];
  sort: Listing["sort"];
  /** Filters besides the type and the way to get it. */
  filters?: { id: string; label: string; of: (entry: Entry) => string[] }[];
  /** Whether each version has a row, because versions differ in what they do. */
  byVersion?: boolean;
}

const none: Cell = { text: "" };
const unique = (values: readonly string[]) => [...new Set(values)];

/** The range over all versions, such as "80 to 200 s". */
function numbers(values: readonly (number | null | undefined)[], unit = ""): Cell {
  const known = values.filter((value): value is number => typeof value === "number");
  if (known.length === 0) return none;
  const [low, high] = [Math.min(...known), Math.max(...known)];
  return { text: `${low === high ? low : `${low} to ${high}`}${unit}`, low, high };
}
const number = (
  id: string,
  label: string,
  of: (facts: Facts) => number | null | undefined,
  unit = "",
): ColumnOf => ({
  id,
  label,
  numeric: true,
  cell: ({ versions }) => numbers(versions.map(({ facts }) => of(facts) || null), unit), // prettier-ignore
});
const text = (id: string, label: string, of: (entry: Entry) => string): ColumnOf => ({
  id,
  label,
  numeric: false,
  cell: (entry) => ({ text: of(entry) }),
});

const value = number("value", `Value in ${money}`, (facts) => facts.value);
const weight = number("weight", "Weight", (facts) => facts.weight);
const slotsOf = ({ versions }: Entry) =>
  unique(versions.flatMap(({ facts }) => (facts.slot ? [facts.slot] : [])));
const slot = text("slot", "Slot", (entry) => slotsOf(entry).join(" or "));
const slotFilter = { id: "slot", label: "Slot", of: slotsOf };
const skill = text("skill", "Skill", ({ versions }) => {
  const asked = versions.flatMap(({ facts }) => (facts.skill ? [facts.skill] : []));
  const levels = numbers(asked.map(({ minimum }) => minimum));
  return asked[0] && levels.high ? `${asked[0].name} ${levels.text}` : "";
});
const does = text("effect", "Effect", ({ versions }) =>
  versions[0]!.facts.effects.length > 0
    ? // The key that sets a spell off says nothing in a list.
      gist(versions[0]!.facts).replaceAll("Primary: ", "")
    : "",
);

/** What a drink or meal applies. The first one counts for sorting. */
const applied: ColumnOf[] = [
  text("effect", "Effect", ({ versions }) =>
    unique(versions[0]!.facts.applies.map(({ effect }) => effect)).join(", "),
  ),
  number("strength", "Amount", (facts) => facts.applies[0]?.level),
  number("lasts", "Duration", (facts) => facts.applies[0]?.seconds, " s"),
];

const properties = ({ item }: Entry) =>
  unique(item.uses.ingredientOf.flatMap(({ as }) => (as ? [as] : []))).sort();
const formOf = (type: string) => type.split(" ").at(-1)!;
const schoolOf = (type: string) => (type.includes(" Magic ") ? type.split(" Magic ")[0]! : "");

const plans: Record<string, Plan> = {
  weapons: {
    columns: [number("damage", "Damage", (facts) => facts.damage), skill, weight, value],
    sort: { by: "damage", down: true },
    filters: [slotFilter],
  },
  armor: {
    columns: [
      number("physical", "Physical", (facts) => facts.physicalArmor),
      number("magic", "Magic", (facts) => facts.magicArmor),
      slot,
      skill,
      weight,
      value,
    ],
    sort: { by: "physical", down: true },
    filters: [slotFilter],
  },
  clothes: {
    columns: [slot, does, weight, value],
    sort: { by: "name", down: false },
    filters: [slotFilter],
  },
  jewelry: { columns: [does, value], sort: { by: "effect", down: false }, byVersion: true },
  potions: { columns: [...applied, value], sort: { by: "effect", down: false } },
  food: { columns: [...applied, value], sort: { by: "strength", down: true } },
  magic: {
    columns: [
      does,
      number("mana", "Mana", (facts) => facts.manaCost),
      number("cooldown", "Cooldown", (facts) => facts.cooldown, " s"),
      skill,
      value,
    ],
    sort: { by: "name", down: false },
    filters: [
      { id: "form", label: "Form", of: ({ item }) => [formOf(item.type)] },
      { id: "school", label: "School", of: ({ item }) => [schoolOf(item.type)].filter(Boolean) },
    ],
  },
  ingredients: {
    columns: [
      text("property", "Property", (entry) => properties(entry).join(", ")),
      {
        id: "recipes",
        label: "Recipes",
        numeric: true,
        cell: ({ item }) => numbers([item.uses.ingredientOf.length || null]),
      },
      value,
    ],
    sort: { by: "recipes", down: true },
    filters: [{ id: "property", label: "Property", of: properties }],
  },
  recipes: {
    columns: [
      text("makes", "Makes", ({ versions }) => versions[0]!.facts.teaches?.name ?? ""),
      text("needs", "Needs", ({ versions }) =>
        (versions[0]!.facts.teaches?.ingredients ?? [])
          .map(({ count, name }) => amountOf(name, count))
          .join(", "),
      ),
      value,
    ],
    sort: { by: "name", down: false },
    filters: [
      {
        id: "craft",
        label: "Kind",
        of: ({ versions }) => versions.flatMap(({ facts }) => facts.teaches?.craft ?? []),
      },
    ],
  },
  books: {
    columns: [
      text("raises", "Raises", ({ versions }) => {
        const raises = versions[0]!.facts.book?.raises;
        return raises ? `${raises.name} by ${raises.by}` : "";
      }),
      value,
    ],
    sort: { by: "raises", down: false },
  },
  keys: {
    columns: [
      text("use", "Used for", ({ item: { uses } }) =>
        unique([
          ...uses.opens.map(({ name, place }) => `Opens ${name}: ${place.name}`),
          ...uses.quests.map(({ quest, text }) => (quest ? `Quest: ${quest}` : text)),
        ]).join(". "),
      ),
    ],
    sort: { by: "name", down: false },
  },
  other: { columns: [weight, value], sort: { by: "value", down: true } },
};

/** Every way to get any of the versions, in the words of the filter. */
function waysOf(versions: readonly Version[]): string[] {
  return unique(versions.flatMap(({ sources }) => waysTo(sources).map(({ title }) => title)));
}

function rowOf(entry: Entry, plan: Plan, isMixed: boolean): Row {
  const { item, versions } = entry;
  const single = plan.byVersion ? versions[0]! : null;
  // The same way that the page begins with.
  const first = easiestVersion({ ...item, versions: [...versions] });
  const many = item.versions.length > 1;
  const name = single && many ? single.name : item.name;
  return {
    href: `/items/${item.address}${single && many ? `#${idOf(single)}` : ""}`,
    name: item.addition ? `${name} (${item.addition})` : name,
    icon: item.icon && iconUrl(item.icon),
    picture: thumbOf(photosOf("item", item.address).cutout),
    // Where all have one type, the title of the list says it.
    note: [isMixed ? item.type : "", many && !single ? `${item.versions.length} versions` : ""]
      .filter(Boolean)
      .join(", "),
    cells: plan.columns.map((column) => column.cell(entry)),
    source: first ? easiest(confirmed(first.sources)) : null,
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
  const isMixed = new Set(entries.map(({ item }) => item.type)).size > 1;
  const full = entries.map((entry) => rowOf(entry, plan, isMixed));
  // The Demo has nothing for some columns, such as recipes or magic armor.
  const used = plan.columns.map((_, at) => full.some(({ cells }) => cells[at]!.text !== ""));
  const rows = full.map((row) => ({ ...row, cells: row.cells.filter((_, at) => used[at]) }));
  const columns = plan.columns
    .filter((_, at) => used[at])
    .map(({ id, label, numeric }) => ({ id, label, numeric }));
  const isSorted = plan.sort.by === "name" || columns.some(({ id }) => id === plan.sort.by);
  const sort = isSorted ? plan.sort : { by: "name", down: false };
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
  return { columns, filters, sort, rows: sorted(rows, columns, sort) };
}

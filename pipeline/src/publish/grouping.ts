import type { Item } from "../../../contract/generated/snapshot.ts";
import { isMoney } from "../rules/money.ts";
import { shownItemName } from "../rules/names.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import { shownText } from "./text.ts";

// Which rows of the game share a page. The game stores each strength, look and enchanted version as an
// item of its own, and players look for the potion, not for one of its four strengths.
//
// The asset name decides two questions here that no field answers: which plain item an enchanted one is a
// version of, because the parent is often another material, and what is a template or a test.

/** The words for strengths and qualities, from weak to strong. */
const GRADES = [
  "Lesser",
  "Low Quality",
  "Low",
  "Small",
  "Common",
  "Standard",
  "Quality",
  "Greater",
  "High Quality",
  "High",
  "Large",
  "Superior",
  "Expensive",
  "Supreme",
  "Exquisite",
] as const;

/** `Potion of Lesser Luck`, where the game puts a grade between the form and the effect. */
const GRADE_INSIDE = /^(.+ of )(Lesser|Standard|Greater|Supreme) (.+)$/;
const GRADE_FIRST =
  /^(Low Quality|High Quality|Common|Quality|Superior|Exquisite|Expensive|Small|Large) (.+)$/;
const GRADE_LAST = /^(.+) (Low|High)$/;

export interface GroupedVersion {
  /** The rows that a player can't tell apart, such as two looks of one hat. The first one speaks for all. */
  readonly rows: readonly Item[];
  readonly name: string;
  readonly grade: string | null;
}

export interface GroupedPage {
  readonly name: string;
  /** What all its versions are called without their grades. Null when the name is that of the first one. */
  readonly stem: string | null;
  readonly versions: readonly GroupedVersion[];
}

/** What the game does with items. */
export interface ItemRoles {
  /** A player can get it. */
  readonly given: ReadonlySet<string>;
  /** Asked for by a lock, a recipe or a quest. */
  readonly asked: ReadonlySet<string>;
  /** Named by a loot list, a shop or a character, whether or not a player ever comes across them. */
  readonly listed: ReadonlySet<string>;
  /** Named by a disabled quest or a conversation that nobody has. */
  readonly cut: ReadonlySet<string>;
}

type LeftOut =
  | "hidden in the inventory"
  | "without a name of its own"
  | "a template"
  | "a test"
  | "only in quests that the game has switched off"
  | "a quest item that no quest uses"
  | "a key that opens nothing"
  | "a note with nothing on it"
  | "a letter to the players of the Demo";

/** Why a row gets no page, or null when it gets one. */
export function leftOut(rows: RowIndex, item: Item, roles: ItemRoles): LeftOut | null {
  const name = shownText(shownItemName(rows, item));
  const words = new Set(item.assetName.toLowerCase().split(/[^a-z]+/));
  const isGiven = roles.given.has(item.id);
  const isUsed = isGiven || roles.asked.has(item.id);
  if (item.hidden) return "hidden in the inventory";
  if (name === null || /\bbase\b|placeholder|^consumable$|^mask$/i.test(name)) {
    // Someone wears a few of them, and the game shows this very name.
    return isGiven && name !== null && !words.has("placeholder") && !isTemplateName(words)
      ? "without a name of its own"
      : "a template";
  }
  if (isGiven) return null;
  if (isTemplateName(words)) return "a template";
  if (["test", "debug", "developer", "deleted"].some((word) => words.has(word))) return "a test";
  if (isUsed) return null;
  if (roles.cut.has(item.id) && !roles.listed.has(item.id))
    return "only in quests that the game has switched off";
  const isForQuests =
    item.questItem || rows.itemCategory.get(item.category?.id ?? "")?.name === "Quest";
  if (isForQuests) return "a quest item that no quest uses";
  if (words.has("key")) return "a key that opens nothing";
  if (item.book !== null && !item.book.text && item.book.imageSha256 === null) {
    return "a note with nothing on it";
  }
  if (/\bplaying this demo\b/i.test(item.book?.text ?? ""))
    return "a letter to the players of the Demo";
  return null;
}

function isTemplateName(words: ReadonlySet<string>): boolean {
  return words.has("base");
}

/** The pages of the rows that get one, in the order of their names. */
export function groupItems(
  { rows }: LoadedSnapshot,
  items: readonly Item[],
  factsKey: (item: Item) => string,
  /** What makes a thing of its own despite an equal name, such as the text of a note. */
  identity: (item: Item) => string,
): GroupedPage[] {
  const nameOf = (item: Item) => shownText(shownItemName(rows, item)) ?? "";
  const ownNameOf = (item: Item) =>
    item.teachesRecipe === null ? (shownText(item.name) ?? "") : nameOf(item);
  const groups = new Groups(items);
  const byKind = Map.groupBy(items, kindKey);
  // A pile and a stack are coins that lie together, and a player who takes them has only coins.
  groups.join(items.filter(isMoney));

  for (const kin of byKind.values()) {
    for (const same of Map.groupBy(
      kin,
      (item) => `${ownNameOf(item)}\n${identity(item)}`,
    ).values()) {
      groups.join(same);
    }
    for (const item of kin) {
      const base = plainItemOf(item, kin, ownNameOf);
      if (base !== null) groups.join([base, item]);
    }
  }
  // A grade alone proves nothing: there is no Common Hat beside the Expensive Hat.
  const graded = items.flatMap((item): (Graded & { item: Item })[] => {
    // Each quality of a recipe teaches something else.
    if (item.teachesRecipe !== null) return [];
    const name = ownNameOf(item);
    const grade = gradeOf(name);
    if (grade !== null) return [{ item, ...grade }];
    // The weakest slate or potion can lack the word.
    return item.spell !== null || item.potion !== null ? [{ item, grade: null, stem: name }] : [];
  });
  const byStem = Map.groupBy(
    graded,
    ({ item, stem }) => `${kindKey(item)}\n${stem}\n${item.spell?.primary?.ref.id}`,
  );
  const stems = new Map<string, string>();
  for (const kin of byStem.values()) {
    const [first] = kin;
    if (first === undefined || new Set(kin.map(({ grade }) => grade)).size < 2) continue;
    groups.join(kin.map(({ item }) => item));
    stems.set(groups.rootOf(first.item), first.stem);
  }

  return groups
    .all()
    .map((members) => {
      const [first] = members;
      if (first === undefined) throw new Error("A page has no item.");
      const stem = stems.get(groups.rootOf(first)) ?? null;
      const versions =
        [...Map.groupBy(members, (item) => (isMoney(item) ? "" : factsKey(item))).values()] // prettier-ignore
          .map((same): GroupedVersion => {
            const [item] = same;
            if (item === undefined) throw new Error("A version has no item.");
            // The plain coin has the shortest name. The others add their form to it.
            if (isMoney(item)) {
              const rows = same.toSorted((a, b) => nameOf(a).length - nameOf(b).length);
              return { rows, name: nameOf(rows[0]!), grade: null };
            }
            return {
              rows: same,
              name: nameOf(item),
              grade: stem === null ? null : (gradeOf(ownNameOf(item))?.grade ?? null),
            };
          })
          .sort(compareVersions);
      const plain = versions[0]?.rows[0] ?? first;
      return { name: stem ?? nameOf(plain), stem, versions };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

interface Graded {
  readonly grade: string | null;
  readonly stem: string;
}

function gradeOf(name: string): Graded | null {
  const inside = GRADE_INSIDE.exec(name);
  if (inside !== null) return { grade: inside[2] ?? "", stem: `${inside[1]}${inside[3]}` };
  const first = GRADE_FIRST.exec(name);
  if (first !== null) return { grade: first[1] ?? "", stem: first[2] ?? "" };
  const last = GRADE_LAST.exec(name);
  return last === null ? null : { grade: last[2] ?? "", stem: last[1] ?? "" };
}

function compareVersions(a: GroupedVersion, b: GroupedVersion): number {
  const [itemA, itemB] = [a.rows[0], b.rows[0]];
  if (itemA === undefined || itemB === undefined) return 0;
  const rank = ({ grade }: GroupedVersion) =>
    grade === null ? -1 : GRADES.indexOf(grade as (typeof GRADES)[number]);
  return (
    rank(a) - rank(b) ||
    enchantmentCount(itemA) - enchantmentCount(itemB) ||
    (itemA.equipment?.minimumSkill ?? 0) - (itemB.equipment?.minimumSkill ?? 0) ||
    (itemA.armor?.addedMana ?? 0) - (itemB.armor?.addedMana ?? 0) ||
    itemA.value - itemB.value ||
    (itemA.weapon?.damage ?? 0) - (itemB.weapon?.damage ?? 0) ||
    (itemA.armor?.physicalRating ?? 0) - (itemB.armor?.physicalRating ?? 0) ||
    a.name.localeCompare(b.name, "en") ||
    itemA.id.localeCompare(itemB.id)
  );
}

/** What a player sees at a glance. A shirt and a pair of boots never share a page. */
function kindKey(item: Item): string {
  const { equipment, weapon, spell, potion } = item;
  return JSON.stringify([
    item.gameClass,
    equipment?.slots,
    equipment?.skill?.id,
    weapon?.kind,
    spell?.slateType,
    potion?.drinkable,
  ]);
}

function enchantmentCount(item: Item): number {
  return item.equipment?.enchantments.filter(({ hidden }) => !hidden).length ?? 0;
}

/** The item without the enchantment. One made only once has a name and a page of its own. */
function plainItemOf(
  item: Item,
  kin: readonly Item[],
  nameOf: (item: Item) => string,
): Item | null {
  const count = enchantmentCount(item);
  const words = item.assetName.split("_");
  if (count === 0 || words.includes("unique") || words.includes("special")) return null;
  const candidates = kin
    .filter((other) => other !== item && enchantmentCount(other) < count)
    .flatMap((other) => {
      const stem = other.assetName.replace(/_(?:\d+|base)$/, "");
      if (item.assetName.startsWith(`${stem}_`)) return [{ other, fit: 1000 + stem.length }];
      const name = nameOf(other);
      return name !== "" && nameOf(item).includes(name) ? [{ other, fit: name.length }] : [];
    })
    .sort((a, b) => b.fit - a.fit);
  return candidates[0]?.other ?? null;
}

/** Sets of rows that grow together. */
class Groups {
  readonly #parents = new Map<Item, Item>();

  constructor(private readonly items: readonly Item[]) {}

  join(items: readonly Item[]): void {
    const [first, ...others] = items;
    if (first === undefined) return;
    for (const other of others) {
      const [a, b] = [this.#root(first), this.#root(other)];
      if (a !== b) this.#parents.set(b, a);
    }
  }

  rootOf(item: Item): string {
    return this.#root(item).id;
  }

  all(): Item[][] {
    return [...Map.groupBy(this.items, (item) => this.#root(item)).values()];
  }

  #root(item: Item): Item {
    let root = item;
    for (let next = this.#parents.get(root); next !== undefined; next = this.#parents.get(root)) {
      root = next;
    }
    return root;
  }
}

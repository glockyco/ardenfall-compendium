/** A list of items that a player compares with each other. */
export interface Kind {
  /** The address of the list. */
  id: string;
  title: string;
  /** What it is called in a tile, always in one line. */
  short: string;
  types: readonly string[];
}

const magic = (form: string) =>
  ["Alteration", "Conjuring", "Elemental", "Psychic"].map((school) => `${school} Magic ${form}`);
const kind = (id: string, title: string, short: string, ...types: string[]): Kind => ({ id, title, short, types }); // prettier-ignore

export const kinds: readonly Kind[] = [
  kind(
    "weapons",
    "Weapons",
    "Weapons",
    "Light Weapon",
    "Heavy Weapon",
    "Shortbow",
    "Longbow",
    "Arrow",
    "Throwing Blade",
    "Throwing Star",
    "Throwing weapon",
  ),
  kind("armor", "Armor", "Armor", "Light Armor", "Heavy Armor", "Mage Armor"),
  kind("clothes", "Clothing and bags", "Clothing", "Clothing", "Mask", "Backpack", "Pouch"),
  kind("jewelry", "Jewelry", "Jewelry", "Amulet", "Ring", "Earring"),
  kind("potions", "Potions", "Potions", "Potion", "Throwing potion", "Perfume"),
  kind("food", "Food and drink", "Food", "Food", "Drink", "Tea", "Alcohol"),
  kind(
    "magic",
    "Magic items",
    "Magic items",
    "Slate",
    ...["Slate", "Scroll", "Stave"].flatMap(magic),
  ),
  kind("ingredients", "Ingredients", "Ingredients", "Ingredient"),
  kind("recipes", "Recipes", "Recipes", "Recipe"),
  kind("books", "Books and notes", "Books", "Book", "Note"),
  kind("keys", "Keys and quest items", "Keys", "Key", "Quest item"),
  kind("other", "Other items", "Other", "Money", "Plush", "Miscellaneous"),
];

/** The lists that hold something, for the types that the documents have. */
export const kindsWith = (types: readonly string[]) =>
  kinds.filter((kind) => kind.types.some((type) => types.includes(type)));

/** `Slate` of an Alteration Magic Slate. */
export const formOf = (type: string) => type.split(" ").at(-1)!;

export const listUrl = ({ id }: Pick<Kind, "id">) => `/items/kinds/${id}`;

/** The same list with only one of its types, such as heavy armor. */
/** The list of the weapons that take one hand or both, as `facts.ts` of the pipeline names them. */
export const HANDS = { "One hand": "One-handed", "Both hands": "Two-handed" } as const;
export const slotUrl = (slot: string) => `/items/kinds/weapons?slot=${encodeURIComponent(slot)}`;

export const typeUrl = (type: string) =>
  `${listUrl(kindOf(type))}?type=${encodeURIComponent(type)}`;

export function kindOf(type: string): Kind {
  const kind = kinds.find(({ types }) => types.includes(type));
  if (!kind) throw new Error(`no list in kinds.ts takes the type "${type}"`);
  return kind;
}

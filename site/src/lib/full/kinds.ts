/** A list of items that a player compares with each other. */
export interface Kind {
  /** The address of the list. */
  id: string;
  title: string;
  types: readonly string[];
  /** What a reader has to know to read the list. */
  note?: string;
}

const magic = (form: string) =>
  ["Alteration", "Conjuring", "Elemental", "Psychic"].map((school) => `${school} Magic ${form}`);
const kind = (id: string, title: string, ...types: string[]): Kind => ({ id, title, types });

export const kinds: readonly Kind[] = [
  kind(
    "weapons",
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
  {
    ...kind("armor", "Armor", "Light Armor", "Heavy Armor", "Mage Armor"),
    // The full game has one threshold for weapons and one for magic, and the Demo one alone.
    note: 'The game calls defense "Damage Threshold".',
  },
  kind("clothes", "Clothing and bags", "Clothing", "Mask", "Backpack", "Pouch"),
  kind("jewelry", "Jewelry", "Amulet", "Ring", "Earring"),
  kind("potions", "Potions", "Potion", "Throwing potion", "Perfume"),
  kind("food", "Food and drink", "Food", "Drink", "Tea", "Alcohol"),
  kind(
    "magic",
    "Slates, scrolls and staves",
    "Slate",
    ...["Slate", "Scroll", "Stave"].flatMap(magic),
  ),
  kind("ingredients", "Ingredients", "Ingredient"),
  kind("recipes", "Recipes", "Recipe"),
  kind("books", "Books and notes", "Book", "Note"),
  kind("keys", "Keys and quest items", "Key", "Quest item"),
  kind("other", "Miscellaneous", "Money", "Plush", "Miscellaneous"),
];

/** The lists that hold something, for the types that the documents have. */
export const kindsWith = (types: readonly string[]) =>
  kinds.filter((kind) => kind.types.some((type) => types.includes(type)));

export const listUrl = ({ id }: Pick<Kind, "id">) => `/items/kinds/${id}`;

export function kindOf(type: string): Kind {
  const kind = kinds.find(({ types }) => types.includes(type));
  if (!kind) throw new Error(`no list in kinds.ts takes the type "${type}"`);
  return kind;
}

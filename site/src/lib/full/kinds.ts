import { and } from "./words.ts";

/** A list of items that a player compares with each other. */
export interface Kind {
  /** The address of the list. */
  id: string;
  title: string;
  /** What is in it, for the overview, with the types of the documents behind each word. */
  parts: readonly (readonly [word: string, ...types: string[]])[];
  types: readonly string[];
  /** What a reader has to know to read the list. */
  note?: string;
}

const magic = (form: string) =>
  ["Alteration", "Conjuring", "Elemental", "Psychic"].map((school) => `${school} Magic ${form}`);
const kind = (id: string, title: string, ...parts: Kind["parts"]): Kind => ({
  id,
  title,
  parts,
  types: parts.flatMap(([, ...types]) => types),
});

export const kinds: readonly Kind[] = [
  kind(
    "weapons",
    "Weapons",
    ["melee weapons", "Light Weapon", "Heavy Weapon"],
    ["bows", "Shortbow", "Longbow"],
    ["arrows", "Arrow"],
    ["throwing weapons", "Throwing Blade", "Throwing Star", "Thrown weapon"],
  ),
  {
    ...kind(
      "armor",
      "Armor",
      ["light armor", "Light Armor"],
      ["heavy armor", "Heavy Armor"],
      ["mage armor", "Mage Armor"],
    ),
    // The full game has one threshold for weapons and one for magic, and the Demo one alone.
    note: 'The game calls defense "Damage Threshold".',
  },
  kind(
    "clothes",
    "Clothing and bags",
    ["clothing", "Clothing"],
    ["masks", "Mask"],
    ["backpacks", "Backpack"],
    ["pouches", "Pouch"],
  ),
  kind("jewelry", "Jewelry", ["amulets", "Amulet"], ["rings", "Ring"], ["earrings", "Earring"]),
  kind(
    "potions",
    "Potions",
    ["potions", "Potion"],
    ["throwing potions", "Throwing potion"],
    ["perfume", "Perfume"],
  ),
  kind(
    "food",
    "Food and drink",
    ["food", "Food"],
    ["drinks", "Drink"],
    ["tea", "Tea"],
    ["alcohol", "Alcohol"],
  ),
  kind("magic", "Slates, scrolls and staves", [
    "everything that casts spells",
    "Slate",
    ...["Slate", "Scroll", "Stave"].flatMap(magic),
  ]),
  kind("ingredients", "Ingredients", ["for potions and cooking", "Ingredient"]),
  kind("recipes", "Recipes", ["alchemy and cooking recipes", "Recipe"]),
  kind("books", "Books and notes", ["books", "Book"], ["notes", "Note"]),
  kind("keys", "Keys and quest items", ["keys", "Key"], ["quest items", "Quest item"]),
  kind(
    "other",
    "Odds and ends",
    ["money", "Money"],
    ["plushes", "Plush"],
    ["hand-held items", "Hand-held item"],
    ["miscellaneous items", "Miscellaneous"],
  ),
];

/** What a list holds, by the types that the documents have. */
export function coversOf({ parts }: Kind, types: readonly string[]): string {
  const text = and(
    parts.filter(([, ...own]) => own.some((type) => types.includes(type))).map(([word]) => word),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The lists that hold something, for the types that the documents have. */
export const kindsWith = (types: readonly string[]) =>
  kinds.filter((kind) => kind.types.some((type) => types.includes(type)));

export const listUrl = ({ id }: Pick<Kind, "id">) => `/items/kinds/${id}`;

export function kindOf(type: string): Kind {
  const kind = kinds.find(({ types }) => types.includes(type));
  if (!kind) throw new Error(`no list in kinds.ts takes the type "${type}"`);
  return kind;
}

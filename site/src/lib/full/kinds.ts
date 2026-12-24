/** A list of items that a player compares with each other. */
export interface Kind {
  /** The address of the list. */
  id: string;
  title: string;
  /** What is in it, for the overview. */
  covers: string;
  /** The types in the documents. */
  types: string[];
}

const magic = (form: string) =>
  ["Alteration", "Conjuring", "Elemental", "Psychic"].map((school) => `${school} Magic ${form}`);

export const kinds: Kind[] = [
  {
    id: "weapons",
    title: "Weapons",
    covers: "Melee weapons, bows, arrows and throwing weapons",
    types: ["Light Weapon", "Heavy Weapon", "Shortbow", "Longbow", "Arrow", "Throwing Blade", "Throwing Star", "Thrown weapon"], // prettier-ignore
  },
  {
    id: "armor",
    title: "Armor",
    covers: "Light, heavy and mage armor",
    types: ["Light Armor", "Heavy Armor", "Mage Armor"],
  },
  {
    id: "clothes",
    title: "Clothes and bags",
    covers: "Clothing, masks, backpacks and pouches",
    types: ["Clothing", "Mask", "Backpack", "Pouch"],
  },
  {
    id: "jewelry",
    title: "Jewelry",
    covers: "Amulets, rings and earrings",
    types: ["Amulet", "Ring", "Earring"],
  },
  {
    id: "potions",
    title: "Potions",
    covers: "Potions, throwing potions and perfume",
    types: ["Potion", "Throwing potion", "Perfume"],
  },
  {
    id: "food",
    title: "Food and drink",
    covers: "Meals, tea and alcohol",
    types: ["Food", "Drink", "Tea", "Alcohol"],
  },
  {
    id: "magic",
    title: "Magic",
    covers: "Slates, scrolls and staves of all four schools",
    types: [...magic("Slate"), "Slate", ...magic("Scroll"), ...magic("Stave")],
  },
  {
    id: "ingredients",
    title: "Ingredients",
    covers: "For potions and cooking",
    types: ["Ingredient"],
  },
  {
    id: "recipes",
    title: "Recipes",
    covers: "What you can make and what goes into it",
    types: ["Recipe"],
  },
  {
    id: "books",
    title: "Books and notes",
    covers: "With their full text and the skills they raise",
    types: ["Book", "Note"],
  },
  {
    id: "keys",
    title: "Keys and quest items",
    covers: "What they open and who wants them",
    types: ["Key", "Quest item"],
  },
  {
    id: "other",
    title: "Everything else",
    covers: "Money, household goods and curios",
    types: ["Miscellaneous", "Money", "Hand-held item", "Plush"],
  },
];

export const listUrl = ({ id }: Pick<Kind, "id">) => `/items/kinds/${id}`;

export function kindOf(type: string): Kind {
  const kind = kinds.find(({ types }) => types.includes(type));
  if (!kind) throw new Error(`no list in kinds.ts takes the type "${type}"`);
  return kind;
}

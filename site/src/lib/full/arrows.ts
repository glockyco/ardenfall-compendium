import type { Facts, ItemDocument } from "../../../../pipeline/src/publish/document.ts";
import type { Piece } from "./links.ts";

/** The arrow of a shot. */
export interface Arrow {
  name: string;
  address: string;
  damage: number;
}
/** What a page says of the damage of a bow. */
export const shotWith = ({ name, address }: Arrow): Piece[] => [
  { text: "with a " },
  { text: name, href: `/items/${address}` },
];
/** The first arrow that a player finds, and one that merchants always have. */
const FIRST = "shell-arrow";

const isBow = ({ scale, addsToBow }: Facts) => scale?.curve === "bow" && !addsToBow;
export const isBowItem = ({ versions }: ItemDocument) => versions.some(({ facts }) => isBow(facts));

/**
 * The items with bows that do what a shot does. The game adds the damage of the arrow to that of the bow before skill
 * and attribute count, and a bow does nothing without one. The site reads items only through this function, so every
 * page has the same number.
 */
export function withArrows(read: readonly ItemDocument[]): {
  items: ItemDocument[];
  arrow: Arrow | null;
} {
  if (!read.some(isBowItem)) return { items: [...read], arrow: null };
  const first = read.find(({ address }) => address === FIRST);
  const damage = first?.versions[0]?.facts.damage;
  if (!first || damage == null) throw new Error(`there are bows, but no ${FIRST} to shoot`);
  const items = read.map((item) =>
    isBowItem(item)
      ? {
          ...item,
          versions: item.versions.map((version) =>
            isBow(version.facts) && version.facts.damage !== null
              ? { ...version, facts: { ...version.facts, damage: version.facts.damage + damage } }
              : version,
          ),
        }
      : item,
  );
  return { items, arrow: { name: first.name, address: first.address, damage } };
}

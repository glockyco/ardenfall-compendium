import type {
  CharacterDocument,
  CharacterStat,
  Version,
} from "../../../../../pipeline/src/publish/document.ts";
import { lookOf } from "../cast.server.ts";
import { items, people } from "../documents.server.ts";
import type { Look } from "../photos.ts";
import { confirmed, easiest } from "../sources.ts";

/** Something that asks for a skill. */
export interface Asking {
  address: string;
  name: string;
  look: Look | undefined;
  type: string;
  minimum: number;
  /** Whether it does nothing below that level. Otherwise it is weaker there. */
  isRequired: boolean;
  way: string;
}
export interface StatPage {
  stat: CharacterStat;
  /** What a player can get that asks for more than a new character has, from the lowest level up. */
  asking: Asking[];
  /** How many items follow it in some way, with those that everyone can use at once. */
  following: number;
  trainers: { address: string; name: string; price: number | null }[];
}

const follows = ({ facts }: Version, { name, isAttribute }: CharacterStat) =>
  isAttribute ? facts.attribute === name : facts.skill?.name === name;

export function statPageOf(stat: CharacterStat): StatPage {
  const known = [...items.values()].flatMap((item) => {
    if (item.unconfirmed) return [];
    const versions = item.versions.filter(
      (version) => follows(version, stat) && confirmed(version.sources).length > 0,
    );
    return versions.length > 0 ? [{ item, versions }] : [];
  });
  const asking = known.flatMap(({ item, versions }) => {
    // The version that asks for the least is the first one that a player can use.
    const [version] = versions.toSorted((a, b) => (a.facts.skill?.minimum ?? 0) - (b.facts.skill?.minimum ?? 0)); // prettier-ignore
    const skill = version!.facts.skill;
    if (skill === null || skill.name !== stat.name || skill.minimum <= stat.start) return [];
    return {
      address: item.address,
      name: item.name,
      look: lookOf(item.address),
      type: item.type,
      minimum: skill.minimum,
      isRequired: skill.isRequired,
      way: easiest(confirmed(version!.sources)),
    };
  });
  return {
    stat,
    asking: asking.toSorted((a, b) => a.minimum - b.minimum || a.name.localeCompare(b.name)),
    following: known.length,
    trainers: [...people.values()].flatMap(({ address, name, teaches }) =>
      teaches
        .filter(({ skill }) => skill === stat.name)
        .map(({ price }) => ({ address, name, price })),
    ),
  };
}

export const statPages = ({ stats }: CharacterDocument): Map<string, StatPage> =>
  new Map(stats.map((stat) => [stat.address, statPageOf(stat)]));

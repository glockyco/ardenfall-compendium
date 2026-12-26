import type {
  CharacterStat,
  ItemDocument,
  Version,
} from "../../../../../pipeline/src/publish/document.ts";
import type {
  CurveName,
  Growth,
  LockLevel,
  Scale,
} from "../../../../../pipeline/src/rules/scaling.ts";
import { character } from "#lib/build.ts";
import { lookOf } from "../cast.server.ts";
import { items, people, placeDocuments } from "../documents.server.ts";
import type { Look } from "../photos.ts";
import { confirmed, easiest, easiestVersion, idOf } from "../sources.ts";
import { and } from "../words.ts";
import { movementOf } from "./changes.ts";

/** An item that follows an attribute or a skill, in the version that is the easiest to get. */
export interface Follower {
  address: string;
  name: string;
  look: Look | undefined;
  /** What a heading calls it and its like, such as `light weapons`. */
  kind: string;
  /** The skill from which on it does all it can. */
  minimum: number;
  /** Whether it does nothing below that level. Otherwise it is weaker there. */
  isRequired: boolean;
  /** The damage or the armor in the game's tooltip. Null for what has no single number, such as a slate. */
  number: number | null;
  isWeapon: boolean;
  /** The number that grows in the text of a slate or a potion. */
  growing: Growing | null;
  scale: Scale;
  way: string;
}
export interface Growing {
  growth: Growth;
  /** Such as `%` or ` s`. */
  unit: string;
  kind: "damage" | "duration" | "strength";
  /** For a potion that gives something back, such as health. */
  isRestored: boolean;
}
/** Something that raises it. */
export interface Raising {
  href: string;
  name: string;
  look: Look | undefined;
  points: Growth;
  /** Null when it is the same for everyone. */
  scale: Scale | null;
  /** Such as `For 60 seconds`. Empty for what one wears. */
  time: string;
  way: string;
}
export interface StatView {
  /** How hard the locks are that a player can meet, for the attribute and the skill that open them. */
  locks: LockLevel[];
  stat: CharacterStat;
  opening: string;
  followers: Follower[];
  raises: Raising[];
  trainers: { address: string; name: string; look: Look | undefined; price: number | null }[];
}

const scalesOf = ({ facts: { scale, magicScale, effects } }: Version): Scale[] => [
  ...[scale, magicScale].flatMap((one) => one ?? []),
  ...effects.flatMap(({ grows }) => grows?.scale ?? []),
];
/** Whether the number really changes with it. The skill of a scroll, for one, only names its school. */
const isBy = ({ curve, attribute, skill }: Scale, { id, isAttribute }: CharacterStat) =>
  isAttribute ? attribute === id && Boolean(character.curves[curve]?.attribute) : skill === id;

const nameOf = (id: string | null) => character.stats.find((stat) => stat.id === id)?.name ?? "";
function kindOf({ type }: ItemDocument, { curve, skill }: Scale): string {
  if (curve === "melee") return `${nameOf(skill).toLowerCase()}s`;
  if (curve === "armor" || curve === "magicArmor") return nameOf(skill).toLowerCase();
  if (curve === "bow") return "bows";
  if (curve === "thrown") return "throwing weapons";
  if (curve === "potion") return "potions";
  return { Slate: "slates", Scroll: "scrolls" }[type.split(" ").at(-1)!] ?? "staves";
}

/** The first number that grows. That of "a Level 1 Javak" says less than how long it stays. */
function growingOf({ facts: { effects } }: Version): Growing | null {
  for (const { text, grows } of effects) {
    const numbers = [...text.matchAll(/\d+(?:\.\d+)?/g)];
    const at = numbers.findIndex(
      ({ index }, place) => grows?.numbers[place] && !text.slice(0, index).endsWith("Level "),
    );
    if (at < 0) continue;
    const after = text.slice(numbers[at]!.index + numbers[at]![0].length);
    const isTime = /^ seconds?\b/.test(after);
    return {
      growth: grows!.numbers[at]!,
      unit: isTime ? " s" : after.startsWith("%") ? "%" : "",
      kind: isTime ? "duration" : /^ (?:\w+ )?damage\b/i.test(after) ? "damage" : "strength",
      isRestored: text.startsWith("Restores"),
    };
  }
  return null;
}

function followerOf(item: ItemDocument, stat: CharacterStat): Follower | null {
  const version = item.unconfirmed ? undefined : easiestVersion(item);
  if (!version || version.facts.addsToBow) return null;
  // An enchantment on something else is one of many things that it does.
  const scale = scalesOf(version).find((one) => one.curve !== "enchantment" && isBy(one, stat));
  if (!scale) return null;
  const { damage, physicalArmor, skill } = version.facts;
  return {
    address: item.address,
    name: item.name,
    look: lookOf(item.address),
    kind: kindOf(item, scale),
    minimum: scale.minimum,
    isRequired: skill?.isRequired ?? false,
    number: scale === version.facts.scale ? (damage ?? physicalArmor) : null,
    isWeapon: damage !== null,
    growing: growingOf(version),
    scale,
    way: easiest(confirmed(version.sources)),
  };
}

const MOVES = { Running: "run faster", Jumping: "jump higher", Dodging: "dodge farther" };

/** The first sentence, such as "Light Weapon increases your damage with light weapons. So does Agility." */
function openingOf(stat: CharacterStat, followers: readonly Follower[]): string {
  // The kind with the most items first.
  const count = Map.groupBy(followers, ({ kind }) => kind);
  const sorted = followers.toSorted(
    (a, b) => count.get(b.kind)!.length - count.get(a.kind)!.length,
  );
  const kindsOf = (...curves: CurveName[]) => [
    ...new Set(sorted.flatMap(({ scale, kind }) => (curves.includes(scale.curve) ? kind : []))),
  ];
  const weapons = kindsOf("melee", "bow", "thrown");
  const armor = kindsOf("armor");
  const derived = character.derived.filter(({ attributes }) => attributes.includes(stat.id));
  const hasMagic = kindsOf("slate", "spell").length > 0;
  const increases = [
    ...(derived.length > 0 ? [`your ${and(derived.map(({ name }) => name))}`] : []),
    ...(weapons.length > 0 ? [`your damage with ${and(weapons)}`] : []),
  ];
  const says = [
    ...(increases.length > 0 ? [`increases ${and(increases)}`] : []),
    ...(armor.length > 0 ? [`makes ${and(armor)} protect you better`] : []),
    ...(kindsOf("potion").length > 0 ? ["makes potions stronger"] : []),
    ...(hasMagic
      ? [`makes ${stat.isAttribute ? "" : `${stat.name.toLowerCase().replace(/ magic$/, "")} `}spells stronger`] // prettier-ignore
      : []),
  ];
  const has = (...rules: readonly { skill: string; attribute: string | null }[]) =>
    rules.some(({ skill, attribute }) => stat.id === skill || stat.id === attribute);
  const moves = movementOf(stat, character).map(({ name }) => MOVES[name]);
  if (moves.length > 0) says.push(`lets you ${and(moves)}`);
  if (has(character.trade)) says.push("gets you better prices");
  if (stat.id === character.locks.skill) says.push("makes lockpicking and pickpocketing easier");
  else if (has(character.locks)) says.push("makes lockpicking easier");
  if (stat.id === "stealth") says.push("makes you harder to see and hear");
  if (says.length === 0) return "";
  return [
    `${stat.name} ${says.reduce((text, each) => `${text}${text.includes(" and ") ? "," : ""} and ${each}`)}.`,
    ...(stat.isAttribute ? [] : alsoOf(followers)),
  ].join(" ");
}
/** The attributes behind the numbers of a skill. Armor and potions have none. */
function alsoOf(followers: readonly Follower[]): string[] {
  const pairs = followers.flatMap(({ scale, kind }) =>
    character.curves[scale.curve]?.attribute ? [{ kind, by: nameOf(scale.attribute) }] : [],
  );
  const groups = [...Map.groupBy(pairs, ({ by }) => by)];
  if (groups.length === 0) return [];
  if (groups.length === 1) return [`So does ${groups[0]![0]}.`];
  // One attribute can stand behind the bows and another one behind the throwing weapons.
  return groups.map(([by, own]) => `${by} helps with ${and([...new Set(own.map(({ kind }) => kind))])}.`); // prettier-ignore
}

function raisesOf(stat: CharacterStat): Raising[] {
  return [...items.values()].flatMap((item) =>
    item.unconfirmed
      ? []
      : item.versions.flatMap((version) => {
          const ways = confirmed(version.sources);
          const found = version.facts.bonuses.find((bonus) => bonus.stat === stat.id);
          if (!found || ways.length === 0) return [];
          const isOnly = item.versions.length === 1;
          return {
            href: `/items/${item.address}${isOnly ? "" : `#${idOf(version)}`}`,
            name: version.name,
            look: lookOf(item.address),
            points: found.points,
            scale: found.scale,
            time: found.seconds === null || found.seconds < 0 ? "" : `For ${found.seconds} seconds`,
            way: easiest(ways),
          };
        }),
  );
}

const lockTexts = new Set(
  [...placeDocuments.values()].flatMap((place) =>
    [...JSON.stringify(place).matchAll(/lockpick: ([A-Z][a-z]+(?: [A-Z][a-z]+)?)/gi)].map(
      ([, name]) => name!,
    ),
  ),
);
const lockLevels = character.locks.levels.filter(({ name }) => lockTexts.has(name));

export function statViewOf(stat: CharacterStat): StatView {
  const followers = [...items.values()]
    .flatMap((item) => followerOf(item, stat) ?? [])
    .toSorted((a, b) => a.minimum - b.minimum || a.name.localeCompare(b.name, "en"));
  return {
    stat,
    locks: [character.locks.skill, character.locks.attribute].includes(stat.id) ? lockLevels : [],
    opening: openingOf(stat, followers),
    followers,
    raises: raisesOf(stat),
    trainers: [...people.values()].flatMap(({ address, name, teaches }) =>
      teaches
        .filter(({ skill }) => skill === stat.name)
        .map(({ price }) => ({ address, name, look: lookOf(address), price })),
    ),
  };
}

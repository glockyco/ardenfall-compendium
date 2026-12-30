import { itemUrl, rowUrl, versionUrl } from "../itemlinks.server.ts";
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
import { growthBy } from "../../../../../pipeline/src/rules/scaling.ts";
import { character, isDemo } from "#lib/build.ts";
import { demoBonuses, quietSpells } from "#lib/guide/bonuses.ts";
import { noBrewing } from "#lib/guide/items.ts";
import { lookOf } from "../cast.server.ts";
import { basics, itemAt, items, people, questUrlAt, spells } from "../documents.server.ts";
import { questLook } from "../questlinks.server.ts";
import { rulesNumbers } from "../rules.server.ts";
import { rowOf } from "../spells.server.ts";
import type { Look } from "../photos.ts";
import { iconUrl } from "../pictures.ts";
import { confirmed, isCrime, rankOf, type Source } from "../sources.ts";
import type { Piece } from "../links.ts";
import { bowNote, wayBy, wayToItem } from "../named.server.ts";
import { pocketOf } from "../thefts.server.ts";
import { and, lower } from "../words.ts";
import { movementOf } from "./changes.ts";
import { isSure } from "./next.ts";
import { startingWith } from "./starts.ts";
import { type CheckRow, checksOf, lockLevels, type LockRow, locks } from "./openings.server.ts";
import { damageOf } from "../shots.ts";

/** A version of an item that follows an attribute or a skill. Everything in it is about this version. */
export interface Follower {
  address: string;
  href: string;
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
  way: Piece[];
  /** With what chance a player gets it without theft or killing. 1 for sure. */
  share: number;
}
interface Growing {
  growth: Growth;
  /** Such as `%` or ` s`. */
  unit: string;
  kind: "damage" | "duration" | "knockback" | "strength";
  /** For a potion that gives something back, such as health. */
  isRestored: boolean;
}
/** Something that raises it. */
interface Raising {
  href: string;
  name: string;
  look: Look | undefined;
  points: Growth;
  /** Null when it is the same for everyone. */
  scale: Scale | null;
  /** Such as `For 60 seconds`. Empty for what one wears. */
  time: string;
  way: Piece[];
}
/** A skill that starts with points from an attribute. */
interface Begun {
  id: string;
  href: string;
  name: string;
  look: Look;
}
/** Something that a player buys or steals, which stands for the others in a table. */
interface Example {
  name: string;
  value: number;
  /** Its page. Undefined for something without one. */
  href: string | undefined;
  /** Whose it is. */
  from: string;
  /** The page of whoever has it. */
  owner: string;
}
interface Quiet {
  href: string;
  name: string;
  look: Look | undefined;
  lines: Piece[][];
}
export interface StatView {
  /** What a merchant always sells, for the prices. */
  ware: Example | null;
  /** What someone carries that is worth stealing, for the chance to pickpocket it. */
  pocket: (Example & { level: number; weight: number }) | null;
  /** The replies, gaps and things that it opens. */
  checks: CheckRow[];
  /** How hard the locks are that a player can meet, for the attribute and the skill that open them. */
  locks: LockLevel[];
  /** Everything behind such a lock. */
  locked: readonly LockRow[];
  begun: Begun[];
  stat: CharacterStat;
  opening: string;
  /** What else helps to stay unnoticed. Only the page of Stealth has any. */
  quiet: Quiet[];
  /** What the damage of its bows includes. */
  bows: Piece[] | null;
  followers: Follower[];
  raises: Raising[];
  trainers: {
    address: string;
    name: string;
    look: Look | undefined;
    price: number | null;
    upTo: number;
  }[];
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
    const [, own] = /^ (?:\w+ )?(damage|knockback)\b/i.exec(after) ?? [];
    return {
      growth: grows!.numbers[at]!,
      unit: isTime ? " s" : after.startsWith("%") ? "%" : "",
      kind: isTime ? "duration" : ((own?.toLowerCase() as "damage" | "knockback") ?? "strength"),
      isRestored: text.startsWith("Restores"),
    };
  }
  return null;
}

/** With what chance a player gets it at best without theft or killing. */
const shareIn = (sources: readonly Source[]) =>
  Math.max(
    0,
    ...sources
      .filter((source) => !isCrime(source))
      .map((source) => (source.chance.kind === "certain" ? 1 : source.chance.any)),
  );
/** What a player gets for sure first, and of that the strongest. */
const byUse = (a: Follower, b: Follower) =>
  Number(isSure(b)) - Number(isSure(a)) ||
  (b.number ?? 0) - (a.number ?? 0) ||
  b.share - a.share ||
  a.name.localeCompare(b.name, "en");

/** An item once for each level that its versions ask for, in the best one that a player can get at that level. */
function followersOf(item: ItemDocument, stat: CharacterStat): Follower[] {
  const own = item.versions
    .filter(({ sources }) => confirmed(sources).length > 0)
    .toSorted((a, b) => rankOf(confirmed(a.sources)) - rankOf(confirmed(b.sources)))
    .flatMap((version) => followerOf(item, version, stat) ?? []);
  return [...Map.groupBy(own, ({ minimum }) => minimum).values()].map((same) =>
    same.reduce((best, each) => ((each.number ?? 0) > (best.number ?? 0) ? each : best)),
  );
}
function followerOf(item: ItemDocument, version: Version, stat: CharacterStat): Follower | null {
  if (version.facts.addsToBow) return null;
  // An enchantment on something else is one of many things that it does.
  const scale = scalesOf(version).find((one) => one.curve !== "enchantment" && isBy(one, stat));
  if (!scale) return null;
  const { physicalArmor, skill } = version.facts;
  const damage = damageOf(version.facts);
  return {
    address: item.address,
    href: rowUrl(item, version),
    name: version.name,
    look: lookOf(item.address),
    kind: kindOf(item, scale),
    minimum: scale.minimum,
    isRequired: skill?.isRequired ?? false,
    number: scale === version.facts.scale ? (damage ?? physicalArmor) : null,
    isWeapon: damage !== null,
    growing: growingOf(version),
    scale,
    way: wayBy(confirmed(version.sources)),
    share: shareIn(confirmed(version.sources)),
  };
}

const MOVES = { Running: "run faster", Jumping: "jump higher", Dodging: "dodge farther" };

const has = ({ id }: CharacterStat, rule: { skill: string; attribute: string | null }) =>
  id === rule.skill || id === rule.attribute;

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
  // The skill of a bow only adds a fraction of a point to its damage.
  const isFlat = !stat.isAttribute && character.curves.bow?.together === "bow";
  const bows = isFlat ? kindsOf("bow") : [];
  const weapons = isFlat ? kindsOf("melee", "thrown") : kindsOf("melee", "bow", "thrown");
  const armor = kindsOf("armor");
  const derived = character.derived.filter(({ attributes }) => attributes.includes(stat.id));
  const hasMagic = kindsOf("slate", "spell").length > 0;
  const increases = [
    ...(derived.length > 0
      ? [`your ${and(derived.map(({ name }) => (name.includes(" ") ? lower(name) : name)))}`]
      : []),
    ...(weapons.length > 0 ? [`your damage with ${and(weapons)}`] : []),
  ];
  const says = [
    ...(increases.length > 0 ? [`increases ${and(increases)}`] : []),
    ...(armor.length > 0 ? [`increases the protection of ${and(armor)}`] : []),
    ...(kindsOf("potion").length > 0 ? ["makes potions stronger"] : []),
    ...(hasMagic
      ? [`makes ${stat.isAttribute ? "" : `${stat.name.toLowerCase().replace(/ magic$/, "")} `}spells stronger`] // prettier-ignore
      : []),
  ];
  const moves = movementOf(stat, character).map(({ name }) => MOVES[name]);
  if (moves.length > 0) says.push(`lets you ${and(moves)}`);
  if (has(stat, character.trade)) says.push("gives you better prices");
  const { helps, ...pockets } = character.pockets;
  const easier = [
    ...(has(stat, character.locks) ? ["lockpicking"] : []),
    ...(has(stat, pockets) && (stat.id === pockets.skill || helps) ? ["pickpocketing"] : []),
  ];
  if (easier.length > 0) says.push(`makes ${and(easier)} easier`);
  if (stat.id === pockets.attribute && !helps) says.push("makes pickpocketing harder");
  if (stat.id === "stealth") says.push("makes your steps quieter");
  if (basics && stat.id === "endurance") says.push("lets you stay under water longer");
  const slows = basics && stat.id === "heavy_armor" ? [`You move ${100 - basics.moving.heavyArmorSpeed}% slower while you wear heavy armor.`] : []; // prettier-ignore
  const unused = isDemo && stat.id === "alchemy" ? [`${noBrewing}.`] : [];
  const lack = bows.length > 0 ? [`For ${and(bows)}, you only need the level listed on the bow. More than that adds almost nothing.`] : []; // prettier-ignore
  if (says.length + lack.length === 0) return "";
  return [...(says.length > 0 ? [`${stat.name} ${and(says)}.`] : []), ...slows, ...unused, ...lack, ...(stat.isAttribute ? [] : alsoOf(followers))].join(" "); // prettier-ignore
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
  return [`${and(groups.map(([by, own], at) => `more ${by} ${at === 0 ? "also helps " : ""}with ${and([...new Set(own.map(({ kind }) => kind))])}`)).replace(/^m/, "M")}.`]; // prettier-ignore
}

function raisesOf(stat: CharacterStat): Raising[] {
  const found = [...items.values()].flatMap((item): (Raising & { share: number })[] =>
    item.unconfirmed
      ? []
      : item.versions.flatMap((version) => {
          const ways = confirmed(version.sources);
          const found = version.facts.bonuses.find((bonus) => bonus.stat === stat.id);
          if (!found || ways.length === 0) return [];
          return {
            href: versionUrl(item, version),
            name: version.name,
            look: lookOf(item.address),
            points: found.points,
            scale: found.scale,
            time: found.seconds === null || found.seconds < 0 ? "" : `For ${found.seconds} seconds`,
            way: wayBy(ways),
            share: shareIn(ways),
          };
        }),
  );
  const most = ({ points }: Raising) => points.by.reduce((sum, each) => sum + each, 0);
  // What one wears lasts, and a potion is over after a minute.
  return found
    .toSorted(
      (a, b) =>
        Number(isSure(b)) - Number(isSure(a)) ||
        Number(a.time !== "") - Number(b.time !== "") ||
        most(b) - most(a) ||
        b.share - a.share,
    )
    .map(({ share: _, ...raising }) => raising);
}

/** What the Demo has besides things, first because it lasts. */
function besidesOf({ id }: CharacterStat): Raising[] {
  const bonus = isDemo ? demoBonuses[id] : undefined;
  if (!bonus) return [];
  const { name, href, points, when } = bonus;
  const spell = spells.get(href.replace("/spells/", ""));
  if (!spell && questUrlAt(href.replace("/quests/", "")) !== href) throw new Error(`nothing stands at ${href}`); // prettier-ignore
  const look = spell?.icon ? iconUrl(spell.icon) : questLook(name);
  return [{ href, name, look, points: growthBy([points]), scale: null, time: "", way: [{ text: `${when}.` }] }]; // prettier-ignore
}

/** What the backpack and the spells do, and the easiest way to it. */
function quietOnes(): Quiet[] {
  const backpack = itemAt("thieves-backpack");
  return [
    {
      href: itemUrl(backpack)!,
      name: backpack.name,
      look: lookOf(backpack.address),
      lines: [
        [{ text: `Your footsteps are ${rulesNumbers().muffled}% quieter.` }],
        wayToItem(backpack)!,
      ],
    },
    ...quietSpells.map((address): Quiet => {
      const spell = spells.get(address);
      if (!spell) throw new Error(`there is no spell "${address}"`);
      const { href, name, look, line, tool, way } = rowOf(spell);
      return { href, name, look, lines: [[{ text: line }], [{ text: tool.name, href: tool.href }, { text: ": " }, ...way]] }; // prettier-ignore
    }),
  ];
}

/** The dearest weapon that a merchant always has, because a player saves up for one. */
function wareFor(): Example | null {
  const all = [...people.values()].flatMap(
    ({ name: from, address: at, sells }) =>
    sells
      .filter(({ chance, conditions }) => chance.kind === "certain" && !conditions.some(({ kind }) => /^(?:later|quest|needs|unconfirmed)$/.test(kind)))
      .map(({ item: { name, address }, type, value }) => ({ name, value, href: itemUrl({ name, address }), from, owner: `/people/${at}`, isWeapon: / Weapon$/.test(type) })), // prettier-ignore
  );
  const [best] = all.toSorted((a, b) => Number(b.isWeapon) - Number(a.isWeapon) || b.value - a.value); // prettier-ignore
  return best ?? null;
}
/** A key that opens something, from the one who watches it best. */
function pocketFor(): StatView["pocket"] {
  const all = [...people.values()].flatMap((person) =>
    person.carries.flatMap((row) => {
      const pocket = row.type === "Key" ? pocketOf(person, row) : undefined;
      const { name, address } = row.item;
      return pocket
        ? { name, href: itemUrl({ name, address }), from: person.name, owner: `/people/${person.address}`, ...pocket } // prettier-ignore
        : [];
    }),
  );
  return all.toSorted((a, b) => b.level - a.level)[0] ?? null;
}
const [ware, pocket] = [wareFor(), pocketFor()];

export function statViewOf(stat: CharacterStat): StatView {
  const followers = [...items.values()]
    .flatMap((item) => followersOf(item, stat))
    .toSorted((a, b) => a.minimum - b.minimum || byUse(a, b));
  const hasLocks = [character.locks.skill, character.locks.attribute].includes(stat.id);
  return {
    stat,
    checks: checksOf(stat),
    locks: hasLocks ? lockLevels : [],
    // The attribute only helps, so what is behind them stands on the page of the skill.
    locked: stat.id === character.locks.skill ? locks : [],
    begun: startingWith(stat.id, character).map(({ id, name, address, icon }) => ({
      id,
      name,
      href: `/character/${address}`,
      look: icon ? iconUrl(icon) : "",
    })),
    ware: has(stat, character.trade) ? ware : null,
    pocket: has(stat, character.pockets) ? pocket : null,
    opening: openingOf(stat, followers),
    bows: followers.some(({ scale, number }) => scale.curve === "bow" && number !== null) ? bowNote : null, // prettier-ignore
    followers,
    raises: [...besidesOf(stat), ...raisesOf(stat)],
    quiet: isDemo && stat.id === "stealth" ? quietOnes() : [],
    trainers: [...people.values()].flatMap(({ address, name, teaches }) =>
      teaches
        .filter(({ skill }) => skill === stat.name)
        .map(({ price, upTo }) => ({ address, name, look: lookOf(address), price, upTo })),
    ),
  };
}

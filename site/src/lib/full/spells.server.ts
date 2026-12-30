import { itemUrl } from "./itemlinks.server.ts";
import type {
  Casting,
  ItemDocument,
  Place,
  SpellDocument,
} from "../../../../pipeline/src/publish/document.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";
import { items, spells } from "./documents.server.ts";
import { marked, merged, shared, shortly } from "./effects.ts";
import { manaOf } from "./facts.ts";
import type { VersionSources } from "./itemsources.ts";
import { sourcesOf } from "./itemways.server.ts";
import { linked, type Piece } from "./links.ts";
import { fixedText, spellText } from "./spelltext.ts";
import { whereFirst } from "./ways.server.ts";
import { clipOf, photosOf } from "./photos.server.ts";
import { iconUrl } from "./pictures.ts";
import type { TipTool } from "./tips.ts";
import { type Casts, columnsOf } from "./versions.ts";
import { lookOf } from "./cast.server.ts";
import type { Look } from "./photos.ts";
import { and } from "./words.ts";
import { confirmed, idOf, leftOut, rankOf } from "./sources.ts";
import { isSameForAll } from "./needs.ts";
import { reachOf } from "./reach.server.ts";
import { placeNamed, wayBy, wayTo } from "./named.server.ts";

/** The things that cast spells, in the order in which a page shows them, with what sets each apart. */
const tools = [
  { id: "slates", word: "Slate", title: "Slates" },
  { id: "scrolls", word: "Scroll", title: "Scrolls" },
  { id: "staves", word: "Stave", title: "Staves" },
  { id: "others", word: "", title: "Other things" },
] as const;
type ToolId = (typeof tools)[number]["id"];
const toolOf = ({ type }: Casting) => tools.find(({ word }) => type.endsWith(word))!;

const titleOf = ({ name, addition }: Pick<SpellDocument, "name" | "addition">) =>
  addition ? `${name} (${addition})` : name;
const schoolId = (skill: string | null) => (skill ?? "other").toLowerCase().replaceAll(/[^a-z]+/g, "-"); // prettier-ignore

/** Those that a player can get. A spell without any shows what is known of the others. */
const shownOf = ({ castings }: SpellDocument) => {
  const sure = castings.filter(({ unconfirmed }) => unconfirmed === null);
  return sure.length > 0 ? sure : castings;
};

/** The version of an item that casts it. */
const versionOf = ({ item }: Casting) =>
  items.get(item.address ?? "")?.versions.find(({ name }) => name === item.name);

/** The skill that a casting asks for. Null when it asks for none, or when less of it changes nothing. */
const skillOf = ({ minimumSkill, effects }: Casting) =>
  isSameForAll(effects) ? null : minimumSkill;

/** For a new character. */
const textsOf = (casting: Casting | undefined) => (casting?.effects ?? []).map(({ text }) => text);
/** What the castings do, in one text for all their strengths. */
function mergedOf(castings: readonly Casting[]): string[] {
  const lines = textsOf(castings[0]);
  return lines.map((_, at) => merged(castings.flatMap((casting) => textsOf(casting)[at] ?? [])));
}
/** What the game calls the two attacks of a stave, with the button for each. */
const attackNames = { Primary: "left mouse button", Secondary: "right mouse button" };
/** The attacks of the spell. Only a stave can cast two, one with each mouse button. */
function attacksOf(castings: readonly Casting[]): { attack: string; castings: Casting[] }[] {
  const isDouble = castings.some(({ item, slot }) => castings.some((other) => other.item.name === item.name && other.slot !== slot)); // prettier-ignore
  if (!isDouble) return [{ attack: "", castings: [...castings] }];
  return (["Primary", "Secondary"] as const).map((slot) => ({
    attack: slot,
    castings: castings.filter((casting) => casting.slot === slot),
  }));
}
/** A spell is no thing, so it has the symbol of what casts it and not the picture. */
const symbolOf = (casting: Casting | undefined) => {
  const icon = items.get(casting?.item.address ?? "")?.icon;
  return icon ? iconUrl(icon) : undefined;
};
const iconOfSpell = ({ icon, castings }: SpellDocument) =>
  icon ? iconUrl(icon) : symbolOf(castings[0]);

const STRENGTHS = ["Lesser", "Standard", "Greater", "Supreme"];
export interface Strength {
  id: string;
  name: string;
  /** `Lesser` or `Greater`, when the page says the rest of the name already. */
  short: string;
  /** The address of what casts it. */
  item: string;
  href: string;
  /** What it does. A stave can have two attacks. `own` is what sets it apart from the other versions. */
  attacks: { attack: string; effects: readonly GrownText[]; own: readonly GrownText[] }[];
  /** The creature that comes, at every strength. */
  summons: Casting["summons"];
  mana: ReturnType<typeof manaOf>;
  /** The button for it on a stave whose other button casts something else. */
  button: string | null;
  cooldown: string | null;
  /** How much of the skill of the spell it asks for. */
  skill: string | null;
  /** Where to get it in a few words, and all ways as the page of an item shows them. */
  way: readonly Piece[];
  sources: VersionSources;
}
interface ToolPart {
  id: ToolId;
  title: string;
  sure: Strength[];
  unsure: Strength[];
}

const uniqueOf = (all: readonly Casting[]) => [...new Map(all.map((each) => [each.item.name, each])).values()]; // prettier-ignore
/** With which versions the creature that comes gets better with the skill. The table shows one version at a time. */
function growthIn(spell: SpellDocument): string | null {
  const summoning = uniqueOf(shownOf(spell).filter(({ summons }) => summons));
  if (summoning.length === 0) return null;
  const levelsOf = ({ summons }: Casting) => new Set(summons!.forms.map(({ level }) => level));
  const fixed = summoning.filter((casting) => levelsOf(casting).size === 1);
  const name = summoning[0]!.summons!.page?.name ?? "creature";
  if (fixed.length === summoning.length) return `The ${name} has the same level at every skill.`;
  const but = fixed.length > 0 ? `, but not with the ${and(fixed.map(({ item }) => item.name))}` : ""; // prettier-ignore
  return `The higher your skill, the higher the level of the ${name}${but}.`;
}
/**
 * Says that a weaker version lasts longer than a stronger one, where its time is all that sets it apart. It would
 * otherwise look like a mistake of the page.
 */
function oddityIn(strengths: readonly (Strength & { casting: Casting })[]): string | null {
  const known = strengths.filter(({ casting }) => casting.unconfirmed === null);
  const odd = [...Map.groupBy(known, ({ casting }) => toolOf(casting).id).values()].flatMap(
    (own) => {
      const sorted = own.toSorted(
        (a, b) => STRENGTHS.indexOf(a.short) - STRENGTHS.indexOf(b.short),
      );
      const all = columnsOf(sorted, () => ({ times: 1, plus: 0 })) ?? [];
      if (all.some((measures) => measures.length !== 1 || measures[0]!.label !== "Duration"))
        return [];
      const times = all.map(([time]) => Number.parseFloat(time!.value));
      return sorted.filter((_, at) => times.slice(at + 1).some((time) => time < times[at]!));
    },
  );
  const [first] = odd;
  return first ? `The ${first.name} lasts longer than the stronger versions.` : null;
}

export function spellAt(address: string) {
  const spell = spells.get(address);
  if (!spell) throw new Error(`there is no spell "${address}"`);
  const { castings, skill } = spell;
  const attacks = attacksOf(castings);
  const isDouble = attacks.length > 1;
  const things = [...Map.groupBy(castings, ({ item }) => item.name).values()];
  const said = attacks.map(({ attack, castings: own }) => {
    const everywhere = textsOf(own[0]).filter((text) =>
      own.every((each) => textsOf(each).includes(text)),
    );
    // Over the strengths that a player can get, as in the list of all spells.
    const shown = shownOf({ ...spell, castings: own });
    const common = shared(shown.map(textsOf));
    return {
      attack,
      opening: (common.length > 0 ? common : mergedOf(shown)).join(" "),
      /** What sets a version apart from the others. */
      own: new Map(own.map((each) => [each, each.effects.filter(({ text }) => !everywhere.includes(text))])), // prettier-ignore
    };
  });
  const idOf = ({ item }: Casting) => item.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  const strengths = things.map((same, at): Strength & { casting: Casting } => {
    const casting = same[0]!;
    const { item, cooldown, summons, slot } = casting;
    const version = versionOf(casting)!;
    return {
      casting,
      id: idOf(casting),
      name: item.name,
      item: item.address!,
      href: itemUrl(item)!,
      short: STRENGTHS.find((word) => item.name.includes(` of ${word} `)) ?? item.name,
      attacks: same.map((each) => ({
        attack: isDouble ? (each.slot ?? "") : "",
        effects: each.effects,
        own:
          things.length === 1
            ? each.effects.filter(({ text }) => /\d/.test(text))
            : said.flatMap(({ own }) => own.get(each) ?? []),
      })),
      summons,
      mana: manaOf(casting),
      button: slot && !isDouble ? attackNames[slot] : null,
      cooldown: cooldown === null ? null : `${cooldown} s`,
      skill: skillOf(casting) === null ? null : `${skillOf(casting)}`,
      way: wayTo(version),
      sources: sourcesOf(version, at, []),
    };
  });
  const parts = tools.flatMap(({ id, title }): ToolPart[] => {
    const rows = strengths.filter(({ casting }) => toolOf(casting).id === id);
    if (rows.length === 0) return [];
    const plain = (isSure: boolean) =>
      rows
        .filter(({ casting }) => (casting.unconfirmed === null) === isSure)
        .toSorted((a, b) => STRENGTHS.indexOf(a.short) - STRENGTHS.indexOf(b.short))
        .map(({ casting: _, ...row }) => row);
    return [{ id, title, sure: plain(true), unsure: plain(false) }];
  });
  const called = shownOf(spell).flatMap(({ summons }) => summons ?? []);
  const page = called[0]?.page;
  const href = page ? `/creatures/${page.address}` : undefined;
  const links =
    page && href
      ? [
          { name: page.name, href },
          { name: `${page.name}s`, href },
        ]
      : [];
  /** The only casting can say its numbers in words, when they are the same for everyone. */
  const told = castings.length === 1 && isSameForAll(castings[0]!.effects) ? fixedText(textsOf(castings[0])) : null; // prettier-ignore
  const textOf = (attack: string) =>
    told ?? textFor(attacks.find((each) => each.attack === attack)!.castings);
  return {
    address,
    name: titleOf(spell),
    skill,
    school: `/spells#${schoolId(skill)}`,
    notes: [growthIn(spell), spell.strength, oddityIn(strengths)].flatMap((note) => note ?? []),
    /** The others of the same magic that a player can get. */
    others: others(spell),
    icon: iconOfSpell(spell),
    /** Someone casts it, and the same as a clip. */
    picture: photosOf("spell", address).scene,
    clip: clipOf(address),
    /** What it does at every strength. A stave can have one text for each attack. */
    openings: said.map(({ attack, opening }) => ({
      button: attack && `${attack} (${attackNames[attack as keyof typeof attackNames]})`,
      pieces: linked(textOf(attack) || opening || "The game doesn't say what it does.", links),
    })),
    /** Whether the opening holds the numbers already. */
    isTold: told !== null,
    reach: reachOf(
      shownOf(spell).map((casting) => ({ name: casting.item.name, texts: textsOf(casting) })),
    ),
    unconfirmed: spell.unconfirmed,
    parts,
    /** The creature that it summons. Its figure opens the page only when no picture of the spell shows it. */
    creature:
      called.length > 0 && page
        ? {
            name: page.name,
            href: href!,
            figure: photosOf("creature", page.address).cutout,
          }
        : null,
  };
}

/** One text for all versions, because they only differ in numbers. */
function textFor([first]: readonly Casting[]): string {
  if (!first) return "";
  const { summons } = first;
  const effects = first.effects.map(marked);
  const name = summons?.page?.name;
  if (!name) return spellText(effects);
  const several = effects
    .map((effect) => /^Summons [\d.]+ (.+?) for /.exec(effect)?.[1])
    .find(Boolean);
  return spellText(effects, several ?? `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`);
}
/** Its first sentence, for a list. */
export const lineOf = (spell: SpellDocument) => {
  const { castings } = attacksOf(shownOf(spell))[0]!;
  const text = textFor(castings) || shortly(mergedOf(castings));
  return text.split(/(?<=\.)\s+/)[0]!;
};
const others = ({ skill, address }: SpellDocument) =>
  [...spells.values()]
    .filter(
      (other) => other.skill === skill && other.address !== address && other.unconfirmed === null,
    ) // prettier-ignore
    .toSorted((a, b) => titleOf(a).localeCompare(titleOf(b), "en"))
    .map((other) => ({
      name: titleOf(other),
      href: `/spells/${other.address}`,
      kind: "finds",
      icon: iconOfSpell(other),
    }));

/** One spell in the list of all, with the thing that a player gets hold of most surely. */
export interface SpellRow {
  href: string;
  name: string;
  look: string;
  line: string;
  tool: { name: string; href: string; look: Look | undefined };
  way: readonly Piece[];
  /** What the row leaves out of all things that cast it and of all ways to them. */
  more: string | null;
  casts: Casts;
  mana: ReturnType<typeof manaOf>;
  skill: number | null;
  school: string | null;
}
export interface School {
  id: string;
  title: string;
  sure: SpellRow[];
  unsure: SpellRow[];
}
const sourcesFor = (casting: Casting) => confirmed(versionOf(casting)?.sources ?? []);
/** A scroll works once, so it comes after a thing that stays and is as sure to be found. */
const easeOf = (casting: Casting) => rankOf(sourcesFor(casting)) + (casting.type.endsWith("Scroll") ? 0.01 : 0); // prettier-ignore

/** What a player gets first of all that casts it. */
const easiestOf = (spell: SpellDocument): Casting =>
  shownOf(spell).toSorted((a, b) => easeOf(a) - easeOf(b))[0]!;

export function rowOf(spell: SpellDocument): SpellRow {
  const casting = easiestOf(spell);
  const { item, summons } = casting;
  // Both attacks of a stave can be the same spell.
  const own = spell.castings.filter((other) => other.item.name === item.name);
  const others = [...Map.groupBy(shownOf(spell), (one) => one.item.name)].flatMap(
    ([name, [one]]) => (name === item.name ? [] : (versionOf(one!) ?? [])),
  );
  return {
    href: `/spells/${spell.address}`,
    name: titleOf(spell),
    look: iconOfSpell(spell) ?? "",
    line: lineOf(spell),
    tool: { name: item.name, href: itemUrl(item)!, look: lookOf(item.address ?? "") },
    way: wayBy(sourcesFor(casting)),
    more: leftOut(versionOf(casting)!, others, { called: "item" }),
    casts: { attacks: own.map(({ effects }) => ({ effects })), summons },
    mana: manaOf(casting),
    skill: skillOf(casting),
    school: spell.skill,
  };
}

/** What the card of a spell shows: everything that casts it, by kind, and not only what is easiest to get. */
export function spellTipOf(spell: SpellDocument) {
  const { skill: school } = spell;
  const own = [...Map.groupBy(shownOf(spell), ({ item }) => item.name).values()];
  return {
    name: titleOf(spell),
    look: iconOfSpell(spell),
    school,
    line: lineOf(spell),
    tools: tools.flatMap(({ id, word }): TipTool[] => {
      const same = own.filter(([first]) => toolOf(first!).id === id);
      const castings = same.map((attacks) => {
        const casting = attacks[0]!;
        const skill = skillOf(casting);
        return {
          name: casting.item.name,
          casts: { attacks: attacks.map(({ effects }) => ({ effects })), summons: casting.summons },
          mana: manaOf(casting).spent,
          skill: skill !== null && skill > 1 ? `${school} ${skill}` : null,
        };
      });
      const [first] = castings;
      if (!first) return [];
      const name = word || (castings.length > 1 ? "Other things" : first.name);
      return [{ name, isUsedUp: id === "scrolls", castings }];
    }),
  };
}

/** The spells of each kind of magic by name, with those that nobody is known to get at the end. */
export function schools(): School[] {
  const all = [...spells.values()].toSorted((a, b) => titleOf(a).localeCompare(titleOf(b), "en"));
  return [...Map.groupBy(all, ({ skill }) => skill)]
    .toSorted(([a], [b]) => (a ?? "~").localeCompare(b ?? "~", "en"))
    .map(([skill, own]) => ({
      id: schoolId(skill),
      title: skill ?? "Other spells",
      sure: own.filter(({ unconfirmed }) => unconfirmed === null).map(rowOf),
      unsure: own.filter(({ unconfirmed }) => unconfirmed !== null).map(rowOf),
    }));
}

/** Where something lies, by the name that a new player has for the place, with a link to it. */
function firstCave(place: Place): Piece[] {
  const text = whereFirst(place);
  const [{ href } = { href: "" }] = placeNamed(place);
  return linked(text, [...placeNamed(place), { name: text.replace(/^in /, ""), href }]);
}
/**
 * What a new character can cast again and again: slates and staves that always lie somewhere, free and without a way
 * that takes something first. Each stands once with all its spells.
 */
export function firstSpells(): SpellRow[] {
  return [...spells.values()]
    .filter(({ unconfirmed }) => unconfirmed === null)
    .flatMap((spell) => {
      const casting = easiestOf(spell);
      const sources = confirmed(sourcesFor(casting));
      const [source] = sources;
      if (!/(?:Slate|Stave)$/.test(casting.type) || !source) return [];
      if (rankOf([source]) !== 0 || source.conditions.length > 0) return [];
      const row = rowOf(spell);
      const { kind, from, place } = source;
      if (!place || !(kind === "lying" || (kind === "container" && from))) return row;
      const [first, ...others] = firstCave(place);
      const { text } = first!;
      const start = kind === "lying" ? text.charAt(0).toUpperCase() + text.slice(1) : `In a ${from!.toLowerCase()} ${text}`; // prettier-ignore
      return { ...row, way: [{ ...first!, text: start }, ...others] };
    });
}

/** What a slate, a scroll or a stave casts, with the attack of the left mouse button first. */
export function castsOf(address: string, version: string): Casts | null {
  const own = [...spells.values()]
    .flatMap(({ castings }) => castings)
    .filter(({ item }) => item.address === address && item.name === version)
    .toSorted((a, b) => (a.slot ?? "").localeCompare(b.slot ?? ""));
  const [first] = own;
  return first ? { attacks: own.map(({ effects }) => ({ effects })), summons: first.summons } : null; // prettier-ignore
}

/** One of several things that cast the same spell, for the page of each of them. */
export interface Caster {
  /** A thing with several strengths has a row for each of them. */
  id: string;
  name: string;
  /** Null for the only strength of the item that the page is about. */
  href: string | null;
  look: Look | undefined;
  casts: Casts;
  mana: ReturnType<typeof manaOf>;
  skill: number | null;
  way: readonly Piece[];
  /** How many more ways lead to it. */
  more: string | null;
}
/** Everything that casts the same as an item, by spell. Null where nothing else does. */
export function castersOf({ address }: ItemDocument): { spell: string; list: Caster[] }[] {
  return [...spells.values()].flatMap((spell) => {
    const things = Map.groupBy(shownOf(spell), ({ item }) => `${item.address} ${item.name}`);
    const others = shownOf(spell).filter(({ item }) => item.address !== address);
    // Its own strengths stand among its versions already.
    if (others.length === 0 || !spell.castings.some(({ item }) => item.address === address)) return []; // prettier-ignore
    const list = [...things.values()].map((own): Caster => {
      const { item, summons } = own[0]!;
      const { versions } = items.get(item.address ?? "")!;
      const version = versions.length > 1 ? `#${idOf(versions.find(({ name }) => name === item.name)!)}` : ""; // prettier-ignore
      const isHere = item.address === address;
      return {
        id: `${spell.address}-${item.address}${version.replace("#", "-")}`,
        name: item.name,
        href: isHere ? version || null : `/items/${item.address}${version}`,
        look: lookOf(item.address ?? ""),
        casts: { attacks: own.map(({ effects }) => ({ effects })), summons },
        mana: manaOf(own[0]!),
        skill: skillOf(own[0]!),
        way: wayBy(sourcesFor(own[0]!)),
        more: leftOut(versionOf(own[0]!)!),
      };
    });
    return [{ spell: titleOf(spell), list }];
  });
}

/** The spells that call a creature, for its page. */
export const callersOf = (address: string) =>
  [...spells.values()]
    .filter(({ castings }) => castings.some(({ summons }) => summons?.page?.address === address))
    .map((spell) => ({ name: titleOf(spell), href: `/spells/${spell.address}`, ...(spell.unconfirmed ? { unconfirmed: spell.unconfirmed } : {}) })); // prettier-ignore

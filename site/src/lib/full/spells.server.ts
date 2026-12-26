import type { Casting, SpellDocument } from "../../../../pipeline/src/publish/document.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";
import { formOf } from "./character/learned.svelte.ts";
import { items, spells } from "./documents.server.ts";
import { merged, shared, shortly, SUMMONED } from "./effects.ts";
import type { VersionSources } from "./itemsources.ts";
import { sourcesOf } from "./itemways.server.ts";
import { linked } from "./links.ts";
import { spellText } from "./spelltext.ts";
import { clipOf, photosOf } from "./photos.server.ts";
import { iconUrl } from "./pictures.ts";
import { confirmed, easiest } from "./sources.ts";

/** The things that cast spells, in the order in which a page shows them, with what sets each apart. */
export const tools = [
  { id: "slates", word: "Slate", title: "Slates" },
  { id: "scrolls", word: "Scroll", title: "Scrolls" },
  { id: "staves", word: "Stave", title: "Staves" },
  { id: "others", word: "", title: "Other things" },
] as const;
export type ToolId = (typeof tools)[number]["id"];
const toolOf = ({ type }: Casting) => tools.find(({ word }) => type.endsWith(word))!;

export const titleOf = ({ name, addition }: Pick<SpellDocument, "name" | "addition">) =>
  addition ? `${name} (${addition})` : name;
export const schoolId = (skill: string | null) => (skill ?? "other").toLowerCase().replaceAll(/[^a-z]+/g, "-"); // prettier-ignore

const numbers = (values: readonly number[]) => {
  const [least, most] = [Math.round(Math.min(...values)), Math.round(Math.max(...values))];
  return least === most ? `${least}` : `${least} to ${most}`;
};
type Summoned = NonNullable<Casting["summons"]>;
/** Null as soon as one of them is unknown, because that one could be the hardest. */
const hitOf = (forms: readonly Summoned["forms"][number][]) => {
  const hits = forms.flatMap(({ hardestHit }) => hardestHit ?? []);
  return hits.length === forms.length ? numbers(hits) : null;
};

/** Those that a player can get. A spell without any shows what is known of the others. */
const shownOf = ({ castings }: SpellDocument) => {
  const sure = castings.filter(({ unconfirmed }) => unconfirmed === null);
  return sure.length > 0 ? sure : castings;
};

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
export const iconOfSpell = ({ icon, castings }: SpellDocument) =>
  icon ? iconUrl(icon) : symbolOf(castings[0]);

const STRENGTHS = ["Lesser", "Standard", "Greater", "Supreme"];
/** One thing that casts the spell, with what the browser needs to calculate for the reader's character. */
export interface Strength {
  id: string;
  name: string;
  /** `Lesser` or `Greater`, when the page says the rest of the name already. */
  short: string;
  href: string;
  /** What it does, once for each attack of a stave. */
  attacks: { attack: string; effects: readonly GrownText[] }[];
  summons: Summoned | null;
  mana: number;
  cooldown: number | null;
  /** How much of the skill of the spell it asks for. */
  skill: number | null;
  /** Where to get it in a few words, and all ways as the page of an item shows them. */
  way: string;
  sources: VersionSources;
}
export interface ToolPart {
  id: ToolId;
  title: string;
  sure: Strength[];
  unsure: Strength[];
}

export function spellAt(address: string) {
  const spell = spells.get(address);
  if (!spell) throw new Error(`there is no spell "${address}"`);
  const { castings, skill } = spell;
  const attacks = attacksOf(castings);
  const isDouble = attacks.length > 1;
  const things = [...Map.groupBy(castings, ({ item }) => item.name).values()];
  const said = attacks.map(({ attack, castings: own }) => {
    // Over the strengths that a player can get, as in the list of all spells.
    const shown = shownOf({ ...spell, castings: own });
    const common = shared(shown.map(textsOf));
    return { attack, opening: (common.length > 0 ? common : mergedOf(shown)).join(" ") };
  });
  const idOf = ({ item }: Casting) => item.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  const strengths = things.map((same, at): Strength & { casting: Casting } => {
    const casting = same[0]!;
    const { item, manaCost, cooldown, minimumSkill, summons } = casting;
    const version = items.get(item.address)!.versions.find(({ name }) => name === item.name)!;
    const known = confirmed(version.sources);
    return {
      casting,
      id: idOf(casting),
      name: item.name,
      href: `/items/${item.address}`,
      short: STRENGTHS.find((word) => item.name.includes(` of ${word} `)) ?? item.name.replace(/^(?:Slate|Scroll|Stave) of /, ""), // prettier-ignore
      attacks: same.map(({ slot, effects }) => ({ attack: isDouble ? (slot ?? "") : "", effects })),
      summons,
      mana: manaCost,
      cooldown,
      skill: minimumSkill,
      way: known.length > 0 ? easiest(known) : version.sources.length > 0 ? "Unconfirmed" : "No known source", // prettier-ignore
      sources: sourcesOf(version, at),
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
  const forms = called.map(formOf);
  const hardestHit = hitOf(forms);
  const page = called[0]?.page;
  const href = page ? `/creatures/${page.address}` : undefined;
  const links =
    page && href
      ? [
          { name: page.name, href },
          { name: `${page.name}s`, href },
        ]
      : [];
  const textOf = (attack: string) =>
    textFor(attacks.find((each) => each.attack === attack)!.castings);
  return {
    address,
    name: titleOf(spell),
    skill,
    school: `/spells#${schoolId(skill)}`,
    /** The pages say for whom a number is, so the sentence about both ends falls away. */
    strength: spell.strength?.replace(/^The low numbers [^.]*\. ?/, "") || null,
    isGrowing: spell.strength?.startsWith("The low numbers") ?? false,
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
    unconfirmed: spell.unconfirmed,
    parts,
    /** The creature that it summons, over all strengths that a player can get. */
    creature:
      called.length > 0 && page
        ? {
            name: page.name,
            href: href!,
            figure: photosOf("creature", page.address).cutout,
            glance: [
              { label: SUMMONED, value: numbers(called.map(({ count }) => count)) },
              { label: "Level", value: numbers(forms.map(({ level }) => level)) },
              { label: "Health", value: numbers(forms.map(({ health }) => health)) },
              ...(hardestHit === null ? [] : [{ label: "Hardest hit", value: hardestHit }]),
            ],
          }
        : null,
  };
}

/** One text for all versions, because they only differ in numbers. */
function textFor([first]: readonly Casting[]): string {
  if (!first) return "";
  const { summons } = first;
  const effects = textsOf(first);
  const name = summons?.page?.name;
  if (!name) return spellText(effects);
  const several = effects
    .map((effect) => /^Summons [\d.]+ (.+?) for /.exec(effect)?.[1])
    .find(Boolean);
  return spellText(effects, several ?? `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`);
}
/** Its first sentence, for a list. */
const lineOf = (spell: SpellDocument) => {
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
      line: lineOf(other),
    }));

export interface SpellCard {
  href: string;
  name: string;
  icon?: string;
  line: string;
}
export interface School {
  id: string;
  title: string;
  sure: SpellCard[];
  unsure: SpellCard[];
}
/** The spells of each kind of magic by name, with those that nobody is known to get at the end. */
export function schools(): School[] {
  const all = [...spells.values()].toSorted((a, b) => titleOf(a).localeCompare(titleOf(b), "en"));
  const cardOf = (spell: SpellDocument): SpellCard => {
    const icon = iconOfSpell(spell);
    return {
      href: `/spells/${spell.address}`,
      name: titleOf(spell),
      ...(icon ? { icon } : {}),
      line: lineOf(spell),
    };
  };
  return [...Map.groupBy(all, ({ skill }) => skill)]
    .toSorted(([a], [b]) => (a ?? "~").localeCompare(b ?? "~", "en"))
    .map(([skill, own]) => ({
      id: schoolId(skill),
      title: skill ?? "Other spells",
      sure: own.filter(({ unconfirmed }) => unconfirmed === null).map(cardOf),
      unsure: own.filter(({ unconfirmed }) => unconfirmed !== null).map(cardOf),
    }));
}

/** The spells that call a creature, for its page. */
export const callersOf = (address: string) =>
  [...spells.values()]
    .filter(({ castings }) => castings.some(({ summons }) => summons?.page?.address === address))
    .map((spell) => ({ name: titleOf(spell), href: `/spells/${spell.address}`, ...(spell.unconfirmed ? { unconfirmed: spell.unconfirmed } : {}) })); // prettier-ignore

import type { Casting, SpellDocument } from "../../../../pipeline/src/publish/document.ts";
import { items, spells } from "./documents.server.ts";
import { type Measure, measuresOf, merged, shared, shortly, split, SUMMONED } from "./effects.ts";
import { rowOf } from "./itemsources.server.ts";
import type { SourceRow } from "./itemsources.ts";
import { linked, type Piece } from "./links.ts";
import { sentenceOf } from "./opening.server.ts";
import { photosOf } from "./photos.server.ts";
import type { Photo } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import type { Row } from "./rows.ts";
import { goTo } from "./sources.ts";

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
/** A number of the creature, from the weakest player to the strongest. */
const of = ({ forms }: Summoned, number: (form: Summoned["forms"][number]) => number) => numbers(forms.map(number)); // prettier-ignore

/** Those that a player can get. A spell without any shows what is known of the others. */
const shownOf = ({ castings }: SpellDocument) => {
  const sure = castings.filter(({ unconfirmed }) => unconfirmed === null);
  return sure.length > 0 ? sure : castings;
};

const textsOf = (casting: Casting | undefined) => (casting?.effects ?? []).map(({ text }) => text);
/** What the castings do, in one text for all their strengths. */
function mergedOf(castings: readonly Casting[]): string[] {
  const lines = textsOf(castings[0]);
  return lines.map((_, at) => merged(castings.flatMap((casting) => textsOf(casting)[at] ?? [])));
}
const isSlim = ({ width, height }: Photo) => height > 3 * width;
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
export interface Strength {
  id: string;
  name: string;
  /** `Lesser` or `Greater`, when the page says the rest of the name already. */
  short: string;
  href: string;
  /** The numbers that set it apart from the other strengths. Without them, `effects` says it in words. */
  measures: Measure[];
  /** What it does at this strength, without what the page says of all. A stave has one for each attack. */
  effects: { attack: string; text: string }[];
  /** What the summoned creature can take and do. */
  summons?: string;
  mana: string;
  cooldown: string | null;
  /** How much of the skill of the spell it asks for. */
  skill: string | null;
  /** Where to get it, as the page of an item shows it. */
  source?: SourceRow;
  /** The same in a sentence, for what isn't a source of an item, such as a quest. */
  way: Piece[];
}
export interface ToolPart {
  id: ToolId;
  title: string;
  /** Which button of a stave casts it. */
  slot: Casting["slot"] | "Both";
  sure: Strength[];
  unsure: Strength[];
}

/** Where to go for each item. A mark stands for what gives it. */
const kindOfSource = { shop: "shops", person: "people", creature: "creatures", container: "containers", body: "containers", plant: "plants" } as const; // prettier-ignore

export function spellAt(address: string) {
  const spell = spells.get(address);
  if (!spell) throw new Error(`there is no spell "${address}"`);
  const { castings, skill } = spell;
  const attacks = attacksOf(castings);
  const isDouble = attacks.length > 1;
  const things = [...Map.groupBy(castings, ({ item }) => item.name).values()];
  const said = attacks.map(({ attack, castings: own }) => {
    const { own: rest } = split(own.map(textsOf));
    // Over the strengths that a player can get, as in the list of all spells.
    const shown = shownOf({ ...spell, castings: own });
    const common = shared(shown.map(textsOf));
    return {
      attack,
      opening: (common.length > 0 ? common : mergedOf(shown)).join(" "),
      own: new Map(own.map((casting, at) => [casting, things.length === 1 ? "" : rest[at]!.join(" ")])), // prettier-ignore
    };
  });
  const idOf = ({ item }: Casting) => item.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  const measures = isDouble || things.length === 1 ? null : measuresOf(things.map(([casting]) => textsOf(casting))); // prettier-ignore
  const strengths = things.map((same, at): Strength & { casting: Casting } => {
    const casting = same[0]!;
    const { item, manaCost, cooldown, minimumSkill, summons, way } = casting;
    return {
      casting,
      id: idOf(casting),
      name: item.name,
      href: `/items/${item.address}`,
      short: STRENGTHS.find((word) => item.name.includes(` of ${word} `)) ?? item.name,
      measures: measures?.[at] ?? [],
      effects: measures
        ? []
        : said.flatMap(({ attack, own }) =>
            same.flatMap((each) => {
              const text = own.get(each);
              return text ? [{ attack, text }] : [];
            }),
          ),
      ...(summons
        ? { summons: `Level ${of(summons, ({ level }) => level)}, ${of(summons, ({ health }) => health)} health${hitOf(summons.forms) === null ? "" : `, hits for up to ${hitOf(summons.forms)}`}.` } // prettier-ignore
        : {}),
      mana: `${manaCost}`,
      cooldown: cooldown === null ? null : `${cooldown} s`,
      skill: minimumSkill === null ? null : `${minimumSkill}`,
      ...(casting.source
        ? { source: rowOf(casting.source, idOf(casting), { said: new Set(), isFolded: false }) }
        : {}),
      way: way ? sentenceOf({ easiest: way }) : [],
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
    return [
      {
        id,
        title,
        slot: isDouble ? "Both" : rows[0]!.casting.slot,
        sure: plain(true),
        unsure: plain(false),
      },
    ];
  });
  const rows = strengths.flatMap(({ casting: { source, unconfirmed }, id, name }): Row[] => {
    const spots = source ? goTo(source) : [];
    if (!source || spots.length === 0) return [];
    const kind = kindOfSource[source.kind as keyof typeof kindOfSource] ?? "finds";
    return [{ id, kind, name, lines: [], ...(unconfirmed ? { unconfirmed } : {}), spots }];
  });
  const called = shownOf(spell).flatMap(({ summons }) => summons ?? []);
  const forms = called.flatMap((summons) => summons.forms);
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
  return {
    address,
    name: titleOf(spell),
    skill,
    school: `/spells#${schoolId(skill)}`,
    strength: spell.strength,
    icon: iconOfSpell(spell),
    /** What it does at every strength. A stave can have one text for each attack. */
    openings: said.map(({ attack, opening }) => ({
      button: attack && `${attack} (${attackNames[attack as keyof typeof attackNames]})`,
      pieces: linked(opening || "The game doesn't say what it does.", links),
    })),
    /** The stave, when nothing else casts it. It lies across the top of the page. */
    stave: castings.every((casting) => toolOf(casting).id === "staves")
      ? castings.map(({ item }) => photosOf("item", item.address ?? "").cutout).find((photo) => photo && isSlim(photo)) // prettier-ignore
      : undefined,
    unconfirmed: spell.unconfirmed,
    parts,
    rows,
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
    worldMap: rows[0]?.spots[0] ? `/map?at=${Math.round(rows[0].spots[0].x)},${Math.round(rows[0].spots[0].z)},0.5` : "/map", // prettier-ignore
  };
}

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
      line: shortly(mergedOf(attacksOf(shownOf(spell))[0]!.castings)),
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

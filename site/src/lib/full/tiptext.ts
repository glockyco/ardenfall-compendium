import {
  costOfLack,
  lackOf,
  shareFor,
  statAt,
  statsOf,
  valueOf,
} from "./character/learned.svelte.ts";
import { paidFor } from "./character/selling.ts";
import { doneOn } from "./enchantments.ts";
import { whenText } from "./effecttext.ts";
import { isPlainWhen, overAll, phraseOf } from "./effects.ts";
import { aboutOf, type Fact, NEEDS, scalesOf } from "./facts.ts";
import { textOf } from "./links.ts";
import type { Tip, TipData, TipFact, TipTool } from "./tips.ts";
import { scaleOf, sentenceFor, strengthOf } from "./versions.ts";
import { and, capitalized, someOf } from "./words.ts";

/** The numbers by which a player tells what a thing is good for. Its page has the others. */
const TOLD = new Set(["Damage", "Heavy attack", "Physical armor", "Magic armor", "Maximum Mana", "Mana", "Cooldown", NEEDS]); // prettier-ignore
const PRICE = "Selling price";
/** So many versions stand by name. */
const MOST = 5;

const plain = (text: Fact["value"]) => (typeof text === "string" ? text : textOf(text));
/** Such as `with Strength 5 and Heavy Weapon 1`. The game shows its numbers for nobody, so a player would take ours for wrong. */
const whomOf = (stats: readonly string[]) =>
  stats.length === 0
    ? undefined
    : `With ${and(stats.map((id) => `${statAt(id).name} ${valueOf(id)}`))}`;

/** One line for each version with the numbers in which it differs. Those that differ in words stand only by name. */
function versionFacts(versions: ReturnType<typeof aboutOf>["versions"]): TipFact[] {
  const rows = versions.map(({ short, numbers }): TipFact => {
    const told = numbers.filter(
      ({ label }) => !/^(?:Selling price|Value|Weight|Slot)$/.test(label),
    );
    return { label: short, value: told.length > 1 ? told.map(phraseOf).join(", ") : (told[0]?.value ?? "") }; // prettier-ignore
  });
  if (rows.length === 0) return [];
  if (rows.some(({ value }) => value === ""))
    return [{ label: "Versions", value: someOf(versions.map(({ name }) => name)) }];
  const rest = rows.length - MOST;
  return rest > 0 ? [...rows.slice(0, MOST), { label: "Versions", value: `${rest} more` }] : rows;
}

function itemTip(data: Extract<TipData, { of: "item" }>): Tip {
  const { type, about: versions, name, kind, look, lines: written, facts: given, note } = data;
  const about = aboutOf(type, versions, shareFor, paidFor);
  const scales = scalesOf(versions);
  const lack = scales.find((scale) => scale.minimum > 1 && lackOf(scale) !== null);
  const own = about.facts
    .filter(({ label }) => TOLD.has(label))
    .map(({ label, value }): TipFact => {
      const isLack = label === NEEDS && lack !== undefined;
      return { label, value: plain(value), ...(isLack ? { isLack, note: costOfLack(lack) } : {}) };
    });
  const rows = versionFacts(about.versions);
  const lines = [
    ...about.lines.map(({ when, text }) => (isPlainWhen(when) ? text : `${when}: ${text}`)),
    ...written,
  ];
  const says = lines.length + own.length + rows.length > 0;
  // Without anything else, the words of the game say what it is, and its price what it is worth.
  const price = about.facts.find(({ label }) => label === PRICE);
  return {
    name,
    kind,
    look,
    lines: [...lines, ...(note ? [note] : says || !about.description ? [] : [about.description])],
    facts: [
      ...own,
      ...rows,
      ...(says || !price ? [] : [{ label: PRICE, value: plain(price.value) }]),
      ...given,
    ],
    whom: whomOf(statsOf(scales)),
  };
}

/** What the spell does with one kind of tool. Several strengths of it share the text, with the range of their numbers. */
function toolFact({ name, isUsedUp, castings }: TipTool): TipFact {
  const texts = castings.map(({ casts }) => strengthOf(casts, shareFor).text);
  const mana = overAll(castings.map((casting) => `${casting.mana} Mana`))!;
  const [skill, ...others] = new Set(castings.map((casting) => casting.skill));
  const words = [
    overAll(texts) ?? `${castings.length} strengths`,
    ...(mana === "0 Mana" ? [] : [mana]),
    ...(skill && others.length === 0 ? [`needs ${skill}`] : []),
    ...(isUsedUp ? ["can only be used once"] : []),
  ];
  return { label: name, value: capitalized(words.filter(Boolean).join(", ")) };
}

function spellTip(data: Extract<TipData, { of: "spell" }>): Tip {
  const { does, tools, lines: _, ...head } = data;
  const castings = tools.flatMap((tool) => tool.castings);
  const scales = castings.flatMap(({ casts }) => scaleOf(casts) ?? []);
  const whom = whomOf(statsOf(scales));
  const [only, ...others] = castings;
  // The numbers of one of several would pass for those of the spell.
  if (others.length > 0)
    return { ...head, lines: [`${does.replace(/\.$/, "")}.`], facts: tools.map(toolFact), whom };
  const { name, casts, mana, skill } = only!;
  const [scale] = scales;
  const isLack = scale !== undefined && lackOf(scale) !== null;
  return {
    ...head,
    lines: [sentenceFor(casts, does, shareFor)],
    facts: [
      { label: "Cast with", value: name },
      ...(mana > 0 ? [{ label: "Mana", value: `${mana}` }] : []),
      ...(skill === null ? [] : [{ label: NEEDS, value: skill, ...(isLack ? { isLack, note: costOfLack(scale) } : {}) }]), // prettier-ignore
    ],
    whom,
  };
}

function enchantmentTip(data: Extract<TipData, { of: "enchantment" }>): Tip {
  const { when, all, lines: _, ...head } = data;
  const does = doneOn(all, shareFor);
  const scales = all.flat().flatMap(({ grows }) => grows?.scale ?? []);
  return {
    ...head,
    lines: [when === null ? does : `${whenText(when)}: ${does}`],
    facts: [],
    whom: whomOf(statsOf(scales)),
  };
}

/** A card for the reader's character, with the numbers that its page has. */
export function tipFor(data: TipData): Tip {
  if (data.of === "item") return itemTip(data);
  if (data.of === "spell") return spellTip(data);
  if (data.of === "enchantment") return enchantmentTip(data);
  if (data.of === "words") return data;
  return { ...data, facts: [{ label: "Your character", value: `${valueOf(data.id)}` }] };
}

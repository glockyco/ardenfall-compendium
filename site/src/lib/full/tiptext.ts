import {
  costOfLack,
  lackOf,
  shareFor,
  statAt,
  statsOf,
  valueOf,
} from "./character/learned.svelte.ts";
import { paidFor } from "./character/selling.ts";
import { isPlainWhen, phraseOf } from "./effects.ts";
import { aboutOf, type Fact, NEEDS, scalesOf } from "./facts.ts";
import { textOf } from "./links.ts";
import type { Tip, TipData, TipFact } from "./tips.ts";
import { scaleOf, sentenceFor } from "./versions.ts";
import { and, someOf } from "./words.ts";

/** The numbers by which a player tells what a thing is good for. Its page has the others. */
const TOLD = new Set(["Damage", "Heavy attack", "Physical armor", "Magic armor", "Maximum Mana", "Mana", "Cooldown", NEEDS]); // prettier-ignore
const PRICE = "Sells for";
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
    const told = numbers.filter(({ label }) => !/^(?:Sells for|Value|Weight|Slot)$/.test(label));
    return { label: short, value: told.length > 1 ? told.map(phraseOf).join(", ") : (told[0]?.value ?? "") }; // prettier-ignore
  });
  if (rows.length === 0) return [];
  if (rows.some(({ value }) => value === ""))
    return [{ label: "Versions", value: someOf(versions.map(({ name }) => name)) }];
  const rest = rows.length - MOST;
  return rest > 0 ? [...rows.slice(0, MOST), { label: "Versions", value: `${rest} more` }] : rows;
}

function itemTip(data: Extract<TipData, { of: "item" }>): Tip {
  const { type, about: versions, name, kind, look, way, lines: written, facts: given } = data;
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
    way,
    lines: says ? lines : about.description ? [about.description] : [],
    facts: [
      ...own,
      ...rows,
      ...(says || !price ? [] : [{ label: PRICE, value: plain(price.value) }]),
      ...given,
    ],
    whom: whomOf(statsOf(scales)),
  };
}

function spellTip(data: Extract<TipData, { of: "spell" }>): Tip {
  const { casts, does, skill, facts, lines: _, ...head } = data;
  const scale = scaleOf(casts);
  const isLack = scale !== null && lackOf(scale) !== null;
  return {
    ...head,
    lines: [sentenceFor(casts, does, shareFor)],
    facts: [
      ...facts.slice(0, 1),
      ...(skill === null ? [] : [{ label: NEEDS, value: skill, ...(isLack ? { isLack, note: costOfLack(scale) } : {}) }]), // prettier-ignore
      ...facts.slice(1),
    ],
    whom: whomOf(scale ? statsOf([scale]) : []),
  };
}

/** A card for the reader's character, with the numbers that its page has. */
export function tipFor(data: TipData): Tip {
  if (data.of === "item") return itemTip(data);
  if (data.of === "spell") return spellTip(data);
  if (data.of === "words") return data;
  return { ...data, facts: [{ label: "Your character", value: `${valueOf(data.id)}` }] };
}

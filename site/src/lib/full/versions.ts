import {
  type GrownText,
  type Scale,
  type Share,
  textAt,
  written,
} from "../../../../pipeline/src/rules/scaling.ts";
import { scaleIn } from "./character/steps.ts";
import { formOf } from "./character/learned.svelte.ts";
import { isPictured, marked, type Measure, numbersOf, SUMMONED } from "./effects.ts";
import type { Named } from "./links.ts";
import type { Strength } from "./spells.server.ts";
import { fixedText } from "./spelltext.ts";

/** The attribute and the skill that the numbers of a version follow. Null when nothing changes them. */
export const scaleOf = ({ attacks, summons }: Casts) =>
  attacks.flatMap(({ effects }) => effects.flatMap((effect) => scaleIn(effect) ?? []))[0] ??
  summons?.scale ??
  null;

/** What the numbers of a casting come from. */
export interface Casts {
  attacks: readonly { effects: readonly GrownText[] }[];
  summons: Strength["summons"];
}

/** The page of the creature that it calls, for a text that names it. */
export const summonedBy = ({ summons }: Casts): Named[] =>
  summons?.page ? [{ name: summons.page.name, href: `/creatures/${summons.page.address}` }] : [];

/** The numbers of each version for the table, in columns that all share. Null when they do different things. */
export function columnsOf(
  list: readonly Casts[],
  shareFor: (scale: Scale) => Share,
): Measure[][] | null {
  if (list.length === 0 || list.some(({ attacks }) => attacks.length > 1)) return null;
  const effects = list.map(({ attacks }) => attacks[0]!.effects);
  // The level of a creature comes from the creature itself, whose health and damage belong to it.
  const bare = (text: string) => text.replace(/\ba Level \S+(?: to \S+)? (?=\p{Lu})/u, "a ");
  const own = numbersOf(
    effects.map((each) => each.map((one) => bare(textAt(one, shareFor)))),
    effects.map((each) => each.map((one) => bare(marked(one)))),
  );
  if (!own || !list.every(({ summons }) => summons)) return own;
  const forms = list.map(({ summons }) => formOf(summons!, shareFor));
  const isKnown = list.every(({ summons }) =>
    summons!.forms.every(({ hardestHit }) => hardestHit !== null),
  );
  return own.map((measures, at) => {
    const { level, health, hardestHit } = forms[at]!;
    return [
      { label: "Level", value: `${level}` },
      { label: "Health", value: `${health}` },
      ...(isKnown ? [{ label: "Hardest hit", value: `${hardestHit}` }] : []),
      ...measures,
    ];
  });
}

const OVER = / over time$/;
interface Hit {
  label: string;
  value: string;
  note?: string;
}
/** The numbers of one attack as facts. What a hit does afterwards belongs to the hit, with its seconds. */
export function hitsOf(measures: readonly Measure[], effects: readonly GrownText[]): Hit[] {
  const [, seconds] = /damage(?: and reduces stamina by \S+)? over ([\d.]+) seconds?/i.exec(effects.map(({ text }) => text).join(" ")) ?? []; // prettier-ignore
  const facts: Hit[] = [];
  for (const { label, value } of measures) {
    const last = facts.at(-1);
    if (last && OVER.test(label))
      last.note = `then ${value} over ${seconds ? `${seconds} s` : "time"}`; // prettier-ignore
    else if (!last?.note || label !== "Duration") facts.push({ label, value });
  }
  return facts;
}
/** What one of the two attacks of a stave does, as one fact: `21 Fire damage` and `then 19 over 6 s`. */
export function attackFact(
  { summons }: Casts,
  { effects }: Casts["attacks"][number],
  shareFor: (scale: Scale) => Share,
): Omit<Hit, "label"> | null {
  const [first] = hitsOf(columnsOf([{ summons, attacks: [{ effects }] }], shareFor)?.[0] ?? [], effects); // prettier-ignore
  return first
    ? { value: `${first.value} ${first.label}`, ...(first.note ? { note: first.note } : {}) }
    : null;
}
/** `+1 Agility`, `15% harder to see` or `for 60 s`. */
function phraseOf({ label, value }: Measure): string {
  if (label === "Duration") return `for ${value}`;
  if (label === "Hardest hit") return `hits for up to ${value}`;
  if (label === SUMMONED) return `${value} at once`;
  return `${value} ${/^\p{Lu}\p{Ll}+$/u.test(label) && value.startsWith("+") && label !== "Relationship" ? label : label.toLowerCase()}`;
}
/**
 * What one casting does, in the few numbers by which a player chooses: `26 Frost damage, 2.9 of it over time`, or `53 health, for 7 s`. A stave with two attacks has both. `damage` sorts a list.
 */
export function strengthOf(
  casts: Casts,
  shareFor: (scale: Scale) => Share,
): { text: string; damage: number; others: Measure[] } {
  const all = casts.attacks.map(
    (attack) => columnsOf([{ ...casts, attacks: [attack] }], shareFor)?.[0] ?? [],
  );
  const hits = all.map((own) => own.filter(({ label }) => /damage/i.test(label)));
  const [first] = hits;
  if (first && first.length > 0) {
    const numbers = hits.map((own) => own.map(({ value }) => value));
    const kind = first[0]!.label.replace(OVER, "");
    const sums = numbers.map((own) => own.reduce((sum, value) => sum + Number(value), 0));
    const [, later] = numbers[0]!;
    // Two attacks of a stave differ in too much for a line. Their sums say which hits harder.
    const slow = later !== undefined && sums.length === 1 ? `, ${later} of it over time` : "";
    return {
      text: `${sums.map((sum) => written(sum)).join(" or ")} ${kind === "Damage" ? "damage" : kind}${slow}`,
      others: [],
      damage: Math.max(...sums),
    };
  }
  // The level of a creature says less than its health, and that of a target stands on the page of the spell.
  const others = (all[0] ?? []).filter(({ label }) => label !== "Level" && label !== "Up to level");
  return { text: others.map(phraseOf).join(", "), damage: 0, others };
}

/** What a spell does, for a list: the numbers of a hit, and for all other spells the words that they belong to. */
export function effectOf(
  casts: Casts,
  does: string,
  shareFor: (scale: Scale) => Share,
): { text: string; damage: number } {
  const { text, damage, others } = strengthOf(casts, shareFor);
  if (damage > 0) return { text, damage };
  const fixed = scaleOf(casts) ? null : fixedText(casts.attacks[0]!.effects.map((effect) => effect.text)); // prettier-ignore
  const words = (fixed ?? does).replace(/\.$/, "");
  return { text: fixed ? words : [words, ...others.filter(isPictured).map(phraseOf)].filter(Boolean).join(", "), damage }; // prettier-ignore
}
const longOf = (seconds: string) =>
  seconds.replace(/ s$/, seconds === "1 s" ? " second" : " seconds");
/** The same as a sentence, for the few spells that a list explains. */
export function sentenceFor(casts: Casts, does: string, shareFor: (scale: Scale) => Share): string {
  const [attack] = casts.attacks;
  const measures = columnsOf([{ ...casts, attacks: [attack!] }], shareFor)?.[0] ?? [];
  const words = does.replace(/\.$/, "");
  const [hit] = hitsOf(measures, attack!.effects);
  if (hit && /damage/i.test(hit.label)) {
    const more = hit.note?.replace(/^then (\S+) over (.+)$/, (_, number: string, time: string) => ` and ${number} more over ${longOf(time)}`); // prettier-ignore
    return `${words} for ${hit.value} ${hit.label}${more ?? ""}.`;
  }
  const valueOf = (label: string) => measures.find((each) => each.label === label)?.value;
  const [health, time] = [valueOf("Health"), valueOf("Duration")];
  if (casts.summons && health && time)
    return `${words.replace(" to fight for you", ` with ${health} health to fight for you`)} for ${longOf(time)}.`;
  return `${effectOf(casts, does, shareFor).text}.`;
}

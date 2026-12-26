import { type Scale, type Share, textAt } from "../../../../pipeline/src/rules/scaling.ts";
import { formOf } from "./character/learned.svelte.ts";
import { marked, type Measure, numbersOf } from "./effects.ts";
import type { Strength } from "./spells.server.ts";

/** The attribute and the skill that the numbers of a version follow. Null when nothing changes them. */
export const scaleOf = ({ attacks, summons }: Pick<Strength, "attacks" | "summons">) =>
  attacks.flatMap(({ effects }) => effects).find(({ grows }) => grows !== null)?.grows?.scale ??
  summons?.scale ??
  null;

/** The numbers of each version for the table, in columns that all share. Null when they do different things. */
export function columnsOf(
  list: readonly Strength[],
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

/** What one of the two attacks of a stave does, as one fact: `21 Fire damage` and `then 19 over time`. */
export function attackFact(
  strength: Strength,
  attack: Strength["attacks"][number],
  shareFor: (scale: Scale) => Share,
): { value: string; note?: string } | null {
  const [first, ...others] = columnsOf([{ ...strength, attacks: [attack] }], shareFor)?.[0] ?? [];
  if (!first) return null;
  const rest = others.map(({ label, value }) =>
    label.endsWith(" over time") ? `then ${value} over time` : `${label.toLowerCase()} ${value}`,
  );
  return {
    value: `${first.value} ${first.label}`,
    ...(rest.length > 0 ? { note: rest.join(", ") } : {}),
  };
}

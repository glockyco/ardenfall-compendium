import type { Facts, Version } from "../../../../pipeline/src/publish/document.ts";
import { type EffectLine, linesOf, type Measure, measuresOf, merged } from "./effects.ts";
import type { Piece } from "./links.ts";
import { confirmed, easiest, idOf, money } from "./sources.ts";

export interface Fact {
  label: string;
  value: string | readonly Piece[];
  note?: string | undefined;
  /** The answer is that there is nothing, which is said quietly. */
  isNone?: boolean;
}
/** One number of an item. Those that hardly anyone asks for are minor. */
interface Numbered extends Fact {
  isMinor?: boolean;
  /** What a column shows when the versions differ in it, where that isn't the value. */
  cell?: Measure;
}

/** The numbers of the game's tooltip, in the order in which a player asks. */
function numbersOf(facts: Facts): Numbered[] {
  const list: Numbered[] = [];
  const add = (label: string, value: string, note?: string) => list.push({ label, value, note });
  if (facts.spells.length > 0)
    list.push({
      label: facts.spells.length === 1 ? "Spell" : "Spells",
      value: facts.spells.flatMap(({ name, address }, at) => [
        ...(at > 0 ? [{ text: ", " }] : []),
        { text: name, href: `/spells/${address}` },
      ]),
    });
  const { damage, heavyAttackDamage: heavy, armorNote, skill } = facts;
  if (damage !== null) {
    const note = facts.addsToBow ? "added to the bow's" : heavy === null ? undefined : `${heavy} heavy attack`; // prettier-ignore
    add("Damage", `${damage}`, note);
  }
  if (facts.physicalArmor) add("Physical defense", `${facts.physicalArmor}`, armorNote ?? undefined); // prettier-ignore
  if (facts.magicArmor) add("Magic defense", `${facts.magicArmor}`, armorNote ?? undefined);
  if (facts.addedMana !== null) add("Maximum Mana", `+${facts.addedMana}`);
  if (facts.manaCost !== null) add("Mana usage", `${facts.manaCost}`);
  if (facts.cooldown !== null) add("Cooldown", `${facts.cooldown} s`);
  if (skill) {
    const { name, minimum, isRequired } = skill;
    list.push({
      label: "Skill",
      value: name,
      // Every skill starts at 1.
      note: minimum > 1 ? `${isRequired ? "needs" : "weaker below"} ${minimum}` : undefined,
      cell: { label: name, value: minimum > 1 ? `${minimum}` : "None" },
    });
  }
  if (facts.slot) add("Slot", facts.slot);
  if (facts.value > 0)
    list.push({
      label: "Value",
      value: `${facts.value} ${money}`,
      cell: { label: "Value", value: `${facts.value}` },
    });
  if (facts.attribute) list.push({ label: "Attribute", value: facts.attribute, isMinor: true });
  for (const { label, value, note } of facts.details)
    list.push({ label, value, note: note ?? undefined, isMinor: true });
  if (facts.weight > 0) list.push({ label: "Weight", value: `${facts.weight}`, isMinor: true });
  return list;
}

/** One version in the table of a page. */
export interface VersionRow {
  id: string;
  name: string;
  /** The word for its strength, such as `Lesser`, or its whole name. */
  short: string;
  texts: { label: string | null; text: string }[];
  numbers: Measure[];
  /** Where to get it in a few words, as the lists say it. */
  way: string;
}
/** What an item is. Several versions share most of it, and the rest is a table. */
export interface About {
  lines: EffectLine[];
  /** Sentences about the numbers, such as for whom they are. Those of one version stand in its row. */
  notes: string[];
  isIllegal: boolean;
  isQuestItem: boolean;
  facts: Fact[];
  /** The numbers that hardly anyone asks for. */
  more: Fact[];
  description: string | null;
  versions: VersionRow[];
}

/** A fold that would hide only a few numbers is left out. */
const FEW = 2;
const isSame = (values: readonly unknown[]) =>
  new Set(values.map((value) => JSON.stringify(value) ?? "")).size === 1;

/** The effects that all versions share, and what each of them adds in words or in numbers. */
function effectsOf(versions: readonly Version[]) {
  const lines = versions.map(({ facts }) => linesOf(facts.effects));
  const [first = []] = lines;
  const measures = versions.length > 1 ? measuresOf(lines.map((own) => own.map(({ text }) => text))) : null; // prettier-ignore
  if (measures && measures[0]!.length > 0)
    return {
      common: first.map(({ when }, at) => ({
        when,
        text: merged(lines.flatMap((own) => own[at]?.text ?? [])),
      })),
      measures,
      own: lines.map(() => []),
    };
  const isIn = (own: readonly EffectLine[], line: EffectLine) => own.some((other) => isSame([other, line])); // prettier-ignore
  const common = first.filter((line) => lines.every((own) => isIn(own, line)));
  return {
    common,
    measures: lines.map((): Measure[] => []),
    own: lines.map((own) => own.filter((line) => !isIn(common, line))),
  };
}

/** `type` stands above the name and may say already that it is a quest item. */
export function aboutOf(type: string, versions: readonly Version[]): About {
  const all = versions.map(({ facts }) => facts);
  const numbers = all.map(numbersOf);
  const labels = [...new Set(numbers.flatMap((own) => own.map(({ label }) => label)))];
  const at = (own: readonly Numbered[], label: string) => own.find((each) => each.label === label);
  const shared = labels.filter((label) => isSame(numbers.map((own) => at(own, label))));
  const columns = labels.filter((label) => !shared.includes(label));
  /** Such as `Light Weapon` over the levels, when all of them ask for one skill. */
  const isLevel = isSame(all.map(({ skill }) => skill?.name));
  const cellOf = (own: readonly Numbered[], label: string): Measure => {
    const fact = at(own, label);
    const cells = numbers.flatMap((each) => at(each, label)?.cell ?? []);
    if (cells.length > 0 && (label !== "Skill" || isLevel))
      return fact?.cell ?? { label: cells[0]!.label, value: "None" };
    if (!fact) return { label, value: "None" };
    const { value, note } = fact;
    const text = typeof value === "string" ? value : value.map((piece) => piece.text).join("");
    return { label, value: note ? `${text}, ${note}` : text };
  };
  const { common, measures, own } = effectsOf(versions);
  const isTold = isSame(all.map(({ description }) => description));
  const facts = numbers[0]!.filter(({ label }) => shared.includes(label));
  const plain = ({ isMinor: _, cell: __, ...fact }: Numbered): Fact => fact;
  const notes = [...new Set(all.flatMap((each) => each.notes))];
  const isShared = (note: string) =>
    all.length === 1 || all.filter((each) => each.notes.includes(note)).length > 1;
  const minor = facts.filter(({ isMinor }) => isMinor);
  const hasFold = minor.length > FEW;
  return {
    lines: common,
    notes: notes.filter(isShared),
    isIllegal: all.some(({ illegal }) => illegal),
    isQuestItem: all.some(({ questItem }) => questItem) && type !== "Quest item",
    facts: facts.filter(({ isMinor }) => !hasFold || !isMinor).map(plain),
    more: hasFold ? minor.map(plain) : [],
    // Every recipe says the same, which its page says better.
    description: isTold && type !== "Recipe" ? (all[0]!.description ?? null) : null,
    versions:
      versions.length < 2
        ? []
        : versions.map((version, index): VersionRow => {
            const { name, label, sources, facts: its } = version;
            const known = confirmed(sources);
            return {
              id: idOf(version),
              name,
              short: label ?? name,
              texts: [
                ...own[index]!.map(({ when, text }) => ({ label: when, text })),
                ...its.notes
                  .filter((note) => !isShared(note))
                  .map((text) => ({ label: null, text })),
                ...(!isTold && its.description ? [{ label: null, text: its.description }] : []),
              ],
              numbers: [...measures[index]!, ...columns.map((label) => cellOf(numbers[index]!, label))], // prettier-ignore
              way: known.length > 0 ? easiest(known) : sources.length > 0 ? "Unconfirmed" : "No known source", // prettier-ignore
            };
          }),
  };
}

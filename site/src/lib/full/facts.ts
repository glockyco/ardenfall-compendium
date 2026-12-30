import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import { type Scale, type Share, textAt } from "../../../../pipeline/src/rules/scaling.ts";
import { reached, scaleIn } from "./character/steps.ts";
import {
  type EffectLine,
  isPlainWhen,
  linesOf,
  type Measure,
  measuresOf,
  merged,
} from "./effects.ts";
import { shortText, whenText } from "./effecttext.ts";
import { isSameForAll } from "./needs.ts";
import { damageOf, shotWith } from "./shots.ts";
import type { Piece } from "./links.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import type { Offer } from "./selling.server.ts";
import { money } from "./sources.ts";

export interface Fact {
  label: string;
  /** What explains the number. */
  href?: string;
  value: string | readonly Piece[];
  /** The value names several things between commas, and each has a line of its own. */
  isList?: boolean;
  note?: string | readonly Piece[] | undefined;
  /** The answer is that there is nothing, which is said quietly. */
  isNone?: boolean;
  /** The reader's character lacks it, and the note says what that costs. */
  isLack?: boolean;
}
/** What an item asks for. */
export const NEEDS = "Needs";
/** One number of an item. Those that hardly anyone asks for are minor. */
interface Numbered extends Fact {
  isMinor?: boolean;
  /** What a column shows when the versions differ in it, where that isn't the value. */
  cell?: Measure;
  /** The note as sentences of its own, for a page without room beside the number. */
  remark?: readonly (readonly Piece[])[];
}

/** What the character makes of the numbers that follow a scale. */
type ShareFor = (scale: Scale) => Share;
/** A version of an item with what its page needs in the browser. */
export interface AboutVersion {
  id: string;
  name: string;
  label: string | null;
  facts: Omit<Facts, "book" | "teaches">;
  /** The best price that a merchant pays. Null for what nobody takes. */
  offer: Offer | null;
}
/** What a merchant pays the reader's character for a value. */
export type PaidFor = (value: number, isOwn: boolean) => number;

/** The Mana that a cast spends, and a note where a player has to have more than that. */
export const manaOf = ({ manaCost, manaNeeded }: Pick<Facts, "manaCost" | "manaNeeded">) => ({
  spent: manaCost ?? 0,
  needs:
    manaNeeded !== null && manaNeeded > (manaCost ?? 0)
      ? `You need at least ${manaNeeded} Mana to cast it, but it only uses ${manaCost ?? 0}`
      : undefined,
});

/** The numbers of the game's tooltip for a character, in the order in which a player asks. */
function numbersOf(
  type: string,
  { facts, offer }: AboutVersion,
  shareFor: ShareFor,
  paidFor: PaidFor,
): Numbered[] {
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
  const damage = damageOf(facts);
  const { heavyAttackDamage: heavy, armorNote, skill, scale, magicScale } = facts;
  const own = (number: number, by = scale) => reached(number, by, shareFor, facts.addsToBow);
  if (damage !== null) {
    const shot = facts.shot && shotWith(facts.shot);
    list.push({
      label: "Damage",
      value: own(damage),
      note: facts.addsToBow
        ? "added to the damage of the bow, less if your skill is too low for the bow"
        : (shot ?? undefined),
      ...(shot ? { remark: [[{ text: "Damage " }, ...shot, { text: "." }]] } : {}),
    });
    if (heavy !== null) add("Heavy attack", own(heavy));
  }
  if (facts.physicalArmor) add("Physical armor", own(facts.physicalArmor), armorNote ?? undefined); // prettier-ignore
  if (facts.magicArmor)
    add("Magic armor", own(facts.magicArmor, magicScale), armorNote ?? undefined);
  if (facts.addedMana !== null) add("Maximum Mana", `+${facts.addedMana}`);
  if (facts.manaCost !== null) {
    const { spent, needs } = manaOf(facts);
    add("Mana", `${spent}`, needs);
  }
  if (facts.cooldown !== null) add("Cooldown", `${facts.cooldown} s`);
  // The line of the character names a skill that nothing asks for.
  if (skill && skill.minimum > 1 && !(scale === null && isSameForAll(facts.effects))) {
    const { name, minimum } = skill;
    list.push({
      label: NEEDS,
      value: `${name} ${minimum}`,
      cell: { label: name, value: `${minimum}` },
    });
  }
  if (facts.slot) add("Slot", facts.slot);
  if (offer) {
    const paid = paidFor(offer.value, offer.isOwn);
    list.push({
      label: "Selling price",
      value: paid === 0 ? "None" : `${grouped(paid)} ${money}`,
      note: paid === 0 ? undefined : offer.to,
      cell: { label: "Selling price", value: grouped(paid) },
      ...(paid === 0 ? {} : { remark: offer.best }),
    });
  }
  for (const { label, value, note, remark } of facts.details)
    list.push({
      label,
      value,
      note: note ?? undefined,
      isMinor: true,
      ...(remark === null ? {} : { remark: [[{ text: remark }]] }),
    });
  // What a theft costs and how hard it is to pickpocket follow the value.
  if (facts.value > 0 && type !== "Money") list.push({ label: "Value", value: `${grouped(facts.value)} ${money}`, isMinor: true }); // prettier-ignore
  if (facts.weight > 0) list.push({ label: "Weight", value: `${facts.weight}`, isMinor: true });
  return list;
}

/** One version in the table of a page. */
interface VersionRow {
  id: string;
  name: string;
  /** The word for its strength, such as `Lesser`, or its whole name. */
  short: string;
  texts: Text[];
  numbers: Measure[];
}
interface Text {
  label: string | null;
  text: string | readonly Piece[];
}
/** What an item is. Several versions share most of it, and the rest is a table. */
interface About {
  lines: EffectLine[];
  isIllegal: boolean;
  isQuestItem: boolean;
  facts: Fact[];
  /** The numbers that hardly anyone asks for. */
  more: Fact[];
  description: string | null;
  /** What holds for all versions, once above them. */
  notes: Text[];
  versions: VersionRow[];
}

/** A fold that would hide only a few numbers is left out. */
const FEW = 2;
const isSame = (values: readonly unknown[]) =>
  new Set(values.map((value) => JSON.stringify(value) ?? "")).size === 1;

/** Such as "Increases Speed." Null when a number stays that belongs to the sentence. */
function withoutNumbers(text: string): string | null {
  const rest = text.replace(/(?: (?:by|for|over|up to Level))? [+-]?\d+(?:\.\d+)?%?(?: to [+-]?\d+(?:\.\d+)?%?)?(?: seconds?\b)?/g, "").replace(/ on the target on Touch\b/, " on a target close to you"); // prettier-ignore
  return /\d/.test(rest) ? null : rest;
}

/** What an item does, for a character. */
const effectsAt = ({ effects }: Pick<Facts, "effects">, shareFor: ShareFor): EffectLine[] =>
  linesOf(effects.map((effect) => ({ when: effect.when, text: textAt(effect, shareFor) })));

/** The effects that all versions share, and what each of them adds in words or in numbers. */
function effectsOf(versions: readonly AboutVersion[], shareFor: ShareFor) {
  const lines = versions.map(({ facts }) => effectsAt(facts, shareFor));
  const [first = []] = lines;
  const measures = versions.length > 1 ? measuresOf(lines.map((own) => own.map(({ text }) => text))) : null; // prettier-ignore
  if (measures && measures[0]!.length > 0)
    return {
      // The columns hold the numbers.
      common: first.map(({ when }, at) => {
        const text = merged(lines.flatMap((own) => own[at]?.text ?? []));
        return { when, text: withoutNumbers(text) ?? text };
      }),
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
export function aboutOf(
  type: string,
  versions: readonly AboutVersion[],
  shareFor: ShareFor,
  paidFor: PaidFor,
): About {
  // prettier-ignore
  const all = versions.map(({ facts }) => facts);
  const numbers = versions.map((version) => numbersOf(type, version, shareFor, paidFor));
  const labels = [...new Set(numbers.flatMap((own) => own.map(({ label }) => label)))];
  const at = (own: readonly Numbered[], label: string) => own.find((each) => each.label === label);
  const shared = labels.filter((label) => isSame(numbers.map((own) => at(own, label))));
  const differing = labels.filter((label) => !shared.includes(label));
  /** What it sells for follows its value and is what a player asks, so versions have room for only one of them. */
  const columns = differing.filter(
    (label) => label !== "Value" || !differing.includes("Selling price"),
  );
  /** Such as `Light Weapon` over the levels, when all of them ask for one skill. */
  const isLevel = isSame(all.map(({ skill }) => skill?.name));
  const cellOf = (own: readonly Numbered[], label: string): Measure => {
    const fact = at(own, label);
    const none = label === NEEDS ? "No skill" : "None";
    const cells = numbers.flatMap((each) => at(each, label)?.cell ?? []);
    if (cells.length > 0 && (label !== NEEDS || isLevel))
      return fact?.cell ?? { label: cells[0]!.label, value: none };
    if (!fact) return { label, value: none };
    const { value } = fact;
    return { label, value: typeof value === "string" ? value : value.map((piece) => piece.text).join("") }; // prettier-ignore
  };
  const effects = effectsOf(versions, shareFor);
  // The page of a spell tells what a slate casts, in the words of the game.
  const isCast = all.some(({ spells }) => spells.length > 0);
  const worded = ({ when, text }: EffectLine): EffectLine =>
    isCast ? { when, text } : { when: isPlainWhen(when) ? null : whenText(when!), text: shortText(text) }; // prettier-ignore
  const { measures } = effects;
  const common = effects.common.map(worded);
  const own = effects.own.map((lines) => lines.map(worded));
  /** A note is a sentence and has no room in a column. */
  const remarks = numbers.map((own) =>
    own
      .filter(({ label, note }) => note && columns.includes(label))
      .flatMap(({ label, note, remark }): Text[] =>
        remark
          ? remark.map((text) => ({ label: null, text }))
          : [
              {
                label: /^You /.test(`${note as string}`) ? null : label,
                text: `${note as string}.`,
              },
            ],
      ),
  );
  const isIn = (own: readonly Text[], text: Text) => own.some((other) => isSame([other, text]));
  const notes = remarks[0]!.filter((text) => remarks.every((own) => isIn(own, text)));
  const isTold = isSame(all.map(({ description }) => description));
  const facts = numbers[0]!.filter(({ label }) => shared.includes(label));
  const plain = ({ isMinor: _, cell: __, remark: ___, ...fact }: Numbered): Fact => fact;
  const minor = facts.filter(({ isMinor }) => isMinor);
  const hasFold = minor.length > FEW;
  return {
    lines: common,
    isIllegal: all.some(({ illegal }) => illegal),
    isQuestItem: all.some(({ questItem }) => questItem) && type !== "Quest item",
    facts: facts.filter(({ isMinor }) => !hasFold || !isMinor).map(plain),
    more: hasFold ? minor.map(plain) : [],
    // Every recipe says the same, which its page says better.
    description: isTold && type !== "Recipe" ? (all[0]!.description ?? null) : null,
    notes: versions.length < 2 ? [] : notes,
    versions:
      versions.length < 2
        ? []
        : versions.map((version, index): VersionRow => {
            const { id, name, label, facts: its } = version;
            return {
              id,
              name,
              short: label ?? name,
              texts: [
                ...own[index]!.map(({ when, text }) => ({ label: when, text })),
                ...remarks[index]!.filter((text) => !isIn(notes, text)),
                ...(!isTold && its.description ? [{ label: null, text: its.description }] : []),
              ],
              numbers: [...measures[index]!, ...columns.map((label) => cellOf(numbers[index]!, label))], // prettier-ignore
            };
          }),
  };
}

/** Every rule that a number of these versions follows. */
export const scalesOf = (versions: readonly AboutVersion[]): Scale[] =>
  versions.flatMap(({ facts: { scale, magicScale, effects } }) => [
    ...[scale, magicScale].flatMap((one) => one ?? []),
    ...effects.flatMap((effect) => scaleIn(effect) ?? []),
  ]);

/** The numbers over a skill, with a column for each. */
export interface SkillTable {
  /** What all columns hold, when their names don't say it. */
  title: string | null;
  columns: string[];
  rows: { skill: number; cells: string[] }[];
}
/**
 * How the numbers of the versions go on with the skill. Versions that differ in one number share the table, and
 * otherwise it is about the chosen one. Null when nothing grows.
 */
export function skillTable(
  versions: readonly AboutVersion[],
  chosen: number,
  skills: readonly number[],
  shareAt: (scale: Scale, skill: number) => Share,
): SkillTable | null {
  const over = ({ facts }: AboutVersion): Measure[][] => {
    const rows = skills.map((skill): Measure[] => {
      const { heavyAttackDamage: heavy, physicalArmor, magicArmor, scale, magicScale } = facts; // prettier-ignore
      const own = (label: string, number: number | null, by = scale) =>
        number ? [{ label, value: reached(number, by, (one) => shareAt(one, skill), facts.addsToBow) }] : []; // prettier-ignore
      return [
        ...own(heavy === null ? "Damage" : "Attack", damageOf(facts)),
        ...own("Heavy attack", heavy),
        ...own("Physical armor", physicalArmor),
        ...own("Magic defense", magicArmor, magicScale),
      ];
    });
    const texts = skills.map((skill) =>
      effectsAt(facts, (scale) => shareAt(scale, skill)).map(({ text }) => text),
    );
    const measures = measuresOf(texts) ?? texts.map(() => []);
    return rows.map((row, at) => [...row, ...measures[at]!]);
  };
  const all = versions.map(over);
  const labelsOf = (rows: Measure[][]) => rows[0]!.map(({ label }) => label);
  const [first] = all;
  if (!first) return null;
  const isOne = versions.length > 1 && all.every((rows) => rows[0]!.length === 1 && labelsOf(rows)[0] === labelsOf(first)[0]); // prettier-ignore
  const isShared = all.every((rows) => isSame([rows, first]));
  if (isOne && !isShared)
    return {
      title: labelsOf(first)[0]!,
      columns: versions.map(({ label, name }) => label ?? name),
      rows: skills.map((skill, at) => ({ skill, cells: all.map((rows) => rows[at]![0]!.value) })),
    };
  const own = all[chosen]!;
  if (own[0]!.length === 0 || isSame(own)) return null;
  return {
    title: null,
    columns: labelsOf(own),
    rows: skills.map((skill, at) => ({ skill, cells: own[at]!.map(({ value }) => value) })),
  };
}

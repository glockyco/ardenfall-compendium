import type { CharacterStat, Summoned } from "../../../../../pipeline/src/publish/document.ts";
import {
  beginningOf,
  isTooLow,
  type Learned,
  type Scale,
  type Share,
  shareOf,
} from "../../../../../pipeline/src/rules/scaling.ts";
import { character } from "#lib/build.ts";

const KEY = "character";
/** What the reader has set, by the id of the stat. Everything else is that of a new character. */
const own = $state<Record<string, number>>({});

const stats = new Map(character.stats.map((stat) => [stat.id, stat]));
export function statAt(id: string): CharacterStat {
  const stat = stats.get(id);
  if (!stat) throw new Error(`the game has no attribute or skill "${id}"`);
  return stat;
}
export const valueOf = (id: string) => own[id] ?? startOf(id);

/** What a new character with the reader's attributes has. */
export const startOf = (id: string) => begunWith(id);

/** What an attribute starts with, and what the attributes give a skill. */
function begunWith(id: string): number {
  const { start, from } = statAt(id);
  return from.length === 0 ? start : beginningOf(character.beginning, from, valueOf);
}
export const isOwn = (ids: readonly string[]) => ids.some((id) => valueOf(id) !== statAt(id).start);

let isRecalled = false;
const early: Record<string, number> = {};
/** Keeps what the reader set before the page's script runs, which puts the start back into the fields. */
export function takeOver(id: string) {
  if (isRecalled || typeof document === "undefined") return;
  for (const field of document.querySelectorAll<HTMLInputElement>(`input[data-stat="${id}"]`))
    if (field.value !== field.defaultValue) early[id] = field.valueAsNumber;
}
/** Reads what this browser keeps, once for all pages. They show a new character until then. */
export function recall() {
  if (isRecalled) return;
  isRecalled = true;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    for (const [id, value] of Object.entries(saved ?? {}))
      if (stats.has(id) && typeof value === "number") own[id] = within(id, value);
  } catch {
    // Without storage every visit starts with a new character.
  }
  for (const [id, value] of Object.entries(early)) set(id, value);
}
function keep() {
  try {
    localStorage.setItem(KEY, JSON.stringify(own));
  } catch {
    // The numbers on this page still follow the reader.
  }
}
const within = (id: string, value: number) =>
  Math.min(Math.max(Math.round(value), 1), statAt(id).most);
export function set(id: string, value: number) {
  if (!Number.isFinite(value)) return;
  own[id] = within(id, value);
  keep();
}
export function reset(ids: readonly string[]) {
  // A skill also follows the attributes behind it.
  for (const id of ids)
    for (const each of [id, ...statAt(id).from.map(({ attribute }) => attribute)]) delete own[each];
  keep();
}

/** The attribute and the skill of the reader that a number asks for. `skill` puts another skill in its place. */
export const learnedFor = ({ attribute, skill }: Scale, other?: number): Learned => ({
  attribute: attribute === null ? 0 : valueOf(attribute),
  skill: other ?? (skill === null ? 0 : valueOf(skill)),
});
export function shareFor(scale: Scale, skill?: number): Share {
  const curve = character.curves[scale.curve];
  if (!curve) throw new Error(`the game has no rule for ${scale.curve}`);
  return shareOf(curve, scale, learnedFor(scale, skill));
}

/** Whether the reader lacks the skill, and whether the item can be used all the same. */
export function lackOf(scale: Scale): "weak" | "unusable" | null {
  if (scale.skill === null || !isTooLow(scale, learnedFor(scale))) return null;
  return character.curves[scale.curve]?.tooLow === null ? "unusable" : "weak";
}
/** Whether a too low skill only makes a thing weaker. */
export const isUsableWithout = ({ curve }: Scale) => character.curves[curve]?.tooLow != null;
/** What a too low skill costs, such as `or half damage`. It stands at what an item asks for. */
export function costOfLack({ curve }: Scale): string {
  const left = character.curves[curve]?.tooLow;
  if (left == null) return "or you can't use it";
  const what = /^(?:melee|bow|thrown)$/.test(curve) ? "damage" : /armor$/i.test(curve) ? "defense" : "effect"; // prettier-ignore
  return `or ${left === 0.5 ? "half" : `${Math.round(left * 100)}%`} ${what}`;
}
/** The creature that the reader's spell calls. The strongest one within reach comes. */
export function formOf(
  { scale, forms }: Summoned,
  shareAt: (scale: Scale) => Share = shareFor,
): Summoned["forms"][number] {
  const { times } = shareAt(scale);
  return forms.findLast(({ from }) => from <= times) ?? forms[0]!;
}
/** The stats that a number follows, the attribute first. */
export function statsOf(scales: readonly Scale[]): string[] {
  const attributes = scales.flatMap(({ curve, attribute }) =>
    attribute !== null && character.curves[curve]?.attribute ? attribute : [],
  );
  // An item that lacks one of the two only asks whether the other one is enough.
  const all = [...attributes, ...scales.flatMap(({ skill }) => skill ?? [])];
  return all.filter((id, at) => all.indexOf(id) === at);
}

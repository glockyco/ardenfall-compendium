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

/** A race with the points that it brings, by the id of the skill. */
interface Race {
  address: string;
  skills: Record<string, number>;
}
const CREATED = "creation";
/** What the reader has chosen for a new character. The points of attributes stand in `own`. */
const created = $state<{ race: Race | null; majors: string[]; traits: string[]; level: number }>({
  race: null,
  majors: [],
  traits: [],
  level: 1,
});
/** The level of the reader's character, from which their Health, Mana, Stamina and Carry weight follow. */
export const levelOf = () => created.level;
const reached = (level: number) => Math.min(Math.max(Math.round(level), 1), character.most.level);
export function setLevel(level: number) {
  if (!Number.isFinite(level)) return;
  created.level = reached(level);
  keep();
}
/** What a new character with these choices has. */
export function startOf(id: string): number {
  const major = created.majors.includes(id) ? character.beginning.major : 0;
  return begunWith(id) + major + (created.race?.skills[id] ?? 0);
}
export const raceOf = () => created.race?.address ?? null;
export const isMajor = (id: string) => created.majors.includes(id);
export const majorCount = () => created.majors.length;
export const hasTrait = (address: string) => created.traits.includes(address);
export const traitCount = () => created.traits.length;
export const isCreated = () => created.level > 1 || created.race !== null || created.majors.length > 0 || created.traits.length > 0; // prettier-ignore

/** The choices change what a skill starts with. A number that the reader has set stays, because it is the one in their game. */
export function chooseRace(race: Race | null) {
  created.race = race;
  keep();
}
const toggled = (list: readonly string[], one: string) =>
  list.includes(one) ? list.filter((each) => each !== one) : [...list, one];
export function toggleMajor(id: string) {
  created.majors = toggled(created.majors, id);
  keep();
}
export function toggleTrait(address: string) {
  created.traits = toggled(created.traits, address);
  keep();
}
export function startAnew() {
  created.race = null;
  created.majors = [];
  created.traits = [];
  created.level = 1;
  for (const id of Object.keys(own)) delete own[id];
  keep();
}

const stats = new Map(character.stats.map((stat) => [stat.id, stat]));
export function statAt(id: string): CharacterStat {
  const stat = stats.get(id);
  if (!stat) throw new Error(`the game has no attribute or skill "${id}"`);
  return stat;
}
export const valueOf = (id: string) => own[id] ?? startOf(id);

/** What an attribute starts with, and what the attributes give a skill. */
function begunWith(id: string): number {
  const { start, from } = statAt(id);
  return from.length === 0 ? start : beginningOf(character.beginning, from, valueOf);
}
/** Whether the reader's character differs from any other new one there. */
export const isOwn = (ids: readonly string[]) => ids.some((id) => valueOf(id) !== statAt(id).start);
/** The stats that `reset` takes back. A skill also follows the attributes behind it. */
const behind = (ids: readonly string[]) =>
  ids.flatMap((id) => [id, ...statAt(id).from.map(({ attribute }) => attribute)]);
/** Whether the reader has moved one of them since the choices for the character. */
export const isMoved = (ids: readonly string[]) => behind(ids).some((id) => id in own);

let isRecalled = $state(false);
/** Whether the page's script runs and knows the reader's character. A press on a button before that would be lost. */
export const isReady = () => isRecalled;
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
    const chosen = JSON.parse(localStorage.getItem(CREATED) ?? "{}") as Partial<typeof created>;
    created.race = chosen.race ?? null;
    created.majors = (chosen.majors ?? []).filter((id) => stats.has(id));
    created.traits = chosen.traits ?? [];
    created.level = reached(chosen.level ?? 1);
  } catch {
    // Without storage every visit starts with a new character.
  }
  for (const [id, value] of Object.entries(early)) set(id, value);
}
function keep() {
  try {
    localStorage.setItem(KEY, JSON.stringify(own));
    localStorage.setItem(CREATED, JSON.stringify(created));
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
  for (const id of behind(ids)) delete own[id];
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
/** What the reader's character has of the skill that a thing asks for, beside its number. */
export const ownSkill = (scale: Scale) => `you have ${learnedFor(scale).skill}`;
/** Whether a too low skill only makes a thing weaker. */
export const isUsableWithout = ({ curve }: Scale) => character.curves[curve]?.tooLow != null;
/** What a too low skill costs, such as `Below that, it does half its damage.`. It stands at what an item asks for. */
export function costOfLack({ curve }: Scale): string {
  const left = character.curves[curve]?.tooLow;
  if (left == null) return "Below that, you can't use it.";
  const what = /^(?:melee|bow|thrown)$/.test(curve) ? "does" : /armor$/i.test(curve) ? "gives" : null; // prettier-ignore
  // Only what grows with the skill is halved, and each number of a spell has a part that doesn't grow.
  if (what === null) return "Below that, it's weaker.";
  return `Below that, it ${what} ${left === 0.5 ? "half" : `${Math.round(left * 100)}% of`} its ${what === "does" ? "damage" : "armor"}.`;
}
/** The creature that the reader's spell calls. The strongest one within reach comes. */
export function formOf(
  { scale, forms }: Summoned,
  shareAt: (scale: Scale) => Share,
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

import type {
  Item,
  LeveledRef,
  LeveledValue,
  Spell,
  SpellAction,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import { newCharacter } from "../rules/prices.ts";
import type { Learned } from "../rules/strength.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { nameOfCharacter } from "./cast.ts";
import { rounded } from "./text.ts";

/** Between whom the numbers of a spell are: the weakest player who can use the item fully, and the strongest. */
export interface Growth {
  readonly start: Learned;
  readonly full: Learned;
}

type Slotted = Pick<Spell, "slots">;

/** The strengths of a cast when the game multiplies those that scale, as in `SpellLevelSet.Scale`. */
export function scaledLevels(
  { slots }: Slotted,
  levels: readonly number[],
  strength: number,
): readonly number[] {
  const fixed = new Set(
    slots.flatMap(({ slot, scalesWithSkill }) => (scalesWithSkill ? [] : slot)),
  );
  return levels.map((level, slot) => (fixed.has(slot) ? level : level * strength));
}

export function valueAt(value: LeveledValue, levels: readonly number[]): number {
  const { slot, base, perLevel } = value;
  const exact = base + perLevel * (slot === null ? 0 : (levels[slot] ?? 0));
  return value.rounded ? Math.round(exact) : exact;
}

export function growthOf({ snapshot, rules }: LoadedSnapshot, minimumSkill: number | null): Growth {
  const { charisma, speech } = newCharacter(snapshot.balance);
  return {
    // Every attribute of a new character is like the Charisma of one who buys, and every skill like the Speech.
    start: { attribute: charisma, skill: Math.max(speech, minimumSkill ?? 0) },
    full: rules.strength.strongest(),
  };
}

/** What a number of a text can mean: as the game writes it, and as the spell does it. */
interface Meaning {
  readonly kind: "time" | "level" | "limit" | "count" | "hit" | "amount";
  readonly written: (levels: readonly number[]) => number;
  readonly real: (levels: readonly number[]) => number;
}

function meaningsOf(loaded: LoadedSnapshot, action: SpellAction): Meaning[] {
  const found: Meaning[] = [];
  const add = (kind: Meaning["kind"], value: LeveledValue | null, real?: Meaning["real"]) => {
    if (value === null) return;
    const written = (levels: readonly number[]) => valueAt(value, levels);
    found.push({ kind, written, real: real ?? written });
  };
  const { lifetime, lifetimeMultiplier, projectiles, eachProjectile } = action;
  // `SummonCharacterSpellEffect.SpawnAtLocation` multiplies the time, and the tooltip doesn't.
  add("time", lifetime, (levels) =>
    lifetime === null
      ? 0
      : valueAt(lifetime, levels) *
        (lifetimeMultiplier === null ? 1 : valueAt(lifetimeMultiplier, levels)),
  );
  add("time", action.addedLifetime);
  // `TargetStatusEffectSpellEffect.TargetValid`
  add("limit", action.maxTargetLevel);
  for (const { level, health } of action.summons) {
    // `LevelValue.GetValue` is at least 1.
    add("level", level, (levels) => Math.max(1, valueAt(level, levels)));
    add("amount", health);
  }
  add("count", action.summonCount);
  add("amount", action.knockback);
  const divided = (value: (levels: readonly number[]) => number) => {
    if (projectiles === null || eachProjectile !== false) return;
    const each = (levels: readonly number[]) =>
      value(levels) / Math.max(1, valueAt(projectiles, levels));
    return each;
  };
  const addAll = (kind: Meaning["kind"], value: (levels: readonly number[]) => number) => {
    for (const one of [divided(value), value])
      if (one) found.push({ kind, written: one, real: one });
  };
  if (action.damage !== null) {
    const { damage } = action;
    addAll("hit", (levels) => valueAt(damage, levels));
  }
  for (const { effect, level, lifetime: lasts } of action.effects) {
    add("time", lasts);
    addAll("amount", (levels) => valueAt(level, levels));
    // `SpawnPrefabOnSelfEffect` rounds the level to a number of things.
    add("count", level, (levels) => Math.max(1, Math.round(valueAt(level, levels))));
    for (const { value, conversion } of loaded.rows.effect.get(effect.id)?.tooltip?.values ?? [])
      if (value !== null && /^(?:None|Absolute)$/.test(conversion))
        addAll("amount", (levels) =>
          Math.abs(valueAt({ ...value, slot: 0 }, [valueAt(level, levels)])),
        );
  }
  for (const { value } of action.tooltip?.values ?? []) add("amount", value);
  return found;
}

const NUMBER = /\d+(?:\.\d+)?/g;

/** A number as the page writes it. A time is whole, and a small amount keeps a tenth. */
const written = (value: number, isTime: boolean) =>
  String(isTime || value >= 3 ? Math.round(value) : rounded(Math.round(value * 10) / 10));

/**
 * The text of a spell with a range for each number that grows with the player, such as "Applies 26 to 35 Frost
 * Damage on Hit". A number whose meaning isn't certain stays as the game writes it, and `onUnknown` hears of it.
 */
export function grownText(
  loaded: LoadedSnapshot,
  item: Item,
  cast: LeveledRef,
  text: string,
  onUnknown: (number: string, text: string) => void = () => {},
): string {
  const spell = loaded.rows.spell.get(cast.ref.id);
  if (spell === undefined) return text;
  const { strength } = loaded.rules;
  const { start, full } = growthOf(loaded, item.spell?.minimumSkill ?? null);
  const [weak, strong] = [start, full].map((learned) =>
    scaledLevels(spell, cast.levels, strength.spellLevel(learned)),
  ) as [readonly number[], readonly number[]];
  const meanings = spell.casts.flatMap(({ action }) => meaningsOf(loaded, action));
  const grown = withCreature(loaded, spell, text).replace(
    NUMBER,
    (number, at: number, whole: string) => {
      const [before, after] = [whole.slice(0, at), whole.slice(at + number.length)];
      const isTime = /^ seconds?\b/i.test(after);
      const isAttribute = /\battribute(?: of [^.]*?)? by $/.test(before);
      const only: Meaning["kind"] | null = isTime
        ? "time"
        : /\bup to Level $/.test(before)
          ? "limit"
          : /\bLevel $/.test(before)
            ? "level"
            : /^Summons $/.test(before)
              ? "count"
              : null;
      // The game rounds what it writes.
      const step = 0.5 * 10 ** -(number.split(".")[1]?.length ?? 0) + 1e-3;
      const same = meanings.filter(({ kind, written: shown }) =>
        only === null
          ? /^(?:hit|amount)$/.test(kind) && Math.abs(shown(cast.levels) - Number(number)) <= step
          : // The text of a scroll takes the first strength for a limit, and the game the second.
            kind === only &&
            (only === "limit" || Math.abs(shown(cast.levels) - Number(number)) <= step),
      );
      // What a hit does stands before what it leaves behind.
      const isHit =
        /^[^.]*?\b(?:on impact|on hit|on landing)\b/i.test(after) || /\bDeals $/.test(before);
      const kind = isHit ? "hit" : /^[^.]*? over \d/.test(after) ? "amount" : null;
      const best = same.some((meaning) => meaning.kind === kind)
        ? same.filter((meaning) => meaning.kind === kind)
        : same;
      const ranges = new Set(
        best.map(({ real }) => {
          // `ModStatEffect` rounds what it adds up.
          const shown = [real(weak), real(strong)].map((value) =>
            isAttribute ? String(Math.ceil(value - 1e-6)) : written(value, isTime),
          );
          return shown[0] === shown[1] ? shown[0]! : shown.join(" to ");
        }),
      );
      const [range] = ranges;
      if (ranges.size === 1 && range !== undefined) return range;
      if (growsWithSkill(spell)) onUnknown(number, whole);
      return number;
    },
  );
  return grown.replace(/\b(to \d+) second\b/g, "$1 seconds");
}

/** The tooltip of a summon calls its creature by another name than the creature has. */
function withCreature(loaded: LoadedSnapshot, { casts }: Spell, text: string): string {
  const names = new Set(
    casts.flatMap(({ action: { summons } }) =>
      summons.flatMap(({ character }) => {
        const row = loaded.rows.character.get(character?.id ?? "");
        return row === undefined ? [] : (nameOfCharacter(loaded.rows, row.facts) ?? []);
      }),
    ),
  );
  const [name] = names;
  if (names.size !== 1 || name === undefined) return text;
  return text.replace(
    /^(Summons (?:a Level )?\d+ )(.+?)( for )/,
    (all, start: string, called: string, end: string) =>
      called === name || called === `${name}s` ? all : `${start}${name}${end}`,
  );
}

/** The game multiplies the slots that scale, so a value counts that reads one of them. */
export function growsWithSkill({
  slots,
  casts,
}: Pick<Spell, "slots"> & { readonly casts: readonly unknown[] }): boolean {
  const scaled = new Set(
    slots.flatMap(({ slot, scalesWithSkill }) => (scalesWithSkill ? slot : [])),
  );
  const reads = (value: unknown): boolean => {
    if (typeof value !== "object" || value === null) return false;
    const { slot, perLevel } = value as Partial<LeveledValue>;
    if (typeof slot === "number" && scaled.has(slot) && (perLevel ?? 0) !== 0) return true;
    return Object.values(value).some(reads);
  };
  return reads(casts);
}

/** Whether all that grows are points of attributes or skills, which `ModStatEffect` rounds up to the same number for everyone. */
export function isSameForAll(
  loaded: LoadedSnapshot,
  spell: Spell,
  levels: readonly number[],
): boolean {
  const { strength } = loaded.rules;
  const { start, full } = growthOf(loaded, null);
  const effects = spell.casts.flatMap(({ action }) => action.effects);
  const isRounded = ({ effect }: (typeof effects)[number]) =>
    loaded.rows.effect.get(effect.id)?.actionClasses.every((one) => one === "ModStatEffect");
  // Without the levels of the effects, nothing may be left that grows.
  const casts = spell.casts.map(({ action, ...cast }) => ({
    ...cast,
    action: { ...action, effects: action.effects.map(({ level: _, ...rest }) => rest) },
  }));
  if (effects.length === 0 || !effects.every(isRounded) || growsWithSkill({ ...spell, casts }))
    return false;
  const [weak, strong] = [
    strength.spellLevel(start) * (strength.slateBelowSkill?.() ?? 1),
    strength.spellLevel(full),
  ].map((share) =>
    effects.map(({ level }) =>
      Math.ceil(valueAt(level, scaledLevels(spell, levels, share)) - 1e-6),
    ),
  );
  return JSON.stringify(weak) === JSON.stringify(strong);
}

/** How a summoned creature spends its time, after `CharacterKillTimerController`. */
export function summonTime({ snapshot: { balance } }: LoadedSnapshot): string {
  const [idle, fight, hit] = ["Idle", "Combat", "Hit"].map((when) =>
    Math.abs(balanceNumber(balance, `RPGBalanceLegacy.killTimerAmount${when}`)),
  ) as [number, number, number];
  return (
    `The seconds of a summoned creature are those of a fight. While it doesn't attack, it stays ${rounded(fight / idle)} times as long.` +
    (hit > 0
      ? ` Each hit that it takes costs it ${hit === 1 ? "a second" : `${rounded(hit)} seconds`}.`
      : "")
  );
}

/** For whom the two ends of the ranges are. `named` is the attribute and the skill as the game calls them. */
export function growthNote(
  loaded: LoadedSnapshot,
  { attribute, skill }: { readonly attribute: string; readonly skill: string },
): string {
  const { full } = growthOf(loaded, null);
  return `The lower number is for a new character with the skill it needs, the higher one for ${attribute} ${full.attribute} and ${skill} ${full.skill}.`;
}

import type {
  LeveledRef,
  LeveledValue,
  Spell,
  SpellAction,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import { type Growth, growthBy, type GrownText, grownTo, type Scale } from "../rules/scaling.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { nameOfCharacter } from "./cast.ts";
import { grownText, isPoints, NUMBER, rounded4 } from "./growth.ts";
import { rounded } from "./text.ts";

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

const exactAt = ({ slot, base, perLevel }: LeveledValue, levels: readonly number[]) =>
  base + perLevel * (slot === null ? 0 : (levels[slot] ?? 0));
export function valueAt(value: LeveledValue, levels: readonly number[]): number {
  const exact = exactAt(value, levels);
  return value.rounded ? Math.round(exact) : exact;
}

type ByLevels = (levels: readonly number[]) => number;
/** What a number of a text can mean: as the game writes it, and as the spell does it before it rounds. */
interface Meaning {
  readonly kind: "time" | "level" | "limit" | "count" | "hit" | "amount";
  readonly written: ByLevels;
  readonly real: ByLevels;
  readonly isWhole: boolean;
  readonly least?: number;
}

function meaningsOf(loaded: LoadedSnapshot, action: SpellAction): Meaning[] {
  const found: Meaning[] = [];
  const add = (kind: Meaning["kind"], value: LeveledValue | null, own: Partial<Meaning> = {}) => {
    if (value === null) return;
    found.push({
      kind,
      written: (levels) => valueAt(value, levels),
      real: (levels) => exactAt(value, levels),
      isWhole: value.rounded,
      ...own,
    });
  };
  const { lifetime, lifetimeMultiplier, projectiles, eachProjectile } = action;
  // `SummonCharacterSpellEffect.SpawnAtLocation` multiplies the time, and the tooltip doesn't.
  add("time", lifetime, {
    real: (levels) =>
      lifetime === null
        ? 0
        : exactAt(lifetime, levels) *
          (lifetimeMultiplier === null ? 1 : exactAt(lifetimeMultiplier, levels)),
  });
  add("time", action.addedLifetime);
  // `TargetStatusEffectSpellEffect.TargetValid`
  add("limit", action.maxTargetLevel);
  for (const { level, health } of action.summons) {
    // `LevelValue.GetValue` is at least 1.
    add("level", level, { least: 1 });
    add("amount", health);
  }
  add("count", action.summonCount);
  add("amount", action.knockback);
  const divided = (value: ByLevels): ByLevels | undefined =>
    projectiles === null || eachProjectile !== false
      ? undefined
      : (levels) => value(levels) / Math.max(1, valueAt(projectiles, levels));
  const addAll = (kind: Meaning["kind"], value: ByLevels) => {
    for (const one of [divided(value), value])
      if (one) found.push({ kind, written: one, real: one, isWhole: false });
  };
  if (action.damage !== null) {
    const { damage } = action;
    addAll("hit", (levels) => valueAt(damage, levels));
  }
  for (const { effect, level, lifetime: lasts } of action.effects) {
    add("time", lasts);
    addAll("amount", (levels) => valueAt(level, levels));
    // `SpawnPrefabOnSelfEffect` rounds the level to a number of things.
    found.push({
      kind: "count",
      written: (levels) => Math.max(1, Math.round(valueAt(level, levels))),
      real: (levels) => exactAt(level, levels),
      isWhole: true,
      least: 1,
    });
    for (const { value, conversion } of loaded.rows.effect.get(effect.id)?.tooltip?.values ?? [])
      if (value !== null && /^(?:None|Absolute)$/.test(conversion))
        addAll("amount", (levels) =>
          Math.abs(valueAt({ ...value, slot: 0 }, [valueAt(level, levels)])),
        );
  }
  for (const { value } of action.tooltip?.values ?? []) add("amount", value);
  return found;
}

/** The meaning as a formula of the share that the character reaches. Null when none of the second degree fits. */
function formulaOf(
  spell: Slotted,
  levels: readonly number[],
  { real, isWhole, least }: Meaning,
  isPoint: boolean,
): Growth | null {
  const at = (share: number) => real(scaledLevels(spell, levels, share));
  const [none, one, two] = [at(0), at(1), at(2)];
  const square = (two - 2 * one + none) / 2;
  const by = [none, one - none - square, square].map(rounded4);
  while (by.length > 1 && by.at(-1) === 0) by.pop();
  const isExact = [0.2, 0.7, 2.6].every(
    (times) => Math.abs(grownTo(growthBy(by), { times, plus: 0 }) - at(times)) <= 0.01,
  );
  if (!isExact) return null;
  return growthBy(by, { least: least ?? null, round: isPoint ? "up" : isWhole ? "whole" : null });
}

/**
 * The text of a spell with a formula for each number that grows with the character. A number whose meaning isn't
 * certain stays as the game writes it, and `onUnknown` hears of it.
 */
export function castText(
  loaded: LoadedSnapshot,
  scale: Scale,
  cast: LeveledRef,
  text: string,
  onUnknown: (number: string, text: string) => void = () => {},
): GrownText {
  const spell = loaded.rows.spell.get(cast.ref.id);
  if (spell === undefined) return { text, grows: null };
  const meanings = spell.casts.flatMap(({ action }) => meaningsOf(loaded, action));
  const named = withCreature(loaded, spell, text);
  const numbers = [...named.matchAll(NUMBER)].map(({ 0: number, index: at }) => {
    const [before, after] = [named.slice(0, at), named.slice(at + number.length)];
    const only: Meaning["kind"] | null = /^ seconds?\b/i.test(after)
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
    const formulas = new Map(
      best.map((meaning) => {
        const formula = formulaOf(spell, cast.levels, meaning, isPoints(before));
        return [JSON.stringify(formula), formula] as const;
      }),
    );
    const [formula] = formulas.values();
    if (formulas.size === 1 && formula != null)
      return formula.by.length === 1 && formula.by[0] === Number(number) ? null : formula;
    if (growsWithSkill(spell)) onUnknown(number, named);
    return null;
  });
  return grownText(loaded, named, scale, numbers);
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

/** How a summoned creature spends its time, after `CharacterKillTimerController`. */
export function summonTime({ snapshot: { balance } }: LoadedSnapshot): string {
  const [idle, fight, hit] = ["Idle", "Combat", "Hit"].map((when) =>
    Math.abs(balanceNumber(balance, `RPGBalanceLegacy.killTimerAmount${when}`)),
  ) as [number, number, number];
  return (
    `The duration applies to fights. Outside of a fight, a summoned creature stays ${rounded(fight / idle)} times as long.` +
    (hit > 0
      ? ` Every hit that it takes shortens its stay by ${hit === 1 ? "a second" : `${rounded(hit)} seconds`}.`
      : "")
  );
}

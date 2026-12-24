import type { Attack, CharacterFacts, Resistance } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Appearance } from "./cast.ts";
import type { Applied, AttackRow, Form, Link } from "./document.ts";
import { listed, rounded, shownText } from "./text.ts";

/** Null for what uses an item, calls others or only shows something. */
const KINDS: Record<string, AttackRow["kind"] | null> = {
  SimpleDamageAttack: "Melee",
  SimpleProjectileAttack: "Ranged",
  RushAttack: "Charge",
  ImprovedRushAttack: "Charge",
  LeapToPointAttack: "Leap",
  TeleportAttack: "Teleport",
  AOEAttack: "Area",
  ActionListAttack: null,
  AlarmBellAttack: null,
  DodgeAttack: null,
  DrinkPotionAttack: null,
  EmoteAttack: null,
  MeleeAttack: null,
  QuickUseAttack: null,
  QuickUseRangedAttack: null,
  RangedWeaponAttack: null,
  SpawnAttack: null,
};

export interface FightContext {
  readonly loaded: LoadedSnapshot;
  readonly link: (itemId: string) => Link | null;
}

/** What someone is like at each level at which a player meets them. */
export function formsOf(context: FightContext, appearances: readonly Appearance[]): Form[] {
  const forms = new Map<string, Form>();
  for (const appearance of appearances) {
    const form = formOf(context, appearance);
    forms.set(JSON.stringify(form), form);
  }
  const all = [...forms.values()].sort((a, b) => a.level - b.level || a.health - b.health);
  return all.map((form) => {
    const same = all.filter(({ level }) => level === form.level);
    if (same.length === 1) return form;
    const differences: ((one: Form) => string)[] = [
      ({ effects }) => (effects.length === 0 ? "" : `, ${listed(effects, "and")}`),
      ({ health }) => `, ${health} health`,
      (one) => `, form ${same.indexOf(one) + 1}`,
    ];
    const read = differences.find((words) => new Set(same.map(words)).size === same.length);
    return { ...form, label: `${form.label}${read?.(form) ?? ""}` };
  });
}

function formOf({ loaded, link }: FightContext, { figure, facts, level }: Appearance): Form {
  const { rows, rules } = loaded;
  const { health, physicalThreshold, magicThreshold, damage } = rules.fighter(
    figure.characterId,
    facts,
    level,
  );
  // A tenth of a point is nothing to a player.
  const threshold = (value: number) => (Math.round(value) === 0 ? null : rounded(value));
  return {
    label: `Level ${level}`,
    level,
    // Some small animals have less than one point.
    health: health < 10 ? rounded(health) : Math.round(health),
    physicalThreshold: threshold(physicalThreshold),
    magicThreshold: threshold(magicThreshold),
    experience: facts.experienceOnKill,
    attacks: attackRows(loaded, facts, damage, level),
    resistances: facts.resistances.flatMap((resistance) => {
      const against = againstWhat(resistance, link);
      const share = rounded(resistance.amount);
      return against === null || share === 0 ? [] : [{ against, share }];
    }),
    effects: facts.effects.flatMap(
      ({ effect }) => shownText(rows.effect.get(effect.id)?.name ?? null) ?? [],
    ),
  };
}

function attackRows(
  loaded: LoadedSnapshot,
  { attacks, humanoid: isPerson }: CharacterFacts,
  damageOf: (attack: Attack) => number | null,
  level: number,
): AttackRow[] {
  const found = new Map<string, AttackRow>();
  for (const attack of attacks) {
    const { gameClass, damageType, damageForm, hits, range, canBlock, canParry } = attack;
    const kind = KINDS[gameClass];
    if (kind === undefined) throw new Error(`What does a ${gameClass} do to a player?`);
    if (kind === null) continue;
    const damage = damageOf(attack);
    const hurts = damage !== null && damage > 0;
    const applies = attack.effects.flatMap((applied): Applied[] => {
      const name = shownText(loaded.rows.effect.get(applied.effect.id)?.name ?? null);
      if (name === null) return [];
      const at = ({ base, perLevel }: { readonly base: number; readonly perLevel: number }) =>
        base + perLevel * level;
      const seconds = at(applied.lifetime);
      return [
        {
          effect: name,
          level: rounded(at(applied.level)),
          seconds: seconds < 0 ? null : rounded(seconds),
        },
      ];
    });
    // Every person of the game can leap. Only of a creature does it tell a player something.
    const isMove = !isPerson && (kind === "Leap" || kind === "Teleport");
    if (!hurts && applies.length === 0 && !isMove) continue;
    const chance = (value: number | null) => (value === null || value <= 0 ? null : rounded(value));
    const strikes = hurts ? (hits ?? 1) : null;
    const row: AttackRow = {
      kind,
      damage: hurts ? rounded(damage) : null,
      // `CharacterBodyPart.DamagePoint` multiplies only what flies.
      headDamage:
        hurts && kind === "Ranged"
          ? rounded(
              damage *
                balanceNumber(loaded.snapshot.balance, "RPGBalanceLegacy.headDamageMultiplier"),
            )
          : null,
      damageType: damageType === "Normal" ? null : shownText(damageType),
      isMagic: damageForm === "magic",
      hits: strikes === null ? null : { from: strikes, to: strikes },
      range: kind === "Melee" || range === null ? null : rounded(range),
      canBlock: canBlock === true,
      canParry: canParry === true,
      pierceChance: chance(attack.pierceChance),
      stunChance: chance(attack.stunChance),
      applies,
    };
    const key = JSON.stringify({ ...row, hits: null, range: null });
    const known = found.get(key);
    found.set(key, known === undefined ? row : merged(known, row));
  }
  return [...found.values()].sort((a, b) => (b.damage ?? 0) - (a.damage ?? 0));
}

function merged(a: AttackRow, b: AttackRow): AttackRow {
  return {
    ...a,
    hits:
      a.hits === null || b.hits === null
        ? null
        : { from: Math.min(a.hits.from, b.hits.from), to: Math.max(a.hits.to, b.hits.to) },
    range: a.range === null || b.range === null ? null : Math.max(a.range, b.range),
  };
}

/** Null when it only concerns items that the site doesn't have. */
function againstWhat(
  { damageType, damageForm, origin, onlyAgainst }: Resistance,
  link: FightContext["link"],
): string | null {
  if (onlyAgainst !== null) {
    const names = onlyAgainst.only.flatMap(({ id }) => link(id)?.name ?? []);
    return names.length === 0 ? null : listed([...new Set(names)], "and");
  }
  const word = shownText(damageType ?? damageForm ?? origin);
  return word === null ? "All damage" : word.charAt(0).toUpperCase() + word.slice(1);
}

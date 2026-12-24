import type {
  Attack,
  CharacterFacts,
  Effect,
  Resistance,
  WakingBlow,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Appearance } from "./cast.ts";
import type { AttackEffect, AttackRow, Form, Link } from "./document.ts";
import { listed, percent, rounded, shownText } from "./text.ts";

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
    const { figure, facts, level } = appearance;
    const form = formAt(context, figure.characterId, facts, level);
    forms.set(JSON.stringify(form), form);
  }
  const all = [...forms.values()].sort((a, b) => a.level - b.level || a.health - b.health);
  return all.map((form) => {
    const same = all.filter(({ level }) => level === form.level);
    return same.length === 1 ? form : { ...form, label: `${form.label}, ${toldApart(form, same)}` };
  });
}

/** What a player can tell a form apart by, the easiest to notice first. */
const TRAITS: readonly ((form: Form) => string)[] = [
  ({ effects }) => (effects.length === 0 ? "without an effect" : listed(effects, "and")),
  ({ attacks }) => {
    const kinds = [...new Set(attacks.map(({ kind }) => ATTACK_WORDS[kind]))];
    return kinds.length === 0 ? "fights with weapons" : `attacks with ${listed(kinds, "and")}`;
  },
  ({ health }) => `${health} health`,
  ({ attacks }) => `up to ${Math.max(0, ...attacks.map(({ damage }) => damage ?? 0))} damage`,
  ({ physicalThreshold, magicThreshold }) =>
    `armor ${physicalThreshold ?? 0} against weapons and ${magicThreshold ?? 0} against magic`,
  ({ resistances }) =>
    resistances.length === 0
      ? "no resistances"
      : listed(
          resistances.map(({ against, share }) => `${percent(share)} ${against} resistance`),
          "and",
        ),
  ({ experience }) => `gives ${experience} experience`,
  ({ attacks }) =>
    listed(
      attacks.map(
        ({ kind, damage, hits }) =>
          `${ATTACK_WORDS[kind]}${damage === null ? "" : ` for ${damage}`}${hits === null || hits.to === 1 ? "" : ` up to ${hits.to} times`}`,
      ),
      "and",
    ),
];

const ATTACK_WORDS: Record<AttackRow["kind"], string> = {
  Melee: "strikes",
  Ranged: "shots",
  Charge: "charges",
  Leap: "leaps",
  Teleport: "teleports",
  Area: "bursts",
  Waking: "a blow on waking",
};

function toldApart(form: Form, same: readonly Form[]): string {
  const groupsBy = (traits: typeof TRAITS) =>
    new Set(same.map((one) => traits.map((read) => read(one)).join("\n"))).size;
  // Each further trait has to split the forms further.
  const telling = TRAITS.reduce<typeof TRAITS>((kept, read) => {
    const more = [...kept, read];
    return groupsBy(more) > groupsBy(kept) ? more : kept;
  }, []);
  return telling.map((read) => read(form)).join(", ");
}

/** What a character is like at one level, whoever brings it into the world. */
export function formAt(
  { loaded, link }: FightContext,
  characterId: string,
  facts: CharacterFacts,
  level: number,
): Form {
  const { rows, rules } = loaded;
  const { health, physicalThreshold, magicThreshold, damage, wakingDamage } = rules.fighter(
    characterId,
    facts,
    level,
  );
  // A tenth of a point is nothing to a player.
  const threshold = (value: number) => (Math.round(value) === 0 ? null : rounded(value));
  return {
    label: `Level ${level}`,
    level,
    health: Math.max(1, Math.round(health)),
    physicalThreshold: threshold(physicalThreshold),
    magicThreshold: threshold(magicThreshold),
    experience: facts.experienceOnKill,
    attacks: [
      ...attackRows(loaded, facts, damage, level),
      ...wakingRow(loaded, facts.wakingBlow, wakingDamage, level),
    ].sort((a, b) => (b.damage ?? 0) - (a.damage ?? 0)),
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
    const applies = appliedBy(loaded, attack.effects, level);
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
  return [...found.values()];
}

/** Nobody can block it, because it is no attack. */
function wakingRow(
  loaded: LoadedSnapshot,
  blow: WakingBlow | null,
  damage: number | null,
  level: number,
): AttackRow[] {
  if (blow === null) return [];
  const hurts = damage !== null && damage > 0;
  const applies = appliedBy(loaded, blow.effects, level);
  if (!hurts && applies.length === 0) return [];
  return [
    {
      kind: "Waking",
      damage: hurts ? rounded(damage) : null,
      headDamage: null,
      damageType: null,
      isMagic: blow.damageForm === "magic",
      hits: hurts ? { from: 1, to: 1 } : null,
      range: rounded(blow.radius),
      canBlock: false,
      canParry: false,
      pierceChance: null,
      stunChance: null,
      applies,
    },
  ];
}

function appliedBy(
  { rows }: LoadedSnapshot,
  effects: Attack["effects"],
  level: number,
): AttackEffect[] {
  const at = ({ base, perLevel }: { readonly base: number; readonly perLevel: number }) =>
    base + perLevel * level;
  return effects.flatMap((applied): AttackEffect[] => {
    const row = rows.effect.get(applied.effect.id);
    const name = shownText(row?.name ?? null);
    if (row === undefined || name === null) return [];
    const seconds = at(applied.lifetime);
    return [
      {
        effect: name,
        level: rounded(at(applied.level)),
        seconds: seconds < 0 ? null : rounded(seconds),
        helps: raisesStats(row, at(applied.level)),
      },
    ];
  });
}

/** By the numbers of the effect, because the game doesn't export whom an attack is for. */
function raisesStats({ actionClasses, tooltip }: Effect, level: number): boolean | null {
  if (actionClasses.length === 0 || actionClasses.some((action) => action !== "ModStatEffect"))
    return false;
  const numbers = (tooltip.values ?? []).flatMap(({ member, value }) =>
    member === "ModStatEffect.modification" && value !== null
      ? value.base + value.perLevel * level
      : [],
  );
  return numbers.length === 0 ? null : numbers.every((number) => number > 0);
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

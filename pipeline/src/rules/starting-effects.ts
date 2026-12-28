import type { AppliedEffect, Attack } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";

// What the effects do that someone has from the start. `LocalNPCSpawner` adds those of its override to those of the
// character, and `NonPlayerCharacter.InitializePrebuiltStatusEffects` applies them all. None of them changes the health,
// because `CharacterStatsController.CalculateRangeStats` takes `StaticValue`, which leaves effects out.
//
// The export lacks three members that decide here: the direction of an effect on damage, the pattern of the name and
// whom the attack of a creature strengthens. The tables below hold them by id, from the files of both games. Compare them
// again before `strength.ts` accepts a new build.

export const WEAKENED = "fbf55c2110c8bb24e90b465b84a1b85b.11400000";
export const ENFORCED = "9c3a03fe726df814f9ed285a3dc7de7a.11400000";
/** What is left of a hit that the bearer deals, by the level of the effect. */
type Dealt = (level: number) => number;

/** Null for those that leave the hits of the bearer as they are, because they change what the bearer takes or its speed. */
const DEALT: Readonly<Record<string, Dealt | null>> = {
  [WEAKENED]: (level) => 1 - 0.01 * level,
  // Its tooltip promises a resistance, but `isIncomingDamage` is off, so it takes from what the bearer deals.
  [ENFORCED]: () => 0.7,
  // Wet Weakness
  "a8f337b81e9037a44881f71a10202f48.11400000": null,
  // Mystic Fortified
  "2b765a8a221185f4d88f459e6be2ee92.11400000": null,
  // Ghost
  "859ff5cac9b568e4199442b6fce56d9f.11400000": null,
  // Swift
  "26981fa503791814bb2b035cf3c6b5ff.11400000": null,
};

/** 1.5 times the Shock damage that the bearer deals. */
export const ELECTRIFIED = "631cd85b419245342b5990191da02726.11400000";
const SHOCK = "Shock";

/** The kinds of effects that change no number of a hit. */
const APART: ReadonlySet<string> = new Set([
  "DamageTypeResistEffect",
  "DestroyOnDeathEffect",
  "DialogModEffect",
  "MaterialOverrideEffect",
  "SpawnPostProcessEffect",
  // Does something of its own after a hit
  "TriggerOnDamageEffect",
  "VoiceFilterEffect",
]);

/**
 * What is left of the hits of someone with these effects. An effect that no rule explains stops the publication,
 * because every number of the page could be wrong.
 */
export function dealtWith(
  { rows, rules }: Pick<LoadedSnapshot, "rows" | "rules">,
  effects: readonly AppliedEffect[],
): (attack: Pick<Attack, "damageType">) => number {
  const shares = strongest(effects).map(({ effect: { id }, level, lifetime }) => {
    const effect = rows.effect.get(id);
    if (effect === undefined) throw new Error(`There is no effect ${id}.`);
    const refuse = (why: string) => new Error(`Someone starts with "${effect.name ?? id}" (${id}). ${why}`); // prettier-ignore
    if (id === ELECTRIFIED)
      return ({ damageType }: Pick<Attack, "damageType">) => (damageType === SHOCK ? 1.5 : 1);
    const dealt = DEALT[id];
    if (dealt === null) return () => 1;
    if (dealt !== undefined) {
      if (lifetime >= 0)
        throw refuse("It ends, and no page says when a hit gets stronger or weaker.");
      return () => dealt(level);
    }
    for (const kind of effect.actionClasses)
      if (kind !== "ModStatEffect" && !APART.has(kind))
        throw refuse(`Nobody has read what its ${kind} does to a hit.`);
    if (effect.statChanges.some(({ stat }) => rules.strength.hitsFollow.includes(stat.id)))
      throw refuse("It changes an attribute that the damage of a creature follows.");
    return () => 1;
  });
  return (attack) => shares.reduce((left, share) => left * share(attack), 1);
}

/** `StatusEffectUtil.ApplyEffectInstance`: of the same effect, only the strongest works. */
function strongest(effects: readonly AppliedEffect[]): AppliedEffect[] {
  return [...Map.groupBy(effects, ({ effect }) => effect.id).values()].map((same) => {
    const odd = same.find(({ stacking }) => stacking.type !== "RefillLifetime");
    if (same.length > 1 && odd !== undefined)
      throw new Error(`Someone starts with the effect ${odd.effect.id} twice, and it stacks by ${odd.stacking.type}.`); // prettier-ignore
    return same.reduce((best, one) => (one.level > best.level ? one : best));
  });
}

/** What stands before a name, by `StatusEffectData.characterNameModifier`. */
const PREFIXES: Readonly<Record<string, string>> = {
  "26981fa503791814bb2b035cf3c6b5ff.11400000": "Swift",
  "2b765a8a221185f4d88f459e6be2ee92.11400000": "Mystic Fortified",
  "558cbb2eb71d2cf46af0b57bc3aa9df1.11400000": "Enraged",
  [ELECTRIFIED]: "Electrified",
  "78c971f6f7d98e342ae594f476aaa44f.11400000": "Diseased",
  "7d998a690021dd64aa3d7dedacac10e2.11400000": "Shrouded",
  [ENFORCED]: "Enforced",
  "a2c12b5c453a356488e10bd6843772ca.11400000": "Diseased",
  "afd93fcff5f144b43b21dd7d93a2c409.11400000": "Burning",
  "e82f648342400924ba079cd7f4cbd810.11400000": "Strengthened",
};

/** The name above the health of someone with these effects, as `CharacterBase.GetVisualName` builds it. */
export const nameWith = (name: string, effects: readonly AppliedEffect[]): string =>
  effects.reduce((long, { effect }) => {
    const prefix = PREFIXES[effect.id];
    return prefix === undefined ? long : `${prefix} ${long}`;
  }, name);

/** The only entry of `AOEAttack.characterDataFilter`, by the name of the attack. */
export const STRENGTHENED: Readonly<Record<string, string>> = {
  attack_lyken_embolden: "213cf797227b56647adda912b55a19f9.11400000",
};

/**
 * Whether an attack that strengthens others is for someone of this kind. `AOEAttack.PassesFilter` asks each of them,
 * also the attacker, and `AOEAttack.GetCost` never lets a creature start the attack while nobody is near it whom it is for.
 */
export function strengthens({ character }: RowIndex, attackName: string, characterId: string) {
  const kind = STRENGTHENED[attackName];
  if (kind === undefined) throw new Error(`Nobody has read whom ${attackName} strengthens.`);
  for (
    let id: string | undefined = characterId;
    id !== undefined;
    id = character.get(id)?.parent?.id
  )
    if (id === kind) return true;
  return false;
}

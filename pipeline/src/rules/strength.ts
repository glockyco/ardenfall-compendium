import type { Balance, Build } from "../../../contract/generated/snapshot.ts";
import {
  DEMO_PRODUCT_NAME,
  fingerprint,
  PRODUCT_NAME,
  type ReleasedBuild,
} from "../snapshot/identity.ts";
import { balanceNumber, balanceRange } from "./checks.ts";

/** What a character has learned, as far as one item asks for it. */
export interface Learned {
  readonly attribute: number;
  readonly skill: number;
}

/** What armor, spells and slates do in a game. The games calculate each of them in their own way. */
export interface StrengthRules {
  /** What is left of a hit. The rating is that of all worn pieces together. */
  readonly damageAfterArmor: (damage: number, rating: number) => number;
  /**
   * `share` when a stronger hit loses a smaller part, and `points` when each hit loses the rating. The rating is
   * what `damageAfterArmor` takes, so the words of a page follow from this.
   */
  readonly armorTakes: "share" | "points";
  /** The part of a hit that gets through any armor. */
  readonly leastDamage: () => number;
  /** The level of a spell as a multiple of the one that its item has. */
  readonly spellLevel: (learned: Learned) => number;
  /** With this, nothing makes a spell stronger. */
  readonly strongest: () => Learned;
  /** What is left of the level of a slate below the skill that it asks for. Null when it can't be cast then. */
  readonly slateBelowSkill: (() => number) | null;
  /** What a shot of `SimpleProjectileAttack` does to a head, as a multiple. Null when it does no more than elsewhere. */
  readonly headshotOnPlayer: (() => number) | null;
  /** What is left of the health of a creature that a spell calls. */
  readonly summonedHealth: number;
  /** What a hit of a summoned creature does to another character, as a multiple of one on a player. Null when nobody knows. */
  readonly summonedDamage: (isProjectile: boolean) => number | null;
}

/** `Mathf.Lerp` of `StatCalculations` stops at this attribute, also where a character can have more. */
const FULL_ATTRIBUTE = 10;

const between = ([low, high]: readonly [number, number], share: number) =>
  low + (high - low) * Math.min(Math.max(share, 0), 1);

function rulesFrom(
  balance: Balance,
  own: Pick<
    StrengthRules,
    "armorTakes" | "slateBelowSkill" | "headshotOnPlayer" | "summonedHealth" | "summonedDamage"
  > & {
    /** What armor would leave of a hit without the part that always gets through. */
    readonly leaves: (damage: number, rating: number) => number;
    /** What the shares of the attribute and the skill make together. */
    readonly together: (attribute: number, skill: number) => number;
  },
): StrengthRules {
  const { leaves, together, ...rules } = own;
  const leastDamage = () => balanceNumber(balance, "RPGBalance.maxDamageThresholdMult");
  const cap = () => balanceNumber(balance, "RPGBalance.skillLevelCap");
  const spellLevel = ({ attribute, skill }: Learned) =>
    together(
      between(balanceRange(balance, "RPGBalance.spellLevelAttrMult"), attribute / FULL_ATTRIBUTE),
      between(balanceRange(balance, "RPGBalance.spellLevelSkillMult"), skill / cap()),
    );
  return {
    ...rules,
    leastDamage,
    damageAfterArmor: (damage, rating) =>
      rating <= 0 ? damage : Math.max(leaves(damage, rating), damage * leastDamage()),
    spellLevel,
    strongest: () => ({ attribute: FULL_ATTRIBUTE, skill: cap() }),
  };
}

/** `CharacterAIUtility.DamageTarget`, when one character hits another. */
const betweenCharacters = (balance: Balance) =>
  balanceNumber(balance, "RPGBalance.simpleDamageNpcVsNpcMult");

const POTION = "RPGBalance.potionLevelSkillMult";
/** What this Alchemy makes of the strength of a potion, by `StatCalculations.CalculatePotionLevelMult`. */
export const potionShare = (balance: Balance, alchemy: number) =>
  between(
    balanceRange(balance, POTION),
    alchemy / balanceNumber(balance, "RPGBalance.skillLevelCap"),
  );

/** The first Alchemy with which a potion does what its text says. */
export function fullAlchemy(balance: Balance): number {
  const [low, high] = balanceRange(balance, POTION);
  const alchemy = ((1 - low) / (high - low)) * balanceNumber(balance, "RPGBalance.skillLevelCap");
  // The numbers of the game have only a few digits.
  return Math.ceil(Number(alchemy.toFixed(3)));
}

/** The full game. */
function fullGame(balance: Balance): StrengthRules {
  return rulesFrom(balance, {
    // `StatCalculations.CalculateArmorDamageMult`
    leaves: (damage, rating) => (damage * damage) / (damage + rating),
    armorTakes: "share",
    // `StatCalculations.CalculateSpellLevelMult`
    together: (attribute, skill) => attribute + skill,
    // `SlateSpellItem.TriggerQuickUse` shows a message instead.
    slateBelowSkill: null,
    // `SimpleProjectileAttack` hits the character, and only `CharacterBodyPart` knows a head. Arrows hit that one.
    headshotOnPlayer: null,
    // `TemporaryCompanionEffect` changes neither.
    summonedHealth: 1,
    summonedDamage: () => betweenCharacters(balance),
  });
}

function demo(balance: Balance): StrengthRules {
  return rulesFrom(balance, {
    // `CharacterStatsController.CalculateDamage`
    leaves: (damage, rating) => damage - rating,
    armorTakes: "points",
    // `StatCalculations.CalculateSpellLevel`
    together: (attribute, skill) => attribute * skill,
    // `SlateSpellItem.GetSpellLevelMultiplier`, without a check in `TriggerQuickUse`
    slateBelowSkill: () => balanceNumber(balance, "RPGBalance.spellLevelMinimumSkillMultiplier"),
    // `SimpleProjectileAttack` hits a `CharacterBodyPart`. Played: a shot of a Kimashi did 56 and 112.
    headshotOnPlayer: () => balanceNumber(balance, "RPGBalanceLegacy.headDamageMultiplier"),
    // The export lacks the factors of `TemporaryCompanionEffect` in the effect "Summoned" (0.5 for health, 8 for
    // damage) and of `SummonCharacterSpellEffect` in the summoning spells (1 and 0.5).
    summonedHealth: 0.5,
    // By the code, a projectile hits a `CharacterBodyPart` and skips `betweenCharacters`. Nobody has measured it.
    summonedDamage: (isProjectile) => (isProjectile ? null : 8 * 0.5 * betweenCharacters(balance)),
  });
}

/**
 * The rules of each game, with the builds in whose code somebody has read them, as `fingerprint` computes them.
 * After an update, compare the named methods of the old and the new build, also those in standings.ts and crimes.ts,
 * before you add the new one.
 */
const GAMES: Readonly<
  Record<string, { rules: (balance: Balance) => StrengthRules; builds: readonly string[] }>
> = {
  [PRODUCT_NAME]: {
    rules: fullGame,
    builds: ["f0bdff6099a042b9cb202541ea8be8691944d0e954ce67a8a370f076c9a0952f"],
  },
  [DEMO_PRODUCT_NAME]: {
    rules: demo,
    builds: ["60bc58f2b6ab7f90ab5c7b704bb886bd68bd57b98c66d1da784ccfc6d86ac662"],
  },
};

export function strengthRules(
  { productName }: Pick<Build, "productName">,
  balance: Balance,
): StrengthRules {
  const game = GAMES[productName];
  if (game === undefined) throw new Error(`Nobody has read the rules of "${productName}" yet.`);
  return game.rules(balance);
}

/** Why the pages of a build can't be written, or null when they can. */
export function rulesRefusal(build: ReleasedBuild): string | null {
  const offered = fingerprint(build);
  return GAMES[build.productName]?.builds.includes(offered) === true
    ? null
    : `Nobody has compared the rules in strength.ts, standings.ts and crimes.ts with "${build.productName}" ${build.gameVersion}. ` +
        `Read the methods that they name in that build, then add ${offered}.`;
}

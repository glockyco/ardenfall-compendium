import type { Balance, Build } from "../../../contract/generated/snapshot.ts";
import {
  DEMO_PRODUCT_NAME,
  fingerprint,
  PRODUCT_NAME,
  type ReleasedBuild,
} from "../snapshot/identity.ts";
import { balanceNumber, balanceRange } from "./checks.ts";
import type { Curve, CurveName } from "./scaling.ts";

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
  /** What an attribute and a skill make of the numbers of an item. Null for what the game doesn't have. */
  readonly curve: (name: CurveName) => Curve | null;
  /** The attribute that the enchantments of bows, arrows and throwing weapons follow, by its id in the code. */
  readonly rangedEnchantments: string;
  /** The ids of the attributes that the hits of a creature follow, as in `CharacterAIUtility.CalculateSimpleDamage`. */
  readonly hitsFollow: readonly string[];
  /** What a shot of `SimpleProjectileAttack` does to a head, as a multiple. Null when it does no more than elsewhere. */
  readonly headshotOnPlayer: (() => number) | null;
  /** Sentences of tooltips whose number the page takes from the game although it says nothing true, with the reason. */
  readonly unscaled: readonly { readonly about: RegExp; readonly reason: string }[];
  /** What is left of the health of a creature that a spell calls. */
  readonly summonedHealth: number;
  /** What a hit of a summoned creature does to another character, as a multiple of one on a player. Null when nobody knows. */
  readonly summonedDamage: (isProjectile: boolean) => number | null;
}

/**
 * The names in the balance for each curve: `<range>AttrMult` and `<range>SkillMult`, and what is left below the skill
 * of the item. Armor and potions ask for no attribute.
 */
const NAMES: Readonly<Record<CurveName, { range: string; tooLow: string; hasAttribute: boolean }>> =
  {
    melee: { range: "meleeDamage", tooLow: "meleeDamage", hasAttribute: true },
    bow: { range: "bowDamage", tooLow: "bowDamage", hasAttribute: true },
    thrown: { range: "throwingDamage", tooLow: "throwingDamage", hasAttribute: true },
    armor: { range: "armorRating", tooLow: "armorRating", hasAttribute: false },
    magicArmor: { range: "armorMagicRating", tooLow: "armorMagicRating", hasAttribute: false },
    potion: { range: "potionLevel", tooLow: "potionLevel", hasAttribute: false },
    slate: { range: "spellLevel", tooLow: "spellLevel", hasAttribute: true },
    spell: { range: "spellLevel", tooLow: "spellLevel", hasAttribute: true },
    enchantment: { range: "enchantmentLevel", tooLow: "itemEnchantment", hasAttribute: true },
  };

function rulesFrom(
  balance: Balance,
  own: Pick<
    StrengthRules,
    | "armorTakes"
    | "rangedEnchantments"
    | "hitsFollow"
    | "headshotOnPlayer"
    | "summonedHealth"
    | "summonedDamage"
    | "unscaled"
  > & {
    /** What armor would leave of a hit without the part that always gets through. */
    readonly leaves: (damage: number, rating: number) => number;
    /** What the shares of the attribute and the skill make together. Bows can be an exception. */
    readonly together: Curve["together"];
    readonly bow: Curve["together"];
    /** Whether a slate can be cast without the skill that it asks for. */
    readonly castsEverySlate: boolean;
    /** Whether armor takes something off magic too. */
    readonly hasMagicArmor: boolean;
  },
): StrengthRules {
  const { leaves, together, bow, castsEverySlate, hasMagicArmor, ...rules } = own;
  const leastDamage = () => balanceNumber(balance, "RPGBalance.maxDamageThresholdMult");
  const curve = (name: CurveName): Curve | null => {
    if (name === "magicArmor" && !hasMagicArmor) return null;
    const { range, tooLow, hasAttribute } = NAMES[name];
    return {
      attribute: hasAttribute ? balanceRange(balance, `RPGBalance.${range}AttrMult`) : null,
      skill: balanceRange(balance, `RPGBalance.${range}SkillMult`),
      together: name === "bow" ? bow : together,
      tooLow:
        name === "slate" && !castsEverySlate
          ? null
          : balanceNumber(balance, `RPGBalance.${tooLow}MinimumSkillMultiplier`),
    };
  };
  return {
    ...rules,
    leastDamage,
    damageAfterArmor: (damage, rating) =>
      rating <= 0 ? damage : Math.max(leaves(damage, rating), damage * leastDamage()),
    curve,
  };
}

/** `CharacterAIUtility.DamageTarget`, when one character hits another. */
const betweenCharacters = (balance: Balance) =>
  balanceNumber(balance, "RPGBalance.simpleDamageNpcVsNpcMult");

/** The full game. */
function fullGame(balance: Balance): StrengthRules {
  return rulesFrom(balance, {
    // `StatCalculations.CalculateArmorDamageMult`
    leaves: (damage, rating) => (damage * damage) / (damage + rating),
    armorTakes: "share",
    // Every `Calculate...` of `StatCalculations`
    together: "plus",
    bow: "plus",
    // `SlateSpellItem.TriggerQuickUse` shows a message instead.
    castsEverySlate: false,
    hasMagicArmor: true,
    rangedEnchantments: "perception",
    // Each creature has a number of its own.
    hitsFollow: [],
    // `SimpleProjectileAttack` hits the character, and only `CharacterBodyPart` knows a head. Arrows hit that one.
    headshotOnPlayer: null,
    unscaled: [],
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
    // Every `Calculate...` of `StatCalculations` but `CalculateBowDamage`
    together: "times",
    bow: "bow",
    // `TriggerQuickUse` of `SlateSpellItem` checks nothing.
    castsEverySlate: true,
    hasMagicArmor: false,
    // `BowItem.ItemAttributeId`, although the damage of a bow follows the strength
    rangedEnchantments: "agility",
    hitsFollow: ["att_strength", "att_intelligence"],
    // `SimpleProjectileAttack` hits a `CharacterBodyPart`. Played: a shot of a Kimashi did 56 and 112.
    headshotOnPlayer: () => balanceNumber(balance, "RPGBalanceLegacy.headDamageMultiplier"),
    unscaled: [
      {
        about: /^\+\d+% Incoming Elemental Damage\b/,
        reason:
          "The tooltip rounds the factor down to a whole one, so it says 100% for every character. In the game's files, " +
          "the effect has a factor for each of three kinds of damage, and only the first is 1 + 0.01 for each level. " +
          "The two others are 1 + 1 for each level, and all of them take points off a hit. Nobody has measured it.",
      },
    ],
    // The export lacks the factors of `TemporaryCompanionEffect` in the effect "Summoned" (0.5 for health, 8 for
    // damage) and of `SummonCharacterSpellEffect` in the summoning spells (1 and 0.5).
    summonedHealth: 0.5,
    // By the code, a projectile hits a `CharacterBodyPart` and skips `betweenCharacters`. Nobody has measured it.
    summonedDamage: (isProjectile) => (isProjectile ? null : 8 * 0.5 * betweenCharacters(balance)),
  });
}

/**
 * The rules of each game, with the builds in whose code somebody has read them, as `fingerprint` computes them.
 * After an update, compare the named methods of the old and the new build, also those in standings.ts, crimes.ts and
 * starting-effects.ts, before you add the new one.
 */
const GAMES: Readonly<
  Record<string, { rules: (balance: Balance) => StrengthRules; builds: readonly string[] }>
> = {
  [PRODUCT_NAME]: {
    rules: fullGame,
    builds: [
      "f0bdff6099a042b9cb202541ea8be8691944d0e954ce67a8a370f076c9a0952f",
      "bbc1a698c27c72bf3abdc65a3dd5b4c66136e2e768f6f4ce94f6f3f4c195a0a6",
    ],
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
    : `Nobody has compared the rules in strength.ts, standings.ts, crimes.ts and starting-effects.ts with "${build.productName}" ${build.gameVersion}. ` +
        `Read the methods that they name in that build, then add ${offered}.`;
}

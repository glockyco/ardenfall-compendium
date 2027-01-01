import type { Balance } from "../../../contract/generated/snapshot.ts";
import { fingerprint, type ReleasedBuild } from "../snapshot/identity.ts";
import { balanceNumber, balanceRange } from "./checks.ts";
import type { Curve, CurveName } from "./scaling.ts";

/** What armor, spells and slates do. */
export interface StrengthRules {
  /** What is left of a hit. The rating is that of all worn pieces together. */
  readonly damageAfterArmor: (damage: number, rating: number) => number;
  /** The part of a hit that gets through any armor. */
  readonly leastDamage: () => number;
  /** What an attribute and a skill make of the numbers of an item. */
  readonly curve: (name: CurveName) => Curve;
  /** What a hit of a summoned creature does to another character, as a multiple of one on a player. */
  readonly summonedDamage: () => number;
}

/** The attribute that the enchantments of bows, arrows and throwing weapons follow, by its id in the code. */
export const RANGED_ENCHANTMENTS = "perception";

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

export function strengthRules(balance: Balance): StrengthRules {
  const leastDamage = () => balanceNumber(balance, "RPGBalance.maxDamageThresholdMult");
  return {
    leastDamage,
    // `StatCalculations.CalculateArmorDamageMult`
    damageAfterArmor: (damage, rating) =>
      rating <= 0
        ? damage
        : Math.max((damage * damage) / (damage + rating), damage * leastDamage()),
    curve: (name) => {
      const { range, tooLow, hasAttribute } = NAMES[name];
      return {
        attribute: hasAttribute ? balanceRange(balance, `RPGBalance.${range}AttrMult`) : null,
        skill: balanceRange(balance, `RPGBalance.${range}SkillMult`),
        // Every `Calculate...` of `StatCalculations`
        tooLow:
          // `SlateSpellItem.TriggerQuickUse` shows a message instead.
          name === "slate"
            ? null
            : balanceNumber(balance, `RPGBalance.${tooLow}MinimumSkillMultiplier`),
      };
    },
    // `CharacterAIUtility.DamageTarget`, when one character hits another. `TemporaryCompanionEffect` changes nothing.
    summonedDamage: () => balanceNumber(balance, "RPGBalance.simpleDamageNpcVsNpcMult"),
  };
}

/**
 * The builds in whose code somebody has read the rules, as `fingerprint` computes them. After an update, compare the
 * named methods of the old and the new build, also those in standings.ts, crimes.ts and starting-effects.ts, and the values in unexported.ts, before you
 * add the new one.
 */
const READ_BUILDS: readonly string[] = [
  "f0bdff6099a042b9cb202541ea8be8691944d0e954ce67a8a370f076c9a0952f",
  "bbc1a698c27c72bf3abdc65a3dd5b4c66136e2e768f6f4ce94f6f3f4c195a0a6",
];

/** Why the pages of a build can't be written, or null when they can. */
export function rulesRefusal(build: ReleasedBuild): string | null {
  const offered = fingerprint(build);
  return READ_BUILDS.includes(offered)
    ? null
    : `Nobody has compared the rules in strength.ts, standings.ts, crimes.ts, starting-effects.ts and unexported.ts with "${build.productName}" ${build.gameVersion}. ` +
        `Read the methods and the values that they name in that build, then add ${offered}.`;
}

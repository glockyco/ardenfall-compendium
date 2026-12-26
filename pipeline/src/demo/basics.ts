import type { Balance } from "../../../contract/generated/snapshot.ts";
import type { BasicsDocument } from "../publish/document.ts";
import { balanceNumber, balanceRange } from "../rules/checks.ts";
import { newCharacter } from "../rules/prices.ts";
import { fullAlchemy, potionShare } from "../rules/strength.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

/** An example of armor that a player of the Demo can wear, and of hits against it. */
const RATING = 20;
const HITS = [10, 20, 30, 60];
/** Between a new character and the best one. */
const TRAINED = { attribute: 7, skill: 50 };
/** The levels that a player reaches in the Demo. */
const LEVELS = [1, 2, 3, 4];

const grown = (balance: Balance, name: string, share: number) => {
  const [low, high] = balanceRange(balance, `RPGBalance.${name}`);
  return low + (high - low) * share;
};
const whole = (share: number) => Math.round(share * 100);

/** The numbers on the page about the rules of the Demo, by the formulas of its `StatCalculations`. */
export function basicsOf({ snapshot: { balance }, rules }: LoadedSnapshot): BasicsDocument {
  const number = (name: string) => balanceNumber(balance, `RPGBalance.${name}`);
  const old = (name: string) => balanceNumber(balance, `RPGBalanceLegacy.${name}`);
  /** The same number under several names, because the game has one for each kind of item. */
  const same = (...names: string[]) => {
    const [first, ...others] = names.map(number);
    if (first === undefined || others.some((other) => other !== first))
      throw new Error(`The page has one number for ${names.join(", ")}, and they differ.`);
    return first;
  };
  const { strength } = rules;
  const start = newCharacter(balance);
  const { attribute, skill } = strength.strongest();
  const of = (name: string, points: number) => grown(balance, `${name}SkillMult`, points / skill);
  const by = (name: string, points: number) =>
    grown(balance, `${name}AttrMult`, points / attribute);
  const learned = [{ attribute: start.charisma, skill: start.speech }, TRAINED, { attribute, skill }]; // prettier-ignore
  const endurance = [start.charisma, attribute];
  return {
    headshot: old("headDamageMultiplier"),
    armor: {
      rating: RATING,
      least: whole(strength.leastDamage()),
      hits: HITS.map((hit) => ({ hit, left: strength.damageAfterArmor(hit, RATING) })),
    },
    bounties: {
      theftTimes: same("stealItemCrimeMod.bounty.multiplier", "ownedStealItemCrimeMod.bounty.multiplier"), // prettier-ignore
      theftLeast: same("stealItemCrimeMod.bounty.minimum", "ownedStealItemCrimeMod.bounty.minimum"),
      lock: same("lockpickOwnedCrimeMod.bounty", "lockpickNotOwnedCrimeMod.bounty"),
      assault: same("damageCrimeMod.bounty", "weakDamageCrimeMod.bounty", "seeDamageCrimeMod.bounty"), // prettier-ignore
      kill: number("seeKillCrimeMod.bounty"),
    },
    guards: {
      stopAt: number("guardApprehendBounty"),
      // `SendToPrisonNode`
      bountyForDay: old("bountyMinPrisonTime") / old("bountyPrisonTime"),
    },
    strengths: learned.map(({ attribute: points, skill: level }) => ({
      attribute: points,
      skill: level,
      melee: whole(by("meleeDamage", points) * of("meleeDamage", level)),
      thrown: whole(by("throwingDamage", points) * of("throwingDamage", level)),
      // `CalculateBowDamage` adds the share of the skill, which is at most 1, instead of multiplying with it.
      bow: whole(by("bowDamage", points)),
      armor: whole(of("armorRating", level)),
      potion: whole(potionShare(balance, level)),
      spell: whole(strength.spellLevel({ attribute: points, skill: level })),
    })),
    // `MerchantController.TryRefill`
    merchantDays: old("merchantGoldRefillDays"),
    fullAlchemy: fullAlchemy(balance),
    belowSkill: {
      item: whole(same("meleeDamageMinimumSkillMultiplier", "bowDamageMinimumSkillMultiplier", "throwingDamageMinimumSkillMultiplier", "armorRatingMinimumSkillMultiplier", "spellLevelMinimumSkillMultiplier")), // prettier-ignore
      enchantments: whole(number("itemEnchantmentMinimumSkillMultiplier")),
    },
    broken: {
      item: whole(same("meleeDamageNoDurabilityMultiplier", "bowDamageNoDurabilityMultiplier", "armorRatingNoDurabilityMultiplier", "spellLevelNoDurabilityMultiplier")), // prettier-ignore
      enchantments: whole(number("itemEnchantmentNoDurabilityMultiplier")),
    },
    levels: LEVELS.map((level) => ({
      level,
      // `CalculateExperienceRequirement`
      xp: Math.ceil(number("experienceRequirementAdd") + number("experienceRequirementMult") * level ** number("experienceRequirementExp")), // prettier-ignore
    })),
    carries: endurance.map((points) => ({
      endurance: points,
      // `CalculateMaxCarryWeight` at level 1
      weight: Math.ceil(
        number("carryWeightAdd") +
          number("carryWeightAddPerLvl") *
            (1 + (points / attribute - 1) * number("carryWeightAttrScale")) +
          number("carryWeightAttrMult") * points,
      ),
    })),
  };
}

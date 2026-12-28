import { publishCharacter } from "../publish/character.ts";
import type { BasicsDocument } from "../publish/document.ts";
import { balanceNumber } from "../rules/checks.ts";
import { experienceAfter } from "../rules/experience.ts";
import { newCharacter } from "../rules/prices.ts";
import { type CurveName, derivedAt, FULL, shareOf, skillForFull } from "../rules/scaling.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

/** An example of armor that a player of the Demo can wear, and of hits against it. */
const RATING = 20;
const HITS = [10, 20, 30, 60];
/** Between a new character and the best one. */
const TRAINED = { attribute: 7, skill: 50 };
/** The levels that a player reaches in the Demo. */
const LEVELS = [1, 2, 3, 4];

const whole = (share: number) => Math.round(share * 100);

/** The numbers on the page about the rules of the Demo, by the formulas of its `StatCalculations`. */
export function basicsOf(loaded: LoadedSnapshot): BasicsDocument {
  const {
    snapshot: { balance },
    rules,
  } = loaded;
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
  const curveOf = (name: CurveName) => {
    const curve = strength.curve(name);
    if (curve === null) throw new Error(`The Demo has no rule for ${name}.`);
    return curve;
  };
  const learned = [{ attribute: start.charisma, skill: start.speech }, TRAINED, FULL];
  const potion = skillForFull(curveOf("potion"), FULL.attribute);
  if (potion === null) throw new Error("No Alchemy gives a potion its full strength.");
  const endurance = [start.charisma, FULL.attribute];
  const carried = publishCharacter(loaded).derived.find(({ name }) => name === "Carry weight");
  if (carried === undefined)
    throw new Error("No attribute decides how much a character can carry.");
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
    strengths: learned.map((each) => {
      const of = (name: CurveName) =>
        whole(shareOf(curveOf(name), { attribute: "", skill: "", minimum: 0 }, each).times);
      return {
        ...each,
        melee: of("melee"),
        thrown: of("thrown"),
        // `CalculateBowDamage` adds the share of the skill, which is at most 1, instead of multiplying with it.
        bow: of("bow"),
        armor: of("armor"),
        potion: of("potion"),
        spell: of("spell"),
      };
    }),
    // `MerchantController.TryRefill`
    merchantDays: old("merchantGoldRefillDays"),
    fullAlchemy: potion,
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
      xp: experienceAfter(balance, level),
    })),
    carries: endurance.map((points) => ({
      endurance: points,
      weight: derivedAt(carried, 1, () => points),
    })),
    moving: movingOf(number, old),
  };
}

function movingOf(
  number: (name: string) => number,
  old: (name: string) => number,
): BasicsDocument["moving"] {
  // `PlayerCharacterInput` lets a player run who presses no key, and calls the faster way a sprint.
  const ofUsual = (name: string) =>
    whole(number(`${name}SpeedMultiplier`) / number("runSpeedMultiplier"));
  /** `CalculateStaminaGrowth` at level 1: the share of the bar that comes back each second. */
  const growth = (agility: number) => {
    const level = number("staminaGrowthAddPerLvl");
    const scaled = level + (level * (agility / FULL.attribute) - level) * number("staminaGrowthAttrScale"); // prettier-ignore
    return number("staminaGrowthAdd") + scaled + number("staminaGrowthAttrMult") * agility;
  };
  const tenths = (value: number) => Math.round(value * 10) / 10;
  return {
    runSpeed: ofUsual("sprint"),
    crouchSpeed: ofUsual("crouch"),
    // `GetBaseSpeed` asks only whether there is a piece.
    heavyArmorSpeed: whole(old("heavyArmorMovementSpeedModifier")),
    jumpStamina: number("staminaJumpCostBase"),
    // Each level adds a tenth of a point.
    dodgeStamina: number("staminaDodgeCostBase"),
    refill: { from: tenths(1 / growth(FULL.attribute)), to: tenths(1 / growth(1)) },
    // `CharacterStatsController.FallDamage`
    fall: {
      free: number("fallDamageDistance"),
      least: number("fallDamageAdder"),
      eachMeter: number("fallDamageMultiplier"),
    },
    // `CalculateRangeStats` and `UpdateBreath`
    breath: {
      seconds: number("maxBreathAdd"),
      eachEndurance: number("maxBreathAddPerAttr"),
      damage: tenths(number("breathDamagePerSecond")),
    },
  };
}

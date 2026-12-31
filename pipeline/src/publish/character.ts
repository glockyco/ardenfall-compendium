import { balanceNumber } from "../rules/checks.ts";
import { mixedOf, NEUTRAL_CHARISMA, newCharacter, payingOf } from "../rules/prices.ts";
import { risesOf } from "../rules/levels.ts";
import { type Beginning, beginningOf, type CurveName, FULL, type LockLevel, type Locks } from "../rules/scaling.ts"; // prettier-ignore
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { CharacterDocument, CharacterStat, DerivedValue } from "./document.ts";
import { LOCK_LEVELS } from "./lock-levels.ts";
import { shownText, slug } from "./text.ts";

const CURVES: readonly CurveName[] = ["melee", "bow", "thrown", "armor", "magicArmor", "potion", "slate", "spell", "enchantment"]; // prettier-ignore

/** What `CharacterStatsController.CalculateRangeStats` and `CalculateMaxCarryWeight` ask for. */
const DERIVED = [
  { name: "Health", field: "maxHealth", attributes: ["endurance"] },
  { name: "Mana", field: "maxMana", attributes: ["intelligence"] },
  { name: "Stamina", field: "maxStamina", attributes: ["endurance"] },
  { name: "Carry weight", field: "carryWeight", attributes: ["strength"] },
] as const;

/** From which attribute `RPGCalculations.GenerateIntialSkillsBasedOnAttributes` takes each skill. */
const FROM: Readonly<Record<string, string>> = {
  alteration_magic: "intelligence",
  conjuring_magic: "intelligence",
  elemental_magic: "intelligence",
  psychic_magic: "intelligence",
  mage_armor: "intelligence",
  alchemy: "intelligence",
  athletics: "agility",
  heavy_armor: "strength",
  heavy_weapon: "strength",
  light_armor: "agility",
  light_weapon: "agility",
  marksman: "perception",
  speech: "charisma",
  stealth: "perception",
  thievery: "perception",
};

const MOVEMENT = [
  ["Running", "charSpeed"],
  ["Jumping", "jumpSpeed"],
  ["Dodging", "dodgeSpeed"],
] as const;

function locksOf(number: (name: string) => number): Locks {
  return {
    skill: "thievery",
    attribute: "perception",
    most: number("RPGBalance.attributeLevelCap"),
    levels: LOCK_LEVELS.map((name): LockLevel => {
      const of = (field: string) => number(`RPGBalance.lockpickLevels.${name.replace(" ", "")}.${field}`); // prettier-ignore
      return {
        name,
        from: { skill: of("minThievery"), chance: of("minThieveryChance") },
        to: { skill: of("maxThievery"), chance: of("maxThieveryChance") },
        below: of("minChance"),
        helped: of("perceptionMultiplier"),
      };
    }),
    step: number("RPGBalance.lockpickingRoundTo"),
    hidden: number("RPGBalance.lockpickingLie"),
  };
}

export function publishCharacter({ snapshot, rules }: LoadedSnapshot): CharacterDocument {
  const { balance, stats } = snapshot;
  const number = (name: string) => balanceNumber(balance, name);
  const pair = (what: string) =>
    [
      number(`RPGBalance.pickpocket${what}Add`),
      number(`RPGBalance.pickpocket${what}Mult`),
    ] as const;
  const { charisma, speech } = newCharacter(balance);
  const cap = number("RPGBalance.skillLevelCap");
  if (cap !== FULL.skill) throw new Error(`The rules calculate with ${FULL.skill} points of a skill, and the game has ${cap}.`); // prettier-ignore
  const boost = number("RPGBalanceLegacy.majorSkillBoost");
  const levelCap = number("RPGBalance.levelCap");
  const fromRace = Math.max(0, ...snapshot.playableRaces.flatMap(({ skillModifiers }) => skillModifiers.map(({ value }) => value))); // prettier-ignore
  const mixOf = (skill: string) => {
    const attribute = FROM[skill];
    if (attribute === undefined) throw new Error(`No rule says which attribute the skill ${skill} starts with.`); // prettier-ignore
    return [{ attribute, share: 1 }];
  };
  const beginning: Beginning = {
    add: number("RPGBalanceLegacy.autoSkillBase"),
    each: number("RPGBalanceLegacy.autoSkillMult"),
    major: boost,
  };
  const attributeCap = number("RPGBalance.attributeLevelCap");
  const best = beginningOf(beginning, [{ attribute: "", share: 1 }], () => attributeCap);
  const rows = stats
    .filter(({ used }) => used)
    .map(({ gameId, name, isAttribute, icon }): CharacterStat => {
      const shown = shownText(name);
      if (shown === null) throw new Error(`The export has no name for the stat ${gameId}.`);
      return {
        id: gameId,
        name: shown,
        address: slug(shown),
        isAttribute,
        icon,
        // Every attribute of a new character is like the Charisma of one who buys, and every skill like the Speech.
        start: isAttribute ? charisma : speech,
        startAsMajor: isAttribute ? null : speech + boost,
        from: isAttribute ? [] : mixOf(gameId),
        most: isAttribute ? attributeCap : cap,
      };
    });
  return {
    stats: [...rows.filter((each) => each.isAttribute), ...rows.filter((each) => !each.isAttribute)], // prettier-ignore
    curves: Object.fromEntries(CURVES.map((name) => [name, rules.strength.curve(name)])),
    derived: DERIVED.map(({ name, field, attributes }): DerivedValue => ({
      name,
      attributes,
      add: number(`RPGBalance.${field}Add`),
      perLevel: number(`RPGBalance.${field}AddPerLvl`),
      share: number(`RPGBalance.${field}AttrScale`),
      each: number(`RPGBalance.${field}AttrMult`),
      round: field === "carryWeight" ? "up" : "whole",
    })),
    locks: locksOf(number),
    pockets: {
      skill: "thievery",
      attribute: "perception",
      helps: true,
      add: number("RPGBalance.pickpocketAdd"),
      target: pair("Target"),
      weight: pair("ItemWeight"),
      value: pair("ItemValue"),
      bySkill: pair("Skill"),
      byAttribute: pair("Attribute"),
    },
    trade: {
      skill: "speech",
      attribute: "charisma",
      ...payingOf(balance),
      asks: number("RPGBalance.merchantSellValueMult"),
      // `likedFor` and `tradeFactor`
      opinion: {
        perCharisma: number("RPGBalanceLegacy.charismaRelationshipModifier") / NEUTRAL_CHARISMA,
        neutral: NEUTRAL_CHARISMA,
        better: number("RPGBalance.merchantReputationModifierPositive"),
        worse: number("RPGBalance.merchantReputationModifierNegative"),
        least: number("RPGBalance.merchantReputationMin"),
        most: number("RPGBalance.merchantReputationMax"),
      },
    },
    movement: MOVEMENT.map(([name, field]) => ({
      name,
      skill: "athletics",
      attribute: "agility",
      ...mixedOf(balance, field),
    })),
    beginning,
    most: {
      level: levelCap,
      skill: Math.min(best + boost + fromRace + (levelCap - 1) * risesOf(balance).major, cap),
    },
  };
}

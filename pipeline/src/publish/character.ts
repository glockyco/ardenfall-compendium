import { balanceNumber } from "../rules/checks.ts";
import { mixedOf, NEUTRAL_CHARISMA, newCharacter, payingOf } from "../rules/prices.ts";
import { risesOf } from "../rules/levels.ts";
import { type Beginning, beginningOf, type CurveName, FULL, type LockLevel, type Locks } from "../rules/scaling.ts"; // prettier-ignore
import { type Game, gameOf } from "../snapshot/identity.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { CharacterDocument, CharacterStat, DerivedValue } from "./document.ts";
import { LOCK_LEVELS } from "./lock-levels.ts";
import { shownText, slug } from "./text.ts";

const CURVES: readonly CurveName[] = ["melee", "bow", "thrown", "armor", "magicArmor", "potion", "slate", "spell", "enchantment"]; // prettier-ignore

/** What `CharacterStatsController.CalculateRangeStats` and `CalculateMaxCarryWeight` ask for in each game. */
const DERIVED: Readonly<
  Record<Game, readonly { name: string; field: string; attributes: string[] }[]>
> = {
  demo: [
    { name: "Health", field: "maxHealth", attributes: ["endurance"] },
    { name: "Mana", field: "maxMana", attributes: ["intelligence"] },
    { name: "Stamina", field: "maxStamina", attributes: ["agility", "strength"] },
    { name: "Carry weight", field: "carryWeight", attributes: ["endurance"] },
  ],
  main: [
    { name: "Health", field: "maxHealth", attributes: ["endurance"] },
    { name: "Mana", field: "maxMana", attributes: ["intelligence"] },
    { name: "Stamina", field: "maxStamina", attributes: ["endurance"] },
    { name: "Carry weight", field: "carryWeight", attributes: ["strength"] },
  ],
};

/**
 * The level that a player gets to. In the Demo, everything that gives XP once adds up to about 900, of which level 5
 * takes 771 and level 6 another 307. Null when the game goes on to its last level.
 */
const REACHED: Readonly<Record<Game, number | null>> = { demo: 5, main: null };

type Mix = readonly (readonly [attribute: string, share: number])[];
const one = (attribute: string): Mix => [[attribute, 1]];
const mages = Object.fromEntries(["alteration_magic", "conjuring_magic", "elemental_magic", "psychic_magic", "mage_armor"].map((skill) => [skill, one("intelligence")])); // prettier-ignore
/** From which attributes `RPGCalculations.GenerateIntialSkillsBasedOnAttributes` takes each skill. */
const FROM: Readonly<Record<Game, Readonly<Record<string, Mix>>>> = {
  demo: {
    ...mages,
    alchemy: [["intelligence", 1 / 2], ["agility", 1 / 2]], // prettier-ignore
    athletics: one("agility"),
    heavy_armor: [["endurance", 2 / 3], ["strength", 1 / 3]], // prettier-ignore
    heavy_weapon: one("strength"),
    light_armor: [["endurance", 2 / 3], ["agility", 1 / 3]], // prettier-ignore
    light_weapon: one("agility"),
    marksman: one("agility"),
    speech: one("charisma"),
    stealth: one("agility"),
    thievery: [["agility", 1 / 2], ["charisma", 1 / 2]], // prettier-ignore
  },
  main: {
    ...mages,
    alchemy: one("intelligence"),
    athletics: one("agility"),
    heavy_armor: one("strength"),
    heavy_weapon: one("strength"),
    light_armor: one("agility"),
    light_weapon: one("agility"),
    marksman: one("perception"),
    speech: one("charisma"),
    stealth: one("perception"),
    thievery: one("perception"),
  },
};

const MOVEMENT = [
  ["Running", "charSpeed"],
  ["Jumping", "jumpSpeed"],
  ["Dodging", "dodgeSpeed"],
] as const;

function locksOf(game: Game, number: (name: string) => number): Locks {
  return {
    skill: "thievery",
    attribute: game === "main" ? "perception" : null,
    most: number("RPGBalance.attributeLevelCap"),
    levels: LOCK_LEVELS.map((name): LockLevel => {
      const of = (field: string) => number(`RPGBalance.lockpickLevels.${name.replace(" ", "")}.${field}`); // prettier-ignore
      return {
        name,
        from: { skill: of("minThievery"), chance: of("minThieveryChance") },
        to: { skill: of("maxThievery"), chance: of("maxThieveryChance") },
        below: of("minChance"),
        helped: game === "main" ? of("perceptionMultiplier") : 1,
      };
    }),
    step: number("RPGBalance.lockpickingRoundTo"),
    hidden: number("RPGBalance.lockpickingLie"),
  };
}

export function publishCharacter({ snapshot, rules }: LoadedSnapshot): CharacterDocument {
  const { balance, stats, build } = snapshot;
  const number = (name: string) => balanceNumber(balance, name);
  const pair = (what: string) =>
    [
      number(`RPGBalance.pickpocket${what}Add`),
      number(`RPGBalance.pickpocket${what}Mult`),
    ] as const;
  const { charisma, speech } = newCharacter(balance);
  const cap = number("RPGBalance.skillLevelCap");
  // `CalculateSkillMult` of the Demo has the number in its code.
  if (cap !== FULL.skill) throw new Error(`The rules calculate with ${FULL.skill} points of a skill, and the game has ${cap}.`); // prettier-ignore
  const boost = number("RPGBalanceLegacy.majorSkillBoost");
  const levelCap = number("RPGBalance.levelCap");
  const reached = REACHED[gameOf(build)] ?? levelCap;
  const fromRace = Math.max(0, ...snapshot.playableRaces.flatMap(({ skillModifiers }) => skillModifiers.map(({ value }) => value))); // prettier-ignore
  const mixes = FROM[gameOf(build)];
  const mixOf = (skill: string) => {
    const mix = mixes[skill];
    if (mix === undefined) throw new Error(`No rule says which attribute the skill ${skill} starts with.`); // prettier-ignore
    return mix.map(([attribute, share]) => ({ attribute, share }));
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
    curves: Object.fromEntries(
      CURVES.flatMap((name) => {
        const curve = rules.strength.curve(name);
        return curve === null ? [] : [[name, curve]];
      }),
    ),
    derived: DERIVED[gameOf(build)].map(({ name, field, attributes }): DerivedValue => ({
      name,
      attributes,
      add: number(`RPGBalance.${field}Add`),
      perLevel: number(`RPGBalance.${field}AddPerLvl`),
      share: number(`RPGBalance.${field}AttrScale`),
      each: number(`RPGBalance.${field}AttrMult`),
      round: field === "carryWeight" ? "up" : "whole",
    })),
    locks: locksOf(gameOf(build), number),
    pockets: {
      skill: "thievery",
      ...(gameOf(build) === "main"
        ? { attribute: "perception", helps: true }
        : { attribute: "agility", helps: false }),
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
      skill: Math.min(best + boost + fromRace + (reached - 1) * risesOf(balance).major, cap),
    },
  };
}

import { balanceNumber } from "../rules/checks.ts";
import { mixedOf, newCharacter } from "../rules/prices.ts";
import { type CurveName, FULL, type LockLevel, type Locks } from "../rules/scaling.ts";
import { type Game, gameOf } from "../snapshot/identity.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { CharacterDocument, CharacterStat, DerivedValue } from "./document.ts";
import { LOCK_LEVELS } from "./sources.ts";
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
  const { charisma, speech } = newCharacter(balance);
  const cap = number("RPGBalance.skillLevelCap");
  // `CalculateSkillMult` of the Demo has the number in its code.
  if (cap !== FULL.skill) throw new Error(`The rules calculate with ${FULL.skill} points of a skill, and the game has ${cap}.`); // prettier-ignore
  const boost = number("RPGBalanceLegacy.majorSkillBoost");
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
        most: isAttribute ? number("RPGBalance.attributeLevelCap") : cap,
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
    trade: {
      skill: "speech",
      attribute: "charisma",
      ...mixedOf(balance, "barter"),
      asks: number("RPGBalance.merchantSellValueMult"),
      pays: number("RPGBalance.merchantBuyValueMult"),
    },
    movement: MOVEMENT.map(([name, field]) => ({
      name,
      skill: "athletics",
      attribute: "agility",
      ...mixedOf(balance, field),
    })),
    most: { level: number("RPGBalance.levelCap") },
  };
}

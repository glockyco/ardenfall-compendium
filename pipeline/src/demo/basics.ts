import { sharedRules } from "../publish/basics.ts";
import { publishCharacter } from "../publish/character.ts";
import type { BasicsDocument } from "../publish/document.ts";
import { balanceNumber } from "../rules/checks.ts";
import { newCharacter } from "../rules/prices.ts";
import { type CurveName, derivedAt, FULL, shareOf } from "../rules/scaling.ts";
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
    rules: { strength },
  } = loaded;
  const start = newCharacter(balance);
  const curveOf = (name: CurveName) => {
    const curve = strength.curve(name);
    if (curve === null) throw new Error(`The Demo has no rule for ${name}.`);
    return curve;
  };
  const learned = [{ attribute: start.charisma, skill: start.speech }, TRAINED, FULL];
  const endurance = [start.charisma, FULL.attribute];
  const carried = publishCharacter(loaded).derived.find(({ name }) => name === "Carry weight");
  if (carried === undefined)
    throw new Error("No attribute decides how much a character can carry.");
  const { headshot, bounties, guards, fullAlchemy, belowSkill, broken, levels, moving } =
    sharedRules(loaded, LEVELS);
  return {
    headshot,
    armor: {
      rating: RATING,
      least: whole(strength.leastDamage()),
      hits: HITS.map((hit) => ({ hit, left: strength.damageAfterArmor(hit, RATING) })),
    },
    bounties,
    guards,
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
    merchantDays: balanceNumber(balance, "RPGBalanceLegacy.merchantGoldRefillDays"),
    fullAlchemy,
    belowSkill,
    broken,
    levels,
    carries: endurance.map((points) => ({
      endurance: points,
      weight: derivedAt(carried, 1, () => points),
    })),
    moving,
  };
}

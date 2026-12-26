import { describe, expect, test } from "bun:test";
import type {
  Item,
  LeveledValue,
  Spell,
  SpellAction,
} from "../../../contract/generated/snapshot.ts";
import { grownText, growthNote, summonTime } from "../../src/publish/spell-numbers.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { balance, character, facts, item, snapshotOf } from "../snapshot/support.ts";

// A new character casts at half of the written strength here, and the best one at twice of it.
const BALANCE = balance([
  { name: "RPGBalanceLegacy.autoSkillBase", values: [0] },
  { name: "RPGBalanceLegacy.autoSkillMult", values: [0] },
  { name: "RPGBalance.skillLevelCap", values: [100] },
  { name: "RPGBalance.maxDamageThresholdMult", values: [0.2] },
  { name: "RPGBalance.spellLevelAttrMult", values: [0, 1] },
  { name: "RPGBalance.spellLevelSkillMult", values: [0, 1] },
  { name: "RPGBalanceLegacy.killTimerAmountIdle", values: [-0.25] },
  { name: "RPGBalanceLegacy.killTimerAmountCombat", values: [-1] },
  { name: "RPGBalanceLegacy.killTimerAmountHit", values: [-2] },
]);
const leveled = (slot: number | null, base: number, perLevel: number, rounded = false): LeveledValue => ({ slot, base, perLevel, rounded }); // prettier-ignore

const NOTHING = {
  maxTargetLevel: null,
  damage: null,
  lifetime: null,
  lifetimeMultiplier: null,
  addedLifetime: null,
  projectiles: null,
  eachProjectile: null,
  summonCount: null,
  knockback: null,
  tooltip: null,
  effects: [],
  summons: [],
};

function shown(
  text: string,
  action: Partial<SpellAction>,
  { levels = [10, 4], minimumSkill = null as number | null } = {},
) {
  const spell = {
    id: "gust",
    slots: [
      { slot: 0, name: null, scalesWithSkill: true },
      { slot: 1, name: null, scalesWithSkill: false },
    ],
    casts: [{ action: { ...NOTHING, ...action } }],
  } as unknown as Spell;
  const loaded = indexSnapshot(
    snapshotOf({
      balance: BALANCE,
      spells: [spell],
      characters: [character("a", { facts: facts({ name: "Old Heron" }) })],
    }),
  );
  const primary = { ref: { kind: "spell" as const, id: "gust" }, levels };
  const cast: Item = item("slate", { spell: { kind: "slate", primary, secondary: null, manaCost: 1, cooldown: 0, slateType: null, minimumSkill } }); // prettier-ignore
  const unknown: string[] = [];
  const grown = grownText(loaded, cast, primary, text, (number) => unknown.push(number));
  return { grown, unknown, loaded };
}

describe("the numbers of a spell", () => {
  const damage = leveled(0, 20, 2);

  test("only the part that grows with the player differs, and a slate starts at its skill", () => {
    expect(shown("Applies 40 Damage on Hit.", { damage }).grown).toBe("Applies 30 to 60 Damage on Hit."); // prettier-ignore
    expect(shown("Applies 40 Damage on Hit.", { damage }, { minimumSkill: 50 }).grown).toBe("Applies 40 to 60 Damage on Hit."); // prettier-ignore
  });

  test("a value that reads a fixed strength stays", () => {
    expect(shown("Applies 28 Damage on Hit.", { damage: leveled(1, 20, 2) }).grown).toBe("Applies 28 Damage on Hit."); // prettier-ignore
  });

  test("a number that nothing explains stays and is told", () => {
    const { grown, unknown } = shown("Applies 41 Damage on Hit.", { damage });
    expect([grown, unknown]).toEqual(["Applies 41 Damage on Hit.", ["41"]]);
  });

  test("a limit is the one that the game checks, whatever its text says", () => {
    const text = "Calms the target up to Level 50 on Touch";
    expect(shown(text, { maxTargetLevel: leveled(1, 0, 5, true) }).grown).toBe("Calms the target up to Level 20 on Touch"); // prettier-ignore
  });

  test("a summoned creature has its own name, a level of at least 1 and the time that it really stays", () => {
    const summon = { fromLevel: null, character: { kind: "character" as const, id: "a" }, level: leveled(0, 0, 1, true), health: null }; // prettier-ignore
    const action = { lifetime: leveled(0, 10, 10), lifetimeMultiplier: leveled(0, 2, 1), summons: [summon] }; // prettier-ignore
    expect(shown("Summons a Level 1 Duck for 20 seconds", action, { levels: [1, 1] }).grown).toBe(
      "Summons a Level 1 to 2 Old Heron for 38 to 120 seconds",
    );
  });

  test("the notes say for whom both ends are, and what the time of a creature means", () => {
    const { loaded } = shown("", {});
    expect(growthNote(loaded, { attribute: "Wits", skill: "Calling" })).toBe(
      "The lower number is for a new character with the skill it needs, the higher one for Wits 10 and Calling 100.",
    );
    expect(summonTime(loaded)).toContain("4 times as long. Each hit that it takes costs it 2 seconds."); // prettier-ignore
  });
});

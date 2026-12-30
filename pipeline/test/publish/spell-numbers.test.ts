import { describe, expect, test } from "bun:test";
import type {
  LeveledValue,
  Snapshot,
  Spell,
  SpellAction,
} from "../../../contract/generated/snapshot.ts";
import { castText, summonTime } from "../../src/publish/spell-numbers.ts";
import { growthBy, grownTo, type Scale, textAt } from "../../src/rules/scaling.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { balance, character, facts, snapshotOf } from "../snapshot/support.ts";

const BALANCE = balance([
  { name: "RPGBalanceLegacy.autoSkillBase", values: [0] },
  { name: "RPGBalanceLegacy.autoSkillMult", values: [0] },
  { name: "RPGBalance.skillLevelCap", values: [100] },
  { name: "RPGBalance.maxDamageThresholdMult", values: [0.2] },
  { name: "RPGBalance.spellLevelAttrMult", values: [0, 1] },
  { name: "RPGBalance.spellLevelSkillMult", values: [0, 1] },
  { name: "RPGBalance.spellLevelMinimumSkillMultiplier", values: [0.5] },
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

function shown(written: string, action: Partial<SpellAction>, levels = [10, 4]) {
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
      effects: [
        { id: "might", tooltip: { text: null, values: null }, actionClasses: [] },
        { id: "cloak", tooltip: { text: "Hides you by 50% while it rains." }, actionClasses: [] },
      ] as unknown as Snapshot["effects"],
      characters: [character("a", { facts: facts({ name: "Old Heron" }) })],
    }),
  );
  const cast = { ref: { kind: "spell" as const, id: "gust" }, levels };
  const scale: Scale = { curve: "spell", attribute: "wits", skill: "calling", minimum: 0 };
  const unknown: string[] = [];
  const text = castText(loaded, scale, cast, written, (number) => unknown.push(number));
  /** Half of the strength, and twice as much. */
  const grown = [0.5, 2].map((times) => textAt(text, () => ({ times, plus: 0 })));
  return { grown, text, unknown, loaded };
}

describe("the numbers of a spell", () => {
  const damage = leveled(0, 20, 2);

  test("only the part that grows with the character differs", () => {
    expect(shown("Applies 40 Damage on Hit.", { damage }).grown).toEqual([
      "Applies 30 Damage on Hit.",
      "Applies 60 Damage on Hit.",
    ]);
  });

  test("a value that reads a fixed strength stays", () => {
    const { text } = shown("Applies 28 Damage on Hit.", { damage: leveled(1, 20, 2) });
    expect(text).toEqual({ text: "Applies 28 Damage on Hit.", grows: null });
  });

  test("a number that nothing explains stays and is told", () => {
    const { text, unknown } = shown("Applies 41 Damage on Hit.", { damage });
    expect([text, unknown]).toEqual([{ text: "Applies 41 Damage on Hit.", grows: null }, ["41"]]);
  });

  const does = (id: string, level: LeveledValue) => [{ effect: { kind: "effect" as const, id }, level, lifetime: null, stacking: null }] as unknown as SpellAction["effects"]; // prettier-ignore

  test("projectiles share the damage, and more of them fly with more strength", () => {
    const { grown, unknown } = shown("Applies 4 Damage on Hit.", { damage: leveled(0, 0, 4), projectiles: leveled(0, 0, 1, true), eachProjectile: false, effects: does("might", leveled(null, 0, 0)) }, [9, 1]); // prettier-ignore
    // 18 among 5 (4.5 rounded up), and 72 among 18.
    expect([grown, unknown]).toEqual([["Applies 3.6 Damage on Hit.", "Applies 4 Damage on Hit."], []]); // prettier-ignore
  });

  test("a fixed number of projectiles only divides the damage", () => {
    const { text } = shown("Applies 10 Damage on Hit.", { damage: leveled(0, 0, 4), projectiles: leveled(null, 4, 0, true), eachProjectile: false }); // prettier-ignore
    expect(text.grows?.numbers).toEqual([growthBy([0, 10])]);
  });

  test("the count of a summon is its own, although its effect has the same level", () => {
    const action = { summonCount: leveled(1, 0, 1, true), effects: does("might", leveled(0, 0, 1)) }; // prettier-ignore
    const { text, unknown } = shown("Summons 2 Ducks", action, [2, 2]);
    expect([text, unknown]).toEqual([{ text: "Summons 2 Ducks", grows: null }, []]);
  });

  test("a number that the text of an effect holds without a place for it is the same for everyone", () => {
    const action = { lifetime: leveled(0, 0, 3), effects: does("cloak", leveled(null, 1, 0)) };
    const { text, unknown } = shown("Hides you by 50% while it rains.", action);
    expect([text, unknown]).toEqual([{ text: "Hides you by 50% while it rains.", grows: null }, []]); // prettier-ignore
  });

  test("a limit is the one that the game checks, whatever its text says", () => {
    const text = "Calms the target up to Level 50 on Touch";
    const { grown } = shown(text, { maxTargetLevel: leveled(1, 0, 5, true) });
    expect(new Set(grown)).toEqual(new Set(["Calms the target up to Level 20 on Touch"]));
  });

  test("points of an attribute are rounded up, as the game adds them", () => {
    const effects = [{ effect: { kind: "effect" as const, id: "might" }, level: leveled(0, 0, 0.3), lifetime: null, stacking: null }] as unknown as SpellAction["effects"]; // prettier-ignore
    expect(shown("Enhances the Might attribute by 3.", { effects }).grown).toEqual([
      "Enhances the Might attribute by 2.",
      "Enhances the Might attribute by 6.",
    ]);
  });

  test("a summoned creature has its own name, a level of at least 1 and the time that it really stays", () => {
    const summon = { fromLevel: null, character: { kind: "character" as const, id: "a" }, level: leveled(0, 0, 1, true), health: null }; // prettier-ignore
    const action = { lifetime: leveled(0, 10, 10), lifetimeMultiplier: leveled(0, 2, 1), summons: [summon] }; // prettier-ignore
    const { grown, text } = shown("Summons a Level 1 Duck for 20 seconds", action, [1, 1]);
    // (10 + 10 x) times (2 + x)
    expect(grown).toEqual([
      "Summons a Level 1 Old Heron for 38 seconds",
      "Summons a Level 2 Old Heron for 120 seconds",
    ]);
    const [level] = text.grows?.numbers ?? [];
    expect(grownTo(level!, { times: 0.1, plus: 0 })).toBe(1);
  });

  test("the note says what the time of a creature means", () => {
    const note = summonTime(shown("", {}).loaded, "the creature");
    expect(note).toContain("4 times as long");
    expect(note).toContain("2 seconds");
  });
});

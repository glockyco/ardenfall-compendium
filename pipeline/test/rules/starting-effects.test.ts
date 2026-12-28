import { describe, expect, test } from "bun:test";
import type { AppliedEffect, Effect, StatChange } from "../../../contract/generated/snapshot.ts";
import {
  dealtWith,
  ELECTRIFIED,
  ENFORCED,
  nameWith,
  WEAKENED,
} from "../../src/rules/starting-effects.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { applied, effect as plain, WORLD } from "../publish/support.ts";
import { snapshotOf } from "../snapshot/support.ts";

const effect = (id: string, kinds: string[], statChanges: StatChange[] = []): Effect => ({
  ...plain(id, false, kinds),
  statChanges,
});
const raises = (stat: string): StatChange => ({
  stat: { kind: "stat", id: stat },
  isFactor: false,
  amount: { slot: 0, base: 0, perLevel: 2, rounded: false },
});
const starts = (id: string, level: number, lifetime = -1): AppliedEffect => ({
  ...applied(id, level, lifetime),
  stacking: { type: "RefillLifetime", factor: null, addedLevel: 0, maxLevel: null },
});
const loaded = indexSnapshot(
  snapshotOf({
    ...WORLD,
    effects: [
      effect(WEAKENED, ["ScaleDamageEffect"]),
      effect(ENFORCED, ["ScaleDamageEffect"]),
      effect(ELECTRIFIED, ["DamageTypeModifyEffect"]),
      effect("Itch", ["ScaleDamageEffect"]),
      effect("Thorns", ["TriggerOnDamageEffect", "MaterialOverrideEffect"]),
      effect("Brawn", ["ModStatEffect"], [raises("stat alchemy")]),
      effect("Song", ["ModStatEffect"], [raises("stat marksman")]),
    ],
  }),
);
const left = (
  effects: AppliedEffect[],
  damageType: string | null = null,
  hitsFollow = ["stat alchemy"],
) =>
  dealtWith(
    { ...loaded, rules: { ...loaded.rules, strength: { ...loaded.rules.strength, hitsFollow } } },
    effects,
  )({ damageType });

describe("the hits of someone with an effect from the start", () => {
  test("get weaker with its level, and two effects work together", () => {
    expect(left([])).toBe(1);
    expect(left([starts(WEAKENED, 40)])).toBeCloseTo(0.6, 9);
    expect(left([starts(WEAKENED, 10), starts(ENFORCED, 3)])).toBeCloseTo(0.63, 9);
  });

  test("feel only the strongest of the same effect", () => {
    expect(left([starts(WEAKENED, 20), starts(WEAKENED, 60)])).toBeCloseTo(0.4, 9);
    const adding = { ...starts(WEAKENED, 20), stacking: { type: "AddLevel", factor: null, addedLevel: 5, maxLevel: null } }; // prettier-ignore
    expect(() => left([starts(WEAKENED, 20), adding])).toThrow("AddLevel");
  });

  test("get stronger only with the kind of damage that the effect names", () => {
    expect(left([starts(ELECTRIFIED, 1)], "Shock")).toBe(1.5);
    expect(left([starts(ELECTRIFIED, 1)], "Fire")).toBe(1);
  });

  test("stay as they are when the effect does something else", () => {
    expect(left([starts("Thorns", 5), starts("Song", 5)])).toBe(1);
    // In the full game, the hits of a creature follow no attribute.
    expect(left([starts("Brawn", 5)], null, [])).toBe(1);
  });

  test("stop the publication when no rule says what becomes of them", () => {
    expect(() => left([starts("Itch", 5)])).toThrow("ScaleDamageEffect");
    expect(() => left([starts("Brawn", 5)])).toThrow("attribute");
    expect(() => left([starts(WEAKENED, 40, 30)])).toThrow("It ends");
    expect(() => left([starts("nowhere", 1)])).toThrow("no effect nowhere");
  });
});

test("the name above the health begins with the effects that stand in it", () => {
  expect(nameWith("Grey Wolf", [starts(WEAKENED, 5), starts(ENFORCED, 1)])).toBe("Enforced Grey Wolf"); // prettier-ignore
  expect(nameWith("Grey Wolf", [starts("Thorns", 1)])).toBe("Grey Wolf");
});

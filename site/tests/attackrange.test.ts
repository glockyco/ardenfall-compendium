import { describe, expect, test } from "bun:test";
import { rangeOf } from "../src/lib/full/attackrange.ts";

describe("the range of an attack", () => {
  test("ends where the creature no longer sees anyone", () => {
    expect(rangeOf({ kind: "Ranged", range: 100 }, { sees: 20 })).toBe(20);
    expect(rangeOf({ kind: "Charge", range: 30 }, { sees: 20 })).toBe(20);
  });
  test("is its own when the creature sees farther, or when nobody knows how far", () => {
    expect(rangeOf({ kind: "Ranged", range: 15 }, { sees: 20 })).toBe(15);
    expect(rangeOf({ kind: "Ranged", range: 100 }, { sees: null })).toBe(100);
  });
  test("goes all around for a blow that needs no target", () => {
    expect(rangeOf({ kind: "Area", range: 30 }, { sees: 20 })).toBe(30);
  });
  test("is unknown for a strike", () => {
    expect(rangeOf({ kind: "Melee", range: null }, { sees: 20 })).toBeNull();
  });
});

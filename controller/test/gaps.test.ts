import { describe, expect, it } from "bun:test";
import { gapIssues, isGap, refuseGaps } from "../../contract/gaps";
import type { Gap, Item, Snapshot } from "../../contract/generated/snapshot";
import { snapshotOf } from "../../pipeline/test/snapshot/support";

const armor = (magicRating: number | null): Snapshot["items"] => [
  {
    id: "helmet",
    armor: { physicalRating: 1, magicRating, addedMana: 2, attribute: null },
  } as Item,
];
const gap = (record: string, member: string): Gap => ({ record, member, reason: "notInGame" });
const issues = (members: Partial<Snapshot>) =>
  gapIssues(new Map(Object.entries(snapshotOf({ gaps: [], ...members }))));

describe("gapIssues", () => {
  it("lets a member be null only where a gap names it", () => {
    expect(issues({ items: armor(3) })).toEqual([]);
    expect(issues({ items: armor(null), gaps: [gap("Armor", "magicRating")] })).toEqual([]);
    expect(issues({ items: armor(null) }).join()).toContain("items[helmet].armor.magicRating");
  });

  it("leaves a null alone that every game can have", () => {
    expect(issues({ items: armor(3) }).join()).not.toContain("attribute");
  });

  it("refuses a value or a row where a gap says there is none", () => {
    expect(issues({ items: armor(3), gaps: [gap("Armor", "magicRating")] })).toHaveLength(1);
    expect(issues({ items: armor(3), gaps: [gap("Snapshot", "items")] })).toHaveLength(1);
  });

  it("refuses a gap that names nothing, a member that always has a value, or the same twice", () => {
    expect(issues({ gaps: [gap("Armor", "magic")] })).toHaveLength(1);
    expect(issues({ gaps: [gap("Armor", "physicalRating")] })).toHaveLength(1);
    expect(issues({ gaps: [gap("Snapshot", "balance")] }).join()).toContain("cannot be a gap");
    expect(issues({ gaps: [gap("Snapshot", "shops"), gap("Snapshot", "shops")] })).toHaveLength(1);
  });
});

describe("refuseGaps", () => {
  it("throws for a member that is a gap and gives every other one", () => {
    const snapshot = refuseGaps(snapshotOf({ gaps: [gap("Snapshot", "shops")] }));
    expect(() => snapshot.shops).toThrow("shops");
    expect(isGap(snapshot, "shops")).toBe(true);
    expect(snapshot.items).toEqual([]);
  });
});

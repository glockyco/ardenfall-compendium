import { describe, expect, test } from "bun:test";
import type { ChangedStanding, QuestOption } from "../../pipeline/src/publish/document.ts";
import { standingReach } from "../src/lib/full/standingreach.ts";

const change = (quest: string | null, ...amounts: number[]): ChangedStanding => ({
  amounts,
  quest,
  page: null,
  reply: null,
  object: null,
  place: null,
  note: null,
});
const members = ["Ann", "Bo"].map((name) => ({ kind: "person" as const, name, address: name.toLowerCase() })); // prettier-ignore
const killing = (by: number, ...whose: string[]): Pick<QuestOption, "rewards" | "outcome" | "changes"> => ({
  rewards: [{ text: "", item: null, standing: { faction: "Snorfs", by } }],
  outcome: [{ text: "", quest: null, pages: [], about: { kind: "death", whose } }],
  changes: [],
}); // prettier-ignore
const raises = [change("Light the Lamp", 100, 50), change("The Big Fish", 30)];
const lowers = [change("Light the Lamp", -900, -80, -50)];
const snorfs = { name: "Snorfs", members, raises, lowers };

describe("how far a reputation goes", () => {
  test("the best ends of all quests add up", () => {
    expect(standingReach(snorfs, []).best).toBe(130);
  });
  test("an end that kills everyone leaves nobody to care", () => {
    expect(standingReach(snorfs, [killing(-900, "Ann", "Bo")]).worst).toBe(-80);
    expect(standingReach(snorfs, [killing(-900, "Ann")]).worst).toBe(-900);
  });
  test("a reply can be said again, so it has no end", () => {
    const talks = { ...snorfs, raises: [...raises, change(null, 5)], lowers: [...lowers, change(null, -5)] }; // prettier-ignore
    expect(standingReach(talks, [])).toEqual({ best: Infinity, worst: -Infinity });
  });
});

import { describe, expect, test } from "bun:test";
import { appearsAt, lockConditions } from "../../src/publish/conditions.ts";
import { chanceOf, meeting, partsOf, partsText } from "../../src/publish/chances.ts";
import type { Condition, Source } from "../../src/publish/document.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { snapshotOf } from "../snapshot/support.ts";
import { lock } from "./support.ts";

const drawn = (scene: number, chance: number, point = "crossroads") => ({
  chance,
  drawn: { point, scene },
});

describe("chances of encounters", () => {
  test("two members of one scene come together and are no second chance", () => {
    const chance = chanceOf([drawn(1, 1 / 6), drawn(1, 1 / 6)]);
    expect(chance).toMatchObject({ kind: "chance", any: 0.1667 });
  });

  test("two scenes of one point never come together, so their chances add up", () => {
    const chance = chanceOf([drawn(1, 1 / 6), drawn(2, 1 / 6)]);
    expect(chance).toMatchObject({ any: 0.3333 });
  });

  test("two points draw whatever the other one draws", () => {
    const chance = chanceOf([drawn(1, 0.5), drawn(1, 0.5, "bridge")]);
    expect(chance).toMatchObject({ any: 0.75 });
  });

  test("what the members of a scene carry is drawn for each of them", () => {
    // The scene comes half of the time, and each of its two members holds the item half of the time.
    const held = { ...drawn(1, 0.25), ofDraw: 0.5 };
    expect(chanceOf([held, held])).toMatchObject({ each: { from: 0.25, to: 0.25 }, any: 0.375 });
  });

  test("at most the largest scene of a point is there at once", () => {
    const member = (scene: number) => ({
      drawn: { point: "crossroads", scene },
      count: 1,
      most: 1,
    });
    expect(meeting([member(1), member(1), member(2)])).toEqual({ least: 1, most: 2 });
  });
});

describe("the containers of a place that ask for something", () => {
  const loaded = indexSnapshot(snapshotOf({}));
  const locked = (levelName: string) =>
    lockConditions({ loaded, stories: [], link: () => null }, lock({ levelName }), null);
  const chests = (count: number, any: number, conditions: Condition[]) =>
    ({
      count,
      chance: { kind: "chance", each: { from: any, to: any }, any },
      conditions,
    }) as unknown as Source;
  const told = (...some: Source[]) => partsText(partsOf(some));

  test("are told with what they ask for, and their locks together", () => {
    const night = appearsAt({ from: 20, to: 4 }, "Only there");
    expect(told(chests(3, 0.2, []), chests(2, 0.2, [night]))).toMatch(/^Two .* 20:00 to 4:00\.$/);
    expect(told(chests(1, 0.2, locked("Hard")), chests(1, 0.2, locked("Easy")))).toMatch(
      /^Two .* locked \(Easy and Hard\)\.$/,
    );
  });

  test("aren't worth a word when the others give the same chance, or when all ask for the same", () => {
    expect(told(chests(9, 0.6, []), chests(1, 0.001, locked("Hard")))).toBeNull();
    expect(told(chests(1, 0.2, locked("Hard")), chests(1, 0.3, locked("Hard")))).toBeNull();
  });
});

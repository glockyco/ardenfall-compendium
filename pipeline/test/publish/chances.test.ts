import { describe, expect, test } from "bun:test";
import { chanceOf, meeting } from "../../src/publish/chances.ts";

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

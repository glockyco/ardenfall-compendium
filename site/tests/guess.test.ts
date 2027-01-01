import { describe, expect, test } from "bun:test";
import {
  between,
  drawRound,
  FULL,
  metres,
  pointsAt,
  ROUND,
  invitationIn,
  invitationTo,
} from "../src/lib/guess.ts";
import { guessPath } from "../src/lib/site.ts";

/** Twelve invented pictures of six places in a row, two of each. Those of the first two places are easy. */
const pictures = Array.from({ length: 12 }, (_, at) => ({
  code: `p${at}`,
  name: `Place ${Math.floor(at / 2)}`,
  region: "Fenland",
  isEasy: at < 4,
  x: Math.floor(at / 2) * 400 + (at % 2) * 10,
  y: 0,
}));

describe("a round", () => {
  test("shows five places, no two the same, and begins with two that are easy", () => {
    for (let turn = 0; turn < 50; turn++) {
      const round = drawRound(pictures, []);
      expect(round).toHaveLength(ROUND);
      expect(new Set(round.map(({ name }) => name)).size).toBe(ROUND);
      expect(round.map(({ isEasy }) => isEasy)).toEqual([true, true, false, false, false]);
    }
  });
  test("brings pictures that a player hasn't seen before one that returns", () => {
    const first = drawRound(pictures, []).map(({ code }) => code);
    const second = drawRound(pictures, first).map(({ code }) => code);
    // The six places have two pictures each, so all of the second round can be new.
    expect(second.filter((code) => first.includes(code))).toEqual([]);
  });
  test("is full also where a region has only one place", () => {
    const few = pictures.map((one) => ({ ...one, name: "Mill", x: 0, isEasy: false }));
    expect(new Set(drawRound(few, []).map(({ code }) => code)).size).toBe(ROUND);
  });
});

test("the link of a finished round gives a friend the same pictures in the same order, and the points", () => {
  const round = drawRound(pictures, []);
  const read = (text: string) => invitationIn(new URLSearchParams(text), pictures);
  const address = new URL(invitationTo(round, 248), "https://site");
  expect(address.pathname).toBe(`${guessPath}/248`);
  expect(read(address.search)?.round).toEqual(round);
  // One of its pictures has gone since, or someone changed it by hand. The page then draws a round of its own.
  expect(read("?round=p7.p0.p10.p3.gone&points=248")).toBeNull();
  expect(read("?round=p7.p7.p7.p7.p7")).toBeNull();
  expect(read("")).toBeNull();
  expect(read("?round=p7.p0.p10.p3.p5&points=248")?.points).toBe(248);
  // Nobody can get these points, so the page names none.
  for (const points of ["999", "-5", "many", ""])
    expect(read(`?round=p7.p0.p10.p3.p5&points=${points}`)?.points).toBeNull();
});

describe("points", () => {
  test("are full up to 25 m, half at about 200 m, and never grow with the distance", () => {
    expect([0, 25].map(pointsAt)).toEqual([FULL, FULL]);
    expect(pointsAt(200)).toBe(FULL / 2);
    const all = Array.from({ length: 300 }, (_, at) => pointsAt(at * 10));
    expect(all).toEqual(all.toSorted((a, b) => b - a));
    expect(all.at(-1)).toBe(0);
  });
  test("follow from the way between the mark and the true spot", () => {
    expect(between({ x: 0, y: 0 }, { x: 30, y: -40 })).toBe(50);
    expect([14.4, 846, 1106].map(metres)).toEqual(["14 m", "850 m", "1,110 m"]);
  });
});

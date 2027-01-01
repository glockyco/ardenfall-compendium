import { expect, test } from "bun:test";
import type { Thing } from "../../pipeline/src/publish/things.ts";
import { untold } from "../scripts/things.ts";
import type { Inside, MarkRow } from "../src/lib/full/marks.ts";

const thing = (name: string, x: number, is: Thing["is"] = "open"): Thing => ({
  kind: "zone",
  name,
  spot: { map: "world", x, y: 3, z: 7 },
  is,
  why: is === "leftOut" ? "Behind a wall." : null,
});
const mark = (x: number): MarkRow => ({ kind: "sparks", name: "Wibble sparks", where: "", lines: [], spots: [[x, 7]] }); // prettier-ignore

test("a thing that nothing tells of is a fault, and a mark, a page or a reason answers it", () => {
  const things = [thing("Marked", 10), thing("Nowhere", 20), thing("On a page", 30), thing("Dull", 40), thing("Cut off", 50, "leftOut")]; // prettier-ignore
  const pages = new Map([["places/quaggy-end.html", "A lever stands by the door."]]);
  const decisions = [
    { things: [["On a page", 30, 7]], on: ["places/quaggy-end.html", "lever"] },
    { things: [["Dull", 40, 7]], why: "It does nothing." },
  ] as const;
  const at = (world: MarkRow[], text = pages, own = decisions) =>
    untold(things, world, [], text, own);
  expect(at([mark(10.1)])).toEqual([expect.stringContaining("the zone Nowhere at world 20, 3, 7")]);
  expect(at([mark(10.1), mark(20)])).toEqual([]);
  // The page no longer has the words, and a mark in a cave stands on another map.
  expect(at([mark(10), mark(20)], new Map())).toEqual([expect.stringContaining("the zone On a page at world 30, 3, 7")]); // prettier-ignore
  const cave = { rows: [mark(20)] } as Inside;
  expect(untold(things, [mark(10)], [cave], pages, decisions)).toHaveLength(1);
});

test("a decision about something that is gone or has moved is a fault", () => {
  const decisions = [{ things: [["Dull", 41, 7]], why: "It does nothing." }] as const;
  expect(untold([thing("Dull", 40)], [], [], new Map(), decisions)).toHaveLength(2);
});

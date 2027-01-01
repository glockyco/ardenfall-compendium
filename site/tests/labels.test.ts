import { expect, test } from "bun:test";
import { placeAbove } from "../src/lib/map/labels.ts";

test("the name at a mark stays inside the edge of the map and beside its buttons", () => {
  const pane = { left: 0, top: 0, right: 400, bottom: 300 };
  const buttons = { left: 330, right: 400, top: 0, bottom: 170 };
  const name = { width: 120, height: 20 };
  const at = (x: number, y: number) => {
    const middle = placeAbove({ x, y }, name, 30, pane, buttons, []);
    return { left: middle.x - 60, right: middle.x + 60, y: middle.y };
  };
  expect(at(200, 200)).toEqual({ left: 140, right: 260, y: 170 });
  expect(at(10, 200).left).toBe(0);
  expect(at(395, 280).right).toBe(400);
  // Beside the buttons it ends before them.
  expect(at(320, 120).right).toBe(330);
  // Without room above its mark it stands below.
  expect(at(200, 20).y).toBe(50);
});

test("the name at a mark keeps clear of a chosen mark beside it", () => {
  const pane = { left: 0, top: 0, right: 400, bottom: 300 };
  const buttons = { left: 400, right: 400, top: 0, bottom: 0 };
  const name = { width: 120, height: 20 };
  const around = (x: number, y: number) => ({ left: x - 20, right: x + 20, top: y - 20, bottom: y + 20 }); // prettier-ignore
  const at = (y: number, ...chosen: ReturnType<typeof around>[]) =>
    placeAbove({ x: 200, y }, name, 30, pane, buttons, chosen).y;
  expect(at(150, around(150, 110))).toBe(180);
  // Above is as good as below when both are taken, and better when the edge cuts the name below.
  expect(at(150, around(150, 110), around(250, 185))).toBe(120);
  expect(at(280, around(150, 240))).toBe(250);
});

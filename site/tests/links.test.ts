import { expect, test } from "bun:test";
import { listed } from "../src/lib/full/links.ts";

test("each thing of a list stands alone, and a name keeps its comma", () => {
  const oil = { text: "Oil, Lamp", href: "/items/oil" };
  const rope = { text: "Ropes", href: "/items/rope" };
  expect(listed([{ text: "1 " }, oil, { text: ", 4 " }, rope])).toEqual([
    [{ text: "1 " }, oil],
    [{ text: "4 " }, rope],
  ]);
  expect(listed([oil, { text: ", " }, rope])).toEqual([[oil], [rope]]);
  expect(listed([{ text: "Any ending" }])).toEqual([[{ text: "Any ending" }]]);
});

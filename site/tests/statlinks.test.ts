import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, mock, test } from "bun:test";
import { linked } from "../src/lib/full/links.ts";

mock.module("#lib/build.ts", () => ({
  rulesPath: undefined,
  character: JSON.parse(readFileSync(join(import.meta.dirname, "full/documents/character.json"), "utf8")) as unknown, // prettier-ignore
}));
const { lockNamed, withStats } = await import("../src/lib/full/statlinks.ts");

const linksIn = (text: string) =>
  withStats([{ text }], () => true).flatMap(({ text: name, href }) => (href ? [[name, href]] : []));

test("a skill or an attribute leads to its page, with the value that is asked of it", () => {
  expect(linksIn("Needs Light Weapon 10 or Strength")).toEqual([
    ["Light Weapon 10", "/character/light-weapon"],
    ["Strength", "/character/strength"],
  ]);
});
test("only the first mention is a link", () => {
  expect(linksIn("Strength 5 opens it, and Strength 9 breaks it.")).toHaveLength(1);
});
test("a skill inside another name is text", () => {
  for (const text of ["Potion of Enhance Strength", "Fortify Strength", "Strength Tonic"])
    expect(linksIn(text)).toEqual([]);
});
test("no text gets lost, and a link stays as it is", () => {
  const pieces = [{ text: "Ask " }, { text: "Strength 5", href: "/x" }, { text: " or Light Weapon." }]; // prettier-ignore
  const found = withStats(pieces, () => true);
  expect(found.map(({ text }) => text).join("")).toBe("Ask Strength 5 or Light Weapon.");
  expect(found[1]).toEqual(pieces[1]);
});
test("a lock leads to the page about locks, in the words of its text", () => {
  const linksIn = (text: string, level: string) =>
    linked(text, lockNamed(level)).flatMap(({ text: name, href }) => (href ? [name] : []));
  expect(linksIn("Locked door, key or lockpick: Very Easy, opening is a crime", "Very Easy")).toEqual(["lockpick: Very Easy"]); // prettier-ignore
  expect(linksIn("Opens with Tin Key or a lockpick (Easy).", "Easy")).toEqual(["lockpick (Easy)"]);
});

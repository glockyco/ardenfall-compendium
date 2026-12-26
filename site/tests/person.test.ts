import { expect, test } from "bun:test";
import { onceEach } from "../src/lib/full/person.ts";

const at = (who: string | undefined, x: number, y = 0) => ({ who, x, y });

test("a person who stands at two spots of a place has one mark there, the first", () => {
  const [shop, bed] = [at("bo", 0), at("bo", 60)];
  expect(onceEach([shop, bed])).toEqual([shop]);
});

test("a person in two places has a mark in each", () => {
  const all = [at("bo", 0), at("bo", 400), at("ann", 5)];
  expect(onceEach(all)).toEqual(all);
});

test("several people or things in one place all keep their marks", () => {
  const all = [at(undefined, 0), at(undefined, 1), at(undefined, 2)];
  expect(onceEach(all)).toEqual(all);
});

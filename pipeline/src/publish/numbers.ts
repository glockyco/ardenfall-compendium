import type { Range } from "./document.ts";

/** `1,040`, as a player reads a large number. */
export function grouped(value: number): string {
  return value.toLocaleString("en-US");
}

/** `Goose Feather` or `Goose Feather (5)`. */
export function amountOf(name: string, count: number): string {
  return count === 1 ? name : `${name} (${grouped(count)})`;
}

/** `22`, or `22 to 30`. */
export const spanOf = ({ from, to }: Range): string =>
  from === to ? grouped(from) : `${grouped(from)} to ${grouped(to)}`;

/** What one of several ways brings, such as `200 or 300`, and `200 to 600` for more than two. */
export function oneOf(values: readonly number[]): string {
  const [least = 0, ...others] = [...new Set(values)].toSorted((a, b) => a - b);
  const most = others.at(-1);
  return most === undefined
    ? grouped(least)
    : `${grouped(least)} ${others.length > 1 ? "to" : "or"} ${grouped(most)}`;
}

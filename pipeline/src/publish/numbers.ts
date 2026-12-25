/** `1,040`, as a player reads a large number. */
export function grouped(value: number): string {
  return value.toLocaleString("en-US");
}

/** `Goose Feather` or `Goose Feather (5)`. */
export function amountOf(name: string, count: number): string {
  return count === 1 ? name : `${name} (${grouped(count)})`;
}

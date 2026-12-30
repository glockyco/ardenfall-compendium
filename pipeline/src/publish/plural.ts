// The site uses this in the browser too, so it stands apart from what needs Node.

/** Several of one kind, such as `Marsh Rats`, `Fishermen`, `Elves` or `dead bodies`. Goods are several already. */
export function pluralOf(name: string): string {
  if (/goods$/i.test(name)) return name;
  if (/man$/.test(name)) return name.replace(/man$/, "men");
  if (/(?:\belf|shelf)$/i.test(name)) return `${name.slice(0, -1)}ves`;
  if (/[^aeiou]y$/.test(name)) return `${name.slice(0, -1)}ies`;
  return `${name}${/(?:s|x|ch|sh)$/.test(name) ? "es" : "s"}`;
}

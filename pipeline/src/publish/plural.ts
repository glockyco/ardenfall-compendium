import { headOf } from "./text.ts";

// The site uses this in the browser too, so it stands apart from what needs Node.

/** Several of one kind, such as `Marsh Rats`, `Fishermen`, `Elves` or `dead bodies`. Goods are several already. */
export function pluralOf(name: string): string {
  if (/goods$/i.test(name)) return name;
  if (/man$/.test(name)) return name.replace(/man$/, "men");
  if (/(?:\belf|shelf)$/i.test(name)) return `${name.slice(0, -1)}ves`;
  if (/[^aeiou]y$/.test(name)) return `${name.slice(0, -1)}ies`;
  return `${name}${/(?:s|x|ch|sh)$/.test(name) ? "es" : "s"}`;
}

/** Whether one item is several things for a reader, such as `Leather Boots`. Nobody finds "a Leather Boots". */
export function isSeveralThings(itemName: string, type: string): boolean {
  // Of a scroll of strong winds, the scroll counts.
  const [head = ""] = headOf(itemName).split(" from ");
  return (
    !/^(?:Book|Note|Recipe)$/.test(type) &&
    !/\blens$/i.test(head) &&
    (/(?:[^su]|[aeiou]e)s$/i.test(head) || /(?:Teeth|Antennae)$/.test(head))
  );
}

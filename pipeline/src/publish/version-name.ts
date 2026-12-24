import type { ItemDocument, Version } from "./document.ts";

/** What tells a version apart from the others with its name. Null when the name is enough. */
export function versionName({ versions }: ItemDocument, { name, label }: Version): string | null {
  return versions.filter((other) => other.name === name).length > 1 ? label : null;
}

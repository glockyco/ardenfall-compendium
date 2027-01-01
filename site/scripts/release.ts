import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Whether the public site may show the full game. `deploy` refuses until this is true. Change it only after the
 * developers and the owner of the site have agreed to it.
 */
export const isReleased: boolean = false;

/** What `pipeline/src/publish.ts` records about a folder of documents. */
interface Release {
  /** The game build behind it, as `fingerprint` names it. */
  build: string;
  /** The version that the game shows, and the day on which its data was read, such as `2027-01-25`. */
  version: string;
  exported: string;
}

export function releaseOf(documents: string): Release {
  const path = join(documents, "release.json");
  if (!existsSync(path))
    throw new Error(`${path} is missing, so nobody knows which version of the game it is about`);
  return JSON.parse(readFileSync(path, "utf8")) as Release;
}

export const unreleased =
  "Nobody has agreed yet that the full game may go public. scripts/release.ts says when that changes.";

// The workflow that publishes the site runs this file, so that nobody can start it too early.
if (import.meta.main && !isReleased) throw new Error(unreleased);

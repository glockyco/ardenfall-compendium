import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fingerprint, PUBLIC_BUILDS, type Game } from "../../pipeline/src/snapshot/identity.ts";

/** What `pipeline/src/publish.ts` records about a folder of documents. */
export interface Release {
  audience: "public" | "protected";
  game: Game;
  /** The game build behind it, as `fingerprint` names it. */
  build: string;
}

export function releaseOf(documents: string): Release {
  const path = join(documents, "release.json");
  if (!existsSync(path)) throw new Error(`${path} is missing, so nobody knows whom it is for`);
  const release = JSON.parse(readFileSync(path, "utf8")) as Release;
  if (release.game !== "demo" && release.game !== "main")
    throw new Error(`${path} doesn't say which game it is about. Publish the documents again.`);
  return release;
}

/** Whether each quest of these documents gets a page. The written guide tells of the only quest of the Demo. */
export const hasQuestPages = ({ game }: Release): boolean => game !== "demo";

/** Why the public site may not show a folder of documents, or null when it may. */
export function publicProblem(documents: string): string | null {
  const { audience, build } = releaseOf(documents);
  if (audience !== "public") return `${documents} was published for the protected site`;
  return PUBLIC_BUILDS.some((released) => fingerprint(released) === build)
    ? null
    : `${documents} comes from a game build that isn't on the list of public builds`;
}

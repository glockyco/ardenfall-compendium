import { createHash } from "node:crypto";
import type { Build } from "../../../contract/generated/snapshot.ts";

export type BuildIdentity = Pick<
  Build,
  "productName" | "gameVersion" | "gameAssemblySha256" | "compiledAgainstSha256"
>;

/**
 * The one build that exports may come from, as `fingerprint` computes it. It covers the name of the game, its version
 * and its code, so an update and a new name of the game both change only this line.
 */
export const ACCEPTED_BUILD = "bbc1a698c27c72bf3abdc65a3dd5b4c66136e2e768f6f4ce94f6f3f4c195a0a6";

export type ReleasedBuild = Omit<BuildIdentity, "compiledAgainstSha256">;

/** Covers the version as well, because an update can change assets and leave the assembly alone. */
export function fingerprint(build: ReleasedBuild): string {
  return createHash("sha256")
    .update(
      [build.productName, build.gameVersion, build.gameAssemblySha256.toLowerCase()].join("\n"),
    )
    .digest("hex");
}

/** Why a build may not be exported or checked, or null when it may. */
export function buildRefusal(build: BuildIdentity, accepted = ACCEPTED_BUILD): string | null {
  const compiling = compilingRefusal(build);
  if (compiling !== null) return compiling;
  const offered = fingerprint(build);
  return offered === accepted
    ? null
    : `"${build.productName}" ${build.gameVersion} with assembly ${build.gameAssemblySha256} is not the accepted ` +
        `build. After an intended game update, set ACCEPTED_BUILD to ${offered}.`;
}

function compilingRefusal(build: BuildIdentity): string | null {
  return build.gameAssemblySha256.toLowerCase() === build.compiledAgainstSha256.toLowerCase()
    ? null
    : `The mod was compiled against assembly ${build.compiledAgainstSha256}, ` +
        `but the game runs ${build.gameAssemblySha256}.`;
}

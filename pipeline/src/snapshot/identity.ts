import { createHash } from "node:crypto";
import type { Build } from "../../../contract/generated/snapshot.ts";

/** Unity's `Application.productName`, the second line of the game's `app.info`. */
export const PRODUCT_NAME = "Ardenfall Alpha";

/**
 * The one game build that exports, releases and deploys may use, as `fingerprint` computes it. A
 * fingerprint tells an old build from the current one without naming a version of the closed beta.
 */
export const ACCEPTED_BUILD = "f0bdff6099a042b9cb202541ea8be8691944d0e954ce67a8a370f076c9a0952f";

export type BuildIdentity = Pick<
  Build,
  "productName" | "gameVersion" | "gameAssemblySha256" | "compiledAgainstSha256"
>;

/** Covers the version as well, because an update can change assets and leave the assembly alone. */
export function fingerprint(build: BuildIdentity): string {
  return createHash("sha256")
    .update(
      [build.productName, build.gameVersion, build.gameAssemblySha256.toLowerCase()].join("\n"),
    )
    .digest("hex");
}

/** Why the build may not be used, or null when it may. */
export function buildRefusal(build: BuildIdentity): string | null {
  return refusalFor(build, ACCEPTED_BUILD);
}

export function refusalFor(build: BuildIdentity, acceptedBuild: string): string | null {
  if (build.productName !== PRODUCT_NAME) {
    return `The product is "${build.productName}" instead of "${PRODUCT_NAME}".`;
  }
  if (build.gameAssemblySha256.toLowerCase() !== build.compiledAgainstSha256.toLowerCase()) {
    return (
      `The mod was compiled against assembly ${build.compiledAgainstSha256}, ` +
      `but the game runs ${build.gameAssemblySha256}.`
    );
  }
  const offered = fingerprint(build);
  if (offered !== acceptedBuild) {
    return (
      `Game version ${build.gameVersion} with assembly ${build.gameAssemblySha256} is not the ` +
      `accepted build. After an intended game update, set ACCEPTED_BUILD to ${offered}.`
    );
  }
  return null;
}

import { createHash } from "node:crypto";
import type { Build } from "../../../contract/generated/snapshot.ts";

export type BuildIdentity = Pick<
  Build,
  "productName" | "gameVersion" | "gameAssemblySha256" | "compiledAgainstSha256"
>;

/** Unity's `Application.productName`, the second line of the game's `app.info`. */
export const PRODUCT_NAME = "Ardenfall Alpha";
export const DEMO_PRODUCT_NAME = "Ardenfall Demo 2025";

export type Game = "demo" | "main";

/** The game that a build belongs to, whether or not it is public. */
export function gameOf({ productName }: Pick<Build, "productName">): Game {
  if (productName === DEMO_PRODUCT_NAME) return "demo";
  if (productName === PRODUCT_NAME) return "main";
  throw new Error(`Nobody has said which game the product "${productName}" is.`);
}

/**
 * The one build of the unreleased game that exports, releases and deploys may use, as `fingerprint`
 * computes it. A fingerprint tells an old build from the current one without naming a version of the closed
 * beta.
 */
export const ACCEPTED_BUILD = "bbc1a698c27c72bf3abdc65a3dd5b4c66136e2e768f6f4ce94f6f3f4c195a0a6";

export type ReleasedBuild = Omit<BuildIdentity, "compiledAgainstSha256">;

/** The builds that everyone can play. The public site shows nothing from any other one. */
export const PUBLIC_BUILDS: readonly ReleasedBuild[] = [
  {
    productName: DEMO_PRODUCT_NAME,
    gameVersion: "0.0.10.91",
    gameAssemblySha256: "63c57626118485d98c8f78614fe77f14723ad57e663c4055b8989a8cb82147c3",
  },
];

/** Covers the version as well, because an update can change assets and leave the assembly alone. */
export function fingerprint(build: ReleasedBuild): string {
  return createHash("sha256")
    .update(
      [build.productName, build.gameVersion, build.gameAssemblySha256.toLowerCase()].join("\n"),
    )
    .digest("hex");
}

/** Why a build may not be exported or checked, or null when it may. */
export function buildRefusal(build: BuildIdentity): string | null {
  return PUBLIC_BUILDS.some(({ productName }) => productName === build.productName)
    ? publicRefusal(build)
    : refusalFor(build, ACCEPTED_BUILD);
}

/** Why the public site may not show anything from a build, or null when it may. */
export function publicRefusal(
  build: BuildIdentity,
  allowed: readonly ReleasedBuild[] = PUBLIC_BUILDS,
): string | null {
  const sameProduct = allowed.filter(({ productName }) => productName === build.productName);
  if (sameProduct.length === 0)
    return `The product "${build.productName}" isn't on the list of public builds.`;
  const sameVersion = sameProduct.filter(({ gameVersion }) => gameVersion === build.gameVersion);
  if (sameVersion.length === 0)
    return `The version ${build.gameVersion} of "${build.productName}" isn't on the list of public builds.`;
  const isSame = ({ gameAssemblySha256 }: ReleasedBuild) =>
    gameAssemblySha256.toLowerCase() === build.gameAssemblySha256.toLowerCase();
  if (!sameVersion.some(isSame))
    return `The assembly ${build.gameAssemblySha256} isn't the one of the public version ${build.gameVersion}.`;
  return compilingRefusal(build);
}

export function refusalFor(build: BuildIdentity, acceptedBuild: string): string | null {
  if (build.productName !== PRODUCT_NAME) {
    return `The product is "${build.productName}" instead of "${PRODUCT_NAME}".`;
  }
  const compiling = compilingRefusal(build);
  if (compiling !== null) return compiling;
  const offered = fingerprint(build);
  if (offered !== acceptedBuild) {
    return (
      `Game version ${build.gameVersion} with assembly ${build.gameAssemblySha256} is not the ` +
      `accepted build. After an intended game update, set ACCEPTED_BUILD to ${offered}.`
    );
  }
  return null;
}

function compilingRefusal(build: BuildIdentity): string | null {
  return build.gameAssemblySha256.toLowerCase() === build.compiledAgainstSha256.toLowerCase()
    ? null
    : `The mod was compiled against assembly ${build.compiledAgainstSha256}, ` +
        `but the game runs ${build.gameAssemblySha256}.`;
}

// Publishes the newest commit of `main` for everyone, then compares every file of the live site with what was uploaded.
// GitHub builds and uploads it in `.github/workflows/deploy.yml`. Only a commit whose checks have passed goes live.
//
//   bun run --cwd site deploy             replaces the live site
//   bun run --cwd site deploy --dry-run   builds here, says what would stop a deployment and what would change
//   bun run --cwd site deploy --direct    builds and uploads from here, for a day on which GitHub doesn't work
import { join } from "node:path";
import { origin } from "../src/lib/site.ts";
import { publicBuild as build } from "./build.ts";
import { addressOf, hashesOf, hashOf, missing, problemsOf } from "./files.ts";
import { gameData } from "./gamedata.ts";
import { currentCommit, problemOnGitHub, publishOnGitHub, run } from "./github.ts";
import { isReleased, releaseOf, unreleased } from "./release.ts";

const flags = Bun.argv.slice(2);
if (flags.length > 1 || flags.some((flag) => flag !== "--dry-run" && flag !== "--direct"))
  throw new Error("usage: deploy [--dry-run | --direct]");
const dryRun = flags.includes("--dry-run");

const site = join(import.meta.dirname, "..");
const config = "live/wrangler.toml";

const botCheck = /<script>(?:(?!<\/script>).)*cdn-cgi\/challenge-platform.*?<\/script>/s;

/** Says what is wrong with one file of the live site. Empty when it is the file with this checksum. */
const against =
  (hashes: Record<string, string>) =>
  async (file: string): Promise<string> => {
    const path = addressOf(file);
    const response = await fetch(origin + path, {
      redirect: "manual",
      headers: { "Cache-Control": "no-cache" },
    });
    const expected = path === missing ? 404 : 200;
    if (response.status !== expected) return `${path} answers ${response.status}`;
    // Cloudflare adds its bot check to every page. The rest has to be the build.
    const live = file.endsWith(".html")
      ? (await response.text()).replace(botCheck, "")
      : new Uint8Array(await response.arrayBuffer());
    return hashOf(live) === hashes[file] ? "" : `${path} differs from the build`;
  };

/** The version that is live now, to go back to. */
async function liveVersion(): Promise<string> {
  const { versions } = (await Bun.$`wrangler deployments status --json --config ${config}`.cwd(site).json()) as { versions: { version_id: string }[] }; // prettier-ignore
  const [version, ...others] = versions;
  if (!version || others.length > 0) throw new Error("the live site isn't one single version");
  return version.version_id;
}

/** Builds the site here, with the tests in Firefox and WebKit that need a display. */
async function buildHere() {
  await run("bun", "run", "build");
  await run("bun", "run", "build:test");
  await run("bun", "run", "test:browsers");
  return hashesOf(build);
}

async function publishFromHere(commit: string) {
  const hashes = await buildHere();
  const before = await liveVersion();
  const subject = (await Bun.$`git log -1 --format=%s`.cwd(site).text()).trim();
  const wayBack = `cd site && bunx wrangler rollback ${before} --config ${config} --message "<reason>"`;
  console.warn(`\nThe way back to the version that is live now:\n  ${wayBack}`);
  await run("wrangler", "deploy", "--config", config, "--message", `${commit.slice(0, 12)} ${subject} (game ${version})`); // prettier-ignore
  return { hashes, wayBack };
}

const { version } = releaseOf(gameData);
const commit = await currentCommit();
const problem = isReleased ? await problemOnGitHub(commit) : unreleased;
if (dryRun) {
  if (problem) console.warn(`This commit couldn't go live now. ${problem}`);
  const hashes = await buildHere();
  await run("wrangler", "deploy", "--config", config, "--dry-run");
  const files = Object.keys(hashes);
  const { size } = await problemsOf(files, against(hashes));
  console.warn(`\nDry run, nothing published. ${size} of ${files.length} files differ from the live site.`); // prettier-ignore
} else {
  if (problem) throw new Error(problem);
  const { hashes, wayBack } = await (flags.includes("--direct")
    ? publishFromHere(commit)
    : publishOnGitHub("site", commit));
  // A new version can take minutes to reach every location.
  let wrong = await problemsOf(Object.keys(hashes), against(hashes));
  for (let attempt = 1; wrong.size > 0 && attempt < 40; attempt++) {
    await Bun.sleep(5000);
    wrong = await problemsOf([...wrong.keys()], against(hashes));
  }
  if (wrong.size > 0)
    throw new Error(
      `the live site isn't the build:\n${[...wrong.values()].slice(0, 60).join("\n")}\n${wrong.size} files are wrong.\n\nThe way back to the version before:\n  ${wayBack}`,
    );
  console.warn(`\nPublished with the data of version ${version}. Every file on the live site matches the build.`); // prettier-ignore
}

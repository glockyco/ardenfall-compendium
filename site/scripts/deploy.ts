// Builds the site from `game-data` and publishes it for everyone, then compares what is live with the build. It publishes
// only a commit whose checks have passed on GitHub. Nothing else asks for them, because a private repository has no
// protected branch.
//
//   bun run --cwd site deploy --dry-run   does everything except publishing
//   bun run --cwd site deploy             replaces the live site
import { join } from "node:path";
import { origin } from "../src/lib/site.ts";
import { publicBuild as build } from "./build.ts";
import { addressOf, filesOf, missing, problemsOf } from "./files.ts";
import { gameData } from "./gamedata.ts";
import { isReleased, releaseOf } from "./release.ts";

const flags = Bun.argv.slice(2);
if (flags.some((flag) => flag !== "--dry-run")) throw new Error("usage: deploy [--dry-run]");
const dryRun = flags.includes("--dry-run");

const site = join(import.meta.dirname, "..");
const config = "live/wrangler.toml";

async function run(...command: string[]) {
  console.warn(`\n> ${command.join(" ")}`);
  const code = await Bun.spawn(command, { cwd: site, stdio: ["inherit", "inherit", "inherit"] })
    .exited;
  if (code !== 0) throw new Error(`${command.join(" ")} failed with exit code ${code}`);
}

/** The check in `.github/workflows/ci.yml` that waits for all others. */
const required = "CI Success";
const botCheck = /<script>(?:(?!<\/script>).)*cdn-cgi\/challenge-platform.*?<\/script>/s;

/** What is wrong with one file of the live site. Empty when it is the file of the build. */
async function differs(file: string): Promise<string> {
  const path = addressOf(file);
  const response = await fetch(origin + path, {
    redirect: "manual",
    headers: { "Cache-Control": "no-cache" },
  });
  const expected = path === missing ? 404 : 200;
  if (response.status !== expected) return `${path} answers ${response.status}`;
  const built = await Bun.file(build + file).bytes();
  // Cloudflare adds its bot check to every page. The rest has to be the build.
  const live = file.endsWith(".html")
    ? new TextEncoder().encode((await response.text()).replace(botCheck, ""))
    : new Uint8Array(await response.arrayBuffer());
  return Buffer.compare(live, built) === 0 ? "" : `${path} differs from the build`;
}

/** Why a commit may not go live, or an empty text. */
async function problemOf(commit: string): Promise<string> {
  if (!isReleased)
    return "Nobody has agreed yet that the full game may go public. scripts/release.ts says when that changes.";
  // The site also uses code of the pipeline, so a change anywhere counts.
  const changed = await Bun.$`git status --porcelain`.cwd(site).text();
  if (changed)
    return `The live site has to come from a commit. Commit these changes, or deploy from a clean clone:\n${changed}`;
  const pushed = (await Bun.$`git ls-remote origin main`.cwd(site).text()).split("\t")[0];
  if (commit !== pushed)
    return "This commit isn't the newest one of main on GitHub. Push it first.";
  const address = `repos/{owner}/{repo}/commits/${commit}/check-runs?check_name=${encodeURIComponent(required)}`;
  const { check_runs: checks } = (await Bun.$`gh api ${address}`.cwd(site).json()) as {
    check_runs: { status: string; conclusion: string | null; html_url: string }[];
  };
  const [check] = checks;
  if (!check) return `"${required}" hasn't run for ${commit} yet. Wait for it: gh run watch`;
  if (check.status !== "completed")
    return `"${required}" is still running for ${commit}. Wait for it: gh run watch`;
  return check.conclusion === "success"
    ? ""
    : `"${required}" ended with ${check.conclusion} for ${commit}: ${check.html_url}`;
}

/** The version that is live now, to go back to. */
async function liveVersion(): Promise<string> {
  const { versions } = (await Bun.$`wrangler deployments status --json --config ${config}`.cwd(site).json()) as { versions: { version_id: string }[] }; // prettier-ignore
  const [version, ...others] = versions;
  if (!version || others.length > 0) throw new Error("the live site isn't one single version");
  return version.version_id;
}

const commit = (await Bun.$`git rev-parse HEAD`.cwd(site).text()).trim();
const problem = await problemOf(commit);
if (problem && !dryRun) throw new Error(problem);
if (problem) console.warn(`This commit couldn't go live now. ${problem}`);
await run("bun", "run", "build");
// GitHub tests in Chromium only. What differs in Firefox and WebKit needs a display.
await run("bun", "run", "build:test");
await run("bun", "run", "test:browsers");

const { version } = releaseOf(gameData);
const files = await filesOf(build);
if (dryRun) {
  await run("wrangler", "deploy", "--config", config, "--dry-run");
  const { size } = await problemsOf(files, differs);
  console.warn(`\nDry run, nothing published. ${size} of ${files.length} files differ from the live site.`); // prettier-ignore
} else {
  const before = await liveVersion();
  const subject = (await Bun.$`git log -1 --format=%s`.cwd(site).text()).trim();
  const wayBack = `cd site && bunx wrangler rollback ${before} --config ${config} --message "<reason>"`;
  console.warn(`\nThe way back to the version that is live now:\n  ${wayBack}`);
  await run("wrangler", "deploy", "--config", config, "--message", `${commit.slice(0, 12)} ${subject} (game ${version})`); // prettier-ignore
  // A new version can take minutes to reach every location.
  let wrong = await problemsOf(files, differs);
  for (let attempt = 1; wrong.size > 0 && attempt < 40; attempt++) {
    await Bun.sleep(5000);
    wrong = await problemsOf([...wrong.keys()], differs);
  }
  if (wrong.size > 0)
    throw new Error(
      `the live site isn't the build:\n${[...wrong.values()].slice(0, 60).join("\n")}\n${wrong.size} files are wrong.\n\nGo back to the version before with:\n  ${wayBack}`,
    );
  console.warn(`\nPublished with the data of version ${version}. Every file on the live site matches the build.`); // prettier-ignore
}

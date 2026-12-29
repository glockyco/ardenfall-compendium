// Builds and publishes the site, then compares what is live with the build. It publishes only a commit whose
// checks have passed on GitHub. Nothing else asks for them, because a private repository has no protected branch.
//
//   bun run --cwd site deploy <documents of the beta> --dry-run   does everything except publishing
//   bun run --cwd site deploy <documents of the beta>             replaces the live site
//
// The build compares itself with the documents in `demo`. The documents of the beta show here that nothing
// from the beta is in it.
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { origin } from "../src/lib/site.ts";
import { releaseOf } from "./release.ts";

const flags = Bun.argv.slice(2);
const [beta, ...unknown] = flags.filter((flag) => flag !== "--dry-run");
if (!beta || beta.startsWith("-") || unknown.length > 0)
  throw new Error("usage: deploy <documents of the beta> [--dry-run]");
const dryRun = flags.includes("--dry-run");

const site = join(import.meta.dirname, "..");
const build = join(site, "build");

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
  const missing = file === "/404.html";
  const path = missing
    ? "/an-address-without-a-page"
    : file.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
  const response = await fetch(origin + path, {
    redirect: "manual",
    headers: { "Cache-Control": "no-cache" },
  });
  const expected = missing ? 404 : 200;
  if (response.status !== expected) return `${path} answers ${response.status}`;
  const built = await Bun.file(build + file).bytes();
  // Cloudflare adds its bot check to every page. The rest has to be the build.
  const live = file.endsWith(".html")
    ? new TextEncoder().encode((await response.text()).replace(botCheck, ""))
    : new Uint8Array(await response.arrayBuffer());
  return Buffer.compare(live, built) === 0 ? "" : `${path} differs from the build`;
}

/** What the live site gets wrong compared with the build. */
async function differences(): Promise<string[]> {
  const files = (await readdir(build, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name !== "_headers")
    .map((entry) => join(entry.parentPath, entry.name).slice(build.length));
  const wrong: string[] = [];
  // A few at a time, because the site has more files than one computer can ask for at once.
  const waiting = [...files];
  const ask = async () => {
    for (let file = waiting.pop(); file; file = waiting.pop())
      wrong.push(
        await differs(file).catch((error: unknown) => `${file} can't be read: ${String(error)}`),
      );
  };
  await Promise.all(Array.from({ length: 24 }, ask));
  return wrong.filter(Boolean);
}

/** Why a commit may not go live, or an empty text. */
async function problemOf(commit: string): Promise<string> {
  // The branch `demo` corrects the Demo's site. From here, an old state of it would replace those corrections.
  if (releaseOf(join(site, "demo")).game === "demo")
    return "The Demo's site goes live from the branch demo. This branch publishes only the full game.";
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
  const { versions } = (await Bun.$`wrangler deployments status --json`.cwd(site).json()) as { versions: { version_id: string }[] }; // prettier-ignore
  const [version, ...others] = versions;
  if (!version || others.length > 0) throw new Error("the live site isn't one single version");
  return version.version_id;
}

const commit = (await Bun.$`git rev-parse HEAD`.cwd(site).text()).trim();
const problem = await problemOf(commit);
if (problem && !dryRun) throw new Error(problem);
if (problem) console.warn(`This commit couldn't go live now. ${problem}`);
await run("bun", "run", "build");
await run("bun", "run", "leaks", resolve(beta));
// GitHub tests in Chromium only. What differs in Firefox and WebKit needs a display.
await run("bun", "run", "build:test");
await run("bun", "run", "test:browsers");

if (dryRun) {
  await run("wrangler", "deploy", "--dry-run");
  const wrong = await differences();
  console.warn(`\nDry run, nothing published. ${wrong.length} files differ from the live site.`);
} else {
  const before = await liveVersion();
  const subject = (await Bun.$`git log -1 --format=%s`.cwd(site).text()).trim();
  const wayBack = `cd site && bunx wrangler rollback ${before} --message "<reason>"`;
  console.warn(`\nThe way back to the version that is live now:\n  ${wayBack}`);
  await run("wrangler", "deploy", "--message", `${commit.slice(0, 12)} ${subject}`);
  // A new version can take minutes to reach every location.
  let wrong = await differences();
  for (let attempt = 1; wrong.length > 0 && attempt < 40; attempt++) {
    await Bun.sleep(5000);
    wrong = await differences();
  }
  if (wrong.length > 0)
    throw new Error(
      `the live site isn't the build:\n${wrong.join("\n")}\n\nGo back to the version before with:\n  ${wayBack}`,
    );
  console.warn("\nPublished. Every file on the live site matches the build.");
}

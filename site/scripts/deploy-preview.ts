// Publishes the site behind a password, for people who may see it before its release. GitHub builds the newest commit of
// `main`, tries every file without the password and uploads it, in `.github/workflows/deploy.yml`.
//
//   bun run --cwd site deploy:preview             replaces the preview
//   bun run --cwd site deploy:preview --dry-run   does everything here except publishing
//   bun run --cwd site deploy:preview --direct    builds and uploads from here, also a commit that isn't on `main`
//   bun run --cwd site deploy:preview --build     only builds and tries the password, as the workflow does
//
// It can't touch ardenfall.compendiums.org. It takes no name and no address, reads both from
// `preview/wrangler.toml`, and stops when that file shares one of them with `live/wrangler.toml` of the public site.
import { join } from "node:path";
import { protectedBuild as build } from "./build.ts";
import { addressOf, filesOf, missing, problemsOf } from "./files.ts";
import { gameData } from "./gamedata.ts";
import { currentCommit, problemOnGitHub, publishOnGitHub, run, uncommitted } from "./github.ts";
import { releaseOf } from "./release.ts";

const flags = Bun.argv.slice(2);
const [flag] = flags;
if (flags.length > 1 || (flag && !["--dry-run", "--direct", "--build"].includes(flag)))
  throw new Error("usage: deploy:preview [--dry-run | --direct | --build]");

const site = join(import.meta.dirname, "..");
const config = "preview/wrangler.toml";

interface Config {
  name: string;
  routes: { pattern: string }[];
}
const configOf = async (path: string) =>
  Bun.TOML.parse(await Bun.file(join(site, path)).text()) as Config;

/** The origin of the preview, after a check that it has nothing in common with the public site. */
async function previewOrigin(): Promise<string> {
  const [own, live] = await Promise.all([configOf(config), configOf("live/wrangler.toml")]);
  const taken = new Set(live.routes.map(({ pattern }) => pattern));
  const [route, ...others] = own.routes;
  if (!route || others.length > 0) throw new Error(`${config} has to name exactly one address`);
  if (own.name === live.name || taken.has(route.pattern))
    throw new Error(`${config} would replace the public site`);
  return `https://${route.pattern}`;
}

/** Why the preview can't be published from here now, or an empty text. */
async function problemHere(): Promise<string> {
  const changed = await uncommitted();
  if (changed)
    return `The preview has to come from a commit. Commit these changes, or use a clean clone:\n${changed}`;
  const secrets = await Bun.$`wrangler secret list --config ${config}`.cwd(site).nothrow().quiet();
  return secrets.exitCode === 0 && secrets.stdout.toString().includes('"PASSWORD"')
    ? ""
    : `Cloudflare has no password for the preview yet. Set it with:\n  cd site && bunx wrangler secret put PASSWORD --config ${config}`;
}

const request = (address: string, cookie = "") =>
  fetch(address, { redirect: "manual", headers: { "Cache-Control": "no-cache", Cookie: cookie } });

/** What anyone can open without the password. */
const openFiles = async (origin: string, files: readonly string[]) => {
  const open = await problemsOf(files, async (file) => {
    const path = addressOf(file);
    const response = await request(origin + path);
    const isRefused =
      response.status === 401 && (await response.text()).includes('type="password"');
    return isRefused ? "" : `${path} answers ${response.status} without the password`;
  });
  return [...open.values()];
};

/** Serves the build on this computer and tries every file without a password, with a wrong one and with the right one. */
async function checkLocally(files: readonly string[]) {
  const password = crypto.randomUUID();
  const probe = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = probe;
  await probe.stop();
  const origin = `http://127.0.0.1:${port}`;
  const server = Bun.spawn(
    ["node", "scripts/serve.ts", "--config", config, "--port", `${port}`, "--password", password],
    { cwd: site, stdio: ["ignore", "ignore", "inherit"] },
  );
  try {
    for (let tries = 0; !(await request(origin).catch(() => null)); tries++) {
      if (tries > 120 || server.exitCode !== null) throw new Error("the server didn't start");
      await Bun.sleep(500);
    }
    const enter = (typed: string) =>
      fetch(origin, { method: "POST", redirect: "manual", body: new URLSearchParams({ password: typed }) }); // prettier-ignore
    const wrong = await enter("a wrong password");
    if (wrong.status !== 401 || wrong.headers.has("Set-Cookie"))
      throw new Error("a wrong password opens the preview");
    if (!(await wrong.text()).includes(">That password is wrong.<"))
      throw new Error("the page doesn't say that a password is wrong");
    const right = await enter(password);
    const cookie = right.headers.get("Set-Cookie")?.split(";")[0];
    if (right.status !== 303 || !cookie)
      throw new Error(`the right password answers ${right.status}`);
    const forged = cookie.replace(/.$/, (last) => (last === "0" ? "1" : "0"));

    const problems = await openFiles(origin, files);
    const shut = await problemsOf(files, async (file) => {
      const path = addressOf(file);
      const refused = await request(origin + path, forged);
      await refused.body?.cancel();
      if (refused.status !== 401) return `${path} answers ${refused.status} to a forged cookie`;
      const response = await request(origin + path, cookie);
      const served = Buffer.from(await response.arrayBuffer());
      if (response.status !== (path === missing ? 404 : 200))
        return `${path} answers ${response.status} with the password`;
      if (!response.headers.get("X-Robots-Tag")?.includes("noindex"))
        return `${path} doesn't keep search engines away`;
      return served.equals(await Bun.file(build + file).bytes())
        ? ""
        : `${path} differs from the build`;
    });
    problems.push(...shut.values());
    if (problems.length > 0)
      throw new Error(`the password doesn't work:\n${problems.slice(0, 60).join("\n")}`);
    console.warn(`\nAll ${files.length} files need the password.`);
  } finally {
    server.kill();
    await server.exited;
  }
}

/** Builds the preview and tries the password on this computer. Returns its files. */
async function buildHere() {
  await run("bun", "run", "build", "--protected");
  const files = await filesOf(build);
  await checkLocally(files);
  return files;
}

async function publishFromHere() {
  const files = await buildHere();
  const { version } = releaseOf(gameData);
  const subject = (await Bun.$`git log -1 --format=${"%h %s"}`.cwd(site).text()).trim();
  await run("wrangler", "deploy", "--config", config, "--message", `${subject} (game ${version})`);
  return files;
}

/** Waits for the new version and then tries every file without the password. */
async function checkLive(origin: string, files: readonly string[]) {
  // A new address can take minutes to answer. One file shows when it does, because every request runs the Worker, and a
  // free account has 100,000 of those a day for all of its sites.
  let open = await openFiles(origin, files.slice(0, 1));
  for (let attempt = 1; open.length > 0 && attempt < 60; attempt++) {
    await Bun.sleep(5000);
    open = await openFiles(origin, files.slice(0, 1));
  }
  if (open.length === 0) open = await openFiles(origin, files);
  if (open.length > 0)
    throw new Error(
      `the preview isn't closed everywhere:\n${open.slice(0, 60).join("\n")}\n\nTake it down with:\n  cd site && bunx wrangler delete --config ${config}`,
    );
  console.warn(`\nPublished at ${origin}. Every file there needs the password.`);
}

const origin = await previewOrigin();
if (flag === "--build") await buildHere();
else if (flag === "--dry-run") {
  const problem = await problemHere();
  if (problem) console.warn(`This preview couldn't be published now. ${problem}`);
  await buildHere();
  await run("wrangler", "deploy", "--config", config, "--dry-run");
  console.warn(`\nDry run, nothing published. The preview would stand at ${origin}.`);
} else {
  const commit = await currentCommit();
  const problem = await (flag === "--direct" ? problemHere() : problemOnGitHub(commit));
  if (problem) throw new Error(problem);
  const files =
    flag === "--direct"
      ? await publishFromHere()
      : Object.keys((await publishOnGitHub("preview", commit)).hashes);
  await checkLive(origin, files);
}

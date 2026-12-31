// Builds the site of the full game and publishes it behind a password, for people who may see it before its release.
//
//   bun run --cwd site deploy:preview <snapshot> <capture of the map> <photos> --dry-run   does everything except publishing
//   bun run --cwd site deploy:preview <snapshot> <capture of the map> <photos>             replaces the preview
//
// <photos> is the folder of the chosen pictures, with a folder for each kind of page.
//
// It can't touch ardenfall.compendiums.org. It takes no name and no address, reads both from
// `preview/wrangler.toml`, and stops when that file shares one of them with `wrangler.toml` of the public site.
import { existsSync } from "node:fs";
import { rm, symlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { addressOf, filesOf, missing, problemsOf } from "./files.ts";
import { releaseOf } from "./release.ts";

const flags = Bun.argv.slice(2);
const dryRun = flags.includes("--dry-run");
const folders = flags.filter((flag) => flag !== "--dry-run");
const [snapshot, capture, photos] = folders;
if (
  !snapshot ||
  !capture ||
  !photos ||
  folders.length > 3 ||
  folders.some((folder) => folder.startsWith("-"))
)
  // prettier-ignore
  throw new Error("usage: deploy:preview <snapshot> <capture of the map> <photos> [--dry-run]");
for (const folder of folders)
  if (!existsSync(folder)) throw new Error(`there is no folder ${resolve(folder)}`);

const site = join(import.meta.dirname, "..");
const root = join(site, "..");
const documents = join(site, ".svelte-kit/preview-documents");
const build = join(site, ".svelte-kit/preview");
const config = "preview/wrangler.toml";

async function run(cwd: string, ...command: string[]) {
  console.warn(`\n> ${command.join(" ")}`);
  const code = await Bun.spawn(command, { cwd, stdio: ["inherit", "inherit", "inherit"] }).exited;
  if (code !== 0) throw new Error(`${command.join(" ")} failed with exit code ${code}`);
}

interface Config {
  name: string;
  routes: { pattern: string }[];
}
const configOf = async (path: string) =>
  Bun.TOML.parse(await Bun.file(join(site, path)).text()) as Config;

/** The origin of the preview, after a check that it has nothing in common with the public site. */
async function previewOrigin(): Promise<string> {
  const [own, live] = await Promise.all([configOf(config), configOf("wrangler.toml")]);
  const taken = new Set(live.routes.map(({ pattern }) => pattern));
  const [route, ...others] = own.routes;
  if (!route || others.length > 0) throw new Error(`${config} has to name exactly one address`);
  if (own.name === live.name || taken.has(route.pattern))
    throw new Error(`${config} would replace the public site`);
  return `https://${route.pattern}`;
}

/** Why the preview can't be published now, or an empty text. */
async function problemOf(): Promise<string> {
  const changed = await Bun.$`git status --porcelain`.cwd(site).text();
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
const openFiles = (origin: string, files: readonly string[]) =>
  problemsOf(files, async (file) => {
    const path = addressOf(file);
    const response = await request(origin + path);
    const isRefused =
      response.status === 401 && (await response.text()).includes('type="password"');
    return isRefused ? "" : `${path} answers ${response.status} without the password`;
  });

/** Serves the build on this computer and tries every file without a password, with a wrong one and with the right one. */
async function checkLocally(files: readonly string[]) {
  const password = crypto.randomUUID();
  const probe = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = probe;
  await probe.stop();
  const origin = `http://127.0.0.1:${port}`;
  const server = Bun.spawn(
    ["wrangler", "dev", "--config", config, "--ip", "127.0.0.1", "--port", `${port}`, "--var", `PASSWORD:${password}`], // prettier-ignore
    { cwd: site, stdio: ["ignore", "ignore", "inherit"] },
  );
  try {
    for (let tries = 0; !(await request(origin).catch(() => null)); tries++) {
      if (tries > 120 || server.exitCode !== null) throw new Error("wrangler dev didn't start");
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
    problems.push(
      ...(await problemsOf(files, async (file) => {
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
      })),
    );
    if (problems.length > 0)
      throw new Error(`the password doesn't work:\n${problems.slice(0, 60).join("\n")}`);
    console.warn(`\nAll ${files.length} files need the password.`);
  } finally {
    server.kill();
    await server.exited;
  }
}

const origin = await previewOrigin();
const problem = await problemOf();
if (problem && !dryRun) throw new Error(problem);
if (problem) console.warn(`This preview couldn't be published now. ${problem}`);

await run(root, "bun", "run", "pipeline/src/publish.ts", "protected", resolve(snapshot), "pipeline/plays-full", "pipeline/guides-full", resolve(capture), documents); // prettier-ignore
const { game, version } = releaseOf(documents);
if (game !== "main") throw new Error(`${snapshot} is no export of the full game`);
// A publication leaves the photos of the one before.
await rm(join(documents, "photos"), { force: true });
await symlink(resolve(photos), join(documents, "photos"));
await run(site, "bun", "run", "build:full", documents, join(resolve(snapshot), "images"), build);
const files = await filesOf(build);
await checkLocally(files);

if (dryRun) {
  await run(site, "wrangler", "deploy", "--config", config, "--dry-run");
  console.warn(`\nDry run, nothing published. The preview would stand at ${origin}.`);
} else {
  const commit = (await Bun.$`git log -1 --format=${"%h %s"}`.cwd(site).text()).trim();
  await run(site, "wrangler", "deploy", "--config", config, "--message", `${commit} (game ${version})`); // prettier-ignore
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

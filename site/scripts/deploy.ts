// Builds and publishes the site, then compares what is live with the build. It publishes only a commit that
// is on GitHub, because the push has run every check on it.
//
//   bun run --cwd site deploy <documents of the beta> --dry-run   does everything except publishing
//   bun run --cwd site deploy <documents of the beta>             replaces the live site
//
// The build compares itself with the documents in `demo`. The documents of the beta show here that nothing
// from the beta is in it.
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { origin } from "../src/lib/site.ts";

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
    .filter((entry) => entry.isFile() && !/^_(?:headers|redirects)$/.test(entry.name))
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

if (!dryRun) {
  const changed = await Bun.$`git status --porcelain -- .`.cwd(site).text();
  if (changed)
    throw new Error(`commit these changes first, so the live site has a commit:\n${changed}`);
  const commit = (await Bun.$`git rev-parse HEAD`.cwd(site).text()).trim();
  const pushed = (await Bun.$`git ls-remote origin main`.cwd(site).text()).split("\t")[0];
  if (commit !== pushed) throw new Error("push this commit first, because the push tests it");
}
await run("bun", "run", "build");
await run("bun", "run", "leaks", resolve(beta));

if (dryRun) {
  await run("wrangler", "deploy", "--dry-run");
  const wrong = await differences();
  console.warn(`\nDry run, nothing published. ${wrong.length} files differ from the live site.`);
} else {
  await run("wrangler", "deploy");
  // A new version can take minutes to reach every location.
  let wrong = await differences();
  for (let attempt = 1; wrong.length > 0 && attempt < 40; attempt++) {
    await Bun.sleep(5000);
    wrong = await differences();
  }
  if (wrong.length > 0) throw new Error(`the live site isn't the build:\n${wrong.join("\n")}`);
  console.warn("\nPublished. Every file on the live site matches the build.");
}

// Builds and publishes the site, then compares what is live with the build. It publishes only a commit that
// is on GitHub, because the push has run every check on it.
//
//   bun run --cwd site deploy --dry-run   does everything except publishing
//   bun run --cwd site deploy             replaces the live site
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { origin } from "../src/lib/site.ts";

const flags = Bun.argv.slice(2);
const unknown = flags.filter((flag) => flag !== "--dry-run");
if (unknown.length > 0) throw new Error(`unknown argument: ${unknown.join(" ")}`);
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

/** What the live site gets wrong compared with the build. */
async function differences(): Promise<string[]> {
  const files = (await readdir(build, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name !== "_headers")
    .map((entry) => join(entry.parentPath, entry.name).slice(build.length));
  const wrong = await Promise.all(
    files
      .map(async (file) => {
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
      })
      .map((check, index) =>
        check.catch((error: unknown) => `${files[index]} can't be read: ${String(error)}`),
      ),
  );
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
await run("bun", "run", "compare", "none");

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

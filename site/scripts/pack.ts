// Packs a finished build for the workflow that publishes it, with the checksums of its files.
//
//   bun run scripts/pack.ts site|preview <folder>   writes site.tar and hashes.json into the folder
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { protectedBuild, publicBuild } from "./build.ts";
import { hashesOf } from "./files.ts";

const site = join(import.meta.dirname, "..");
const targets = {
  site: { config: "live/wrangler.toml", build: publicBuild },
  preview: { config: "preview/wrangler.toml", build: protectedBuild },
};

const [name, folder] = Bun.argv.slice(2);
if ((name !== "site" && name !== "preview") || !folder)
  throw new Error("usage: pack site|preview <folder>");
const { config, build } = targets[name];
const settings = Bun.TOML.parse(await Bun.file(join(site, config)).text()) as {
  main?: string;
  assets: { directory: string };
  build?: { command: string };
};
const packed = await mkdtemp(join(tmpdir(), "ardenfall-pack-"));
try {
  settings.assets.directory = "./build";
  await cp(build, join(packed, "build"), { recursive: true });
  if (settings.main) {
    // The job that uploads has the token, so it gets one finished script and runs no command of ours.
    await Bun.$`wrangler deploy --dry-run --config ${config} --outdir ${join(packed, "code")}`.cwd(
      site,
    );
    settings.main = `code/${settings.main.replace(/\.ts$/, ".js")}`;
    delete settings.build;
    Object.assign(settings, {
      no_bundle: true,
      find_additional_modules: true,
    });
  }
  await Bun.write(join(packed, "wrangler.json"), JSON.stringify(settings, null, 2));
  await Bun.$`tar -cf ${join(folder, "site.tar")} -C ${packed} .`;
  await Bun.write(join(folder, "hashes.json"), JSON.stringify(await hashesOf(build)));
} finally {
  await rm(packed, { recursive: true });
}

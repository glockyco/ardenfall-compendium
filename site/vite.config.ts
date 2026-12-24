import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { existsSync } from "node:fs";
import { defineConfig } from "vite";

// Without this folder of documents the build is the public site. With it, it is the full compendium,
// which must stay behind a password. `bun run build:full` sets it.
const documents = process.env.COMPENDIUM_DOCUMENTS;
const full = documents !== undefined;
if (full && !existsSync(`${documents}/items`)) {
  throw new Error(`COMPENDIUM_DOCUMENTS names "${documents}", which holds no folder "items"`);
}
// Never the folder that wrangler.toml publishes.
const output = process.env.COMPENDIUM_OUTPUT ?? "../snapshots/site";

export default defineConfig({
  // An icon that stands twice on a page is cheaper as one file than as text in the page.
  build: { assetsInlineLimit: 0 },
  define: { __FULL__: JSON.stringify(full) },
  plugins: [
    // Not even the styles of the full compendium get into the public build.
    !full && {
      name: "public-without-full",
      enforce: "pre",
      resolveId: (source) => (source.startsWith("#lib/full/") ? "\0no-full" : undefined),
      load: (id) => (id === "\0no-full" ? "export default undefined" : undefined),
    },
    sveltekit({
      // Every page is a file. An address without one gets the prerendered 404.html, which
      // `not_found_handling` in wrangler.toml serves with status 404.
      adapter: adapter(full ? { pages: output } : {}),
      // The public build doesn't even see the pages of the full one.
      files: { routes: full ? "src/routes" : "src/routes/(public)" },
      // The 404 page answers at any depth, so its files need addresses from the root.
      paths: { relative: false },
      prerender: { entries: ["*"] },
      // The whole style sheet is smaller than the request it would cost.
      inlineStyleThreshold: 20_000,
    }),
  ],
});

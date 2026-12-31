import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { readdirSync, readFileSync, rmdirSync, rmSync } from "node:fs";
import { availableParallelism } from "node:os";
import { basename, dirname, join } from "node:path";
import { defineConfig } from "vite";
import { publicProblem, releaseOf } from "./scripts/release.ts";

// `build` makes the public site from the documents in `demo`. `build:full` names the documents of the full
// compendium, which must stay behind a password, and where the site goes. An empty variable counts as none.
const documents = (process.env.COMPENDIUM_DOCUMENTS ||= join(import.meta.dirname, "demo"));
process.env.COMPENDIUM_IMAGES ||= join(documents, "images");
const output = process.env.COMPENDIUM_OUTPUT;
const release = releaseOf(documents);
// wrangler.toml publishes the folder `build`, so nothing else may get there.
if (!output) {
  const problem = publicProblem(documents);
  if (problem) throw new Error(`the public site can't show this: ${problem}`);
}

/**
 * Every link loads a whole page (`data-sveltekit-reload` in app.html), so nobody asks for the data of a page as a file
 * of its own. SvelteKit writes one for each page and has no setting against it.
 */
function pagesOnly(options: Parameters<typeof adapter>[0]) {
  const { name, adapt } = adapter(options);
  return {
    name,
    async adapt(builder: Parameters<typeof adapt>[0]) {
      await adapt(builder);
      const folder = options?.pages ?? "build";
      for (const file of readdirSync(folder, { recursive: true, encoding: "utf8" }))
        if (basename(file) === "__data.json") {
          rmSync(join(folder, file));
          // Most of these folders hold nothing else.
          const own = dirname(join(folder, file));
          if (readdirSync(own).length === 0) rmdirSync(own);
        }
    },
  };
}

/**
 * Keeps only one side of `{#if isIndexed} ... {:else} ... {/if}` before Svelte sees the page. Svelte marks every condition
 * in the finished page, so a sentence for the preview would change the public pages too.
 */
const oneAudience = {
  name: "one audience",
  markup: ({ content }: { content: string }) => ({
    code: content.replace(
      /\{#if isIndexed\}((?:(?!\{[#/]if)[^])*)\{:else\}((?:(?!\{[#/]if)[^])*)\{\/if\}/g,
      (_, open: string, closed: string) => (release.audience === "public" ? open : closed),
    ),
  }),
};

export default defineConfig({
  // An icon that stands twice on a page is cheaper as one file than as text in the page.
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: {
      checks: { circularDependency: true },
      onLog(level, log, print) {
        const circle = log.code === "CIRCULAR_DEPENDENCY" ? (log.ids ?? []) : [];
        // These modules build maps from the documents while they load. In a circle, one can read the map of another
        // before it is there. A component may contain itself.
        if (circle.length > 0 && circle.every((id) => id.endsWith(".server.ts")))
          throw new Error(`server modules import each other in a circle: ${log.message}`);
        if (circle.length === 0) print(level, log);
      },
    },
  },
  define: {
    __INDEXED__: JSON.stringify(release.audience === "public"),
    __DEMO__: JSON.stringify(release.game === "demo"),
    __DESCRIBED__: JSON.stringify({ version: release.version, exported: release.exported }),
    __CHARACTER__: readFileSync(join(documents, "character.json"), "utf8"),
  },
  // The guide shows icons from here. The dev server gives out no file of a folder that it doesn't know.
  server: { fs: { allow: [join(import.meta.dirname, "demo")] } },
  plugins: [
    sveltekit({
      preprocess: oneAudience,
      // Every page is a file. An address without one gets the prerendered 404.html, which
      // `not_found_handling` in wrangler.toml serves with status 404.
      // A site without the page about the rules leaves its route out, which isn't `strict`.
      // `compare.ts` sees when the page of a document is missing.
      adapter: pagesOnly({ ...(output ? { pages: output } : {}), strict: false }),
      // The 404 page answers at any depth, so its files need addresses from the root.
      paths: { relative: false },
      // Most of the time goes into pictures, which are drawn outside of the thread of the pages.
      prerender: { entries: ["*"], concurrency: availableParallelism() },
      // On a slow phone, a page with its styles inside shows text more than a second earlier than one that waits for a
      // style sheet. The page after it is only about 50 ms slower.
      inlineStyleThreshold: 20_000,
    }),
  ],
});

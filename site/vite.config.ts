import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import { hasQuestPages, publicProblem, releaseOf } from "./scripts/release.ts";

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

export default defineConfig({
  // An icon that stands twice on a page is cheaper as one file than as text in the page.
  build: { assetsInlineLimit: 0 },
  define: {
    __INDEXED__: JSON.stringify(release.audience === "public"),
    __DEMO__: JSON.stringify(release.game === "demo"),
    __QUEST_PAGES__: JSON.stringify(hasQuestPages(release)),
    __CHARACTER__: readFileSync(join(documents, "character.json"), "utf8"),
  },
  plugins: [
    sveltekit({
      // Every page is a file. An address without one gets the prerendered 404.html, which
      // `not_found_handling` in wrangler.toml serves with status 404.
      // A site without the guide or without pages of the quests leaves their routes out, which isn't `strict`.
      // `compare.ts` sees that no other page is missing.
      adapter: adapter({ ...(output ? { pages: output } : {}), strict: false }),
      // The 404 page answers at any depth, so its files need addresses from the root.
      paths: { relative: false },
      prerender: { entries: ["*"] },
      // The whole style sheet is smaller than the request it would cost.
      inlineStyleThreshold: 20_000,
    }),
  ],
});

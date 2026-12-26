import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { join } from "node:path";
import { defineConfig } from "vite";
import { hasQuestPages, publicProblem, releaseOf } from "./scripts/release.ts";
import { guidePath } from "./src/lib/site.ts";

// `build` makes the public site from the documents in `demo`. `build:full` names the documents of the full
// compendium, which must stay behind a password, and where the site goes. An empty variable counts as none.
const documents = (process.env.COMPENDIUM_DOCUMENTS ||= join(import.meta.dirname, "demo"));
process.env.COMPENDIUM_IMAGES ||= join(documents, "images");
const output = process.env.COMPENDIUM_OUTPUT;
const release = releaseOf(documents);
const questPages = hasQuestPages(release);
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
    __QUEST_PAGES__: JSON.stringify(questPages),
  },
  plugins: [
    sveltekit({
      // Every page is a file. An address without one gets the prerendered 404.html, which
      // `not_found_handling` in wrangler.toml serves with status 404.
      // Without pages of the quests their routes stay empty, and `compare.ts` sees that no other is missing.
      adapter: adapter({ ...(output ? { pages: output } : {}), strict: questPages }),
      // The 404 page answers at any depth, so its files need addresses from the root.
      paths: { relative: false },
      prerender: {
        entries: ["*"],
        // With pages of the quests, one of them stands in place of the guide, as `src/hooks.ts` says.
        handleUnseenRoutes: ({ routes, message }) => {
          if (!questPages || routes.some((route) => route !== `/(public)${guidePath}`))
            throw new Error(message);
        },
        // Home leads to the parts of the guide, which the page of the same quest doesn't have.
        handleMissingId: ({ path, message }) => {
          if (!questPages || path !== guidePath) throw new Error(message);
        },
      },
      // The whole style sheet is smaller than the request it would cost.
      inlineStyleThreshold: 20_000,
    }),
  ],
});

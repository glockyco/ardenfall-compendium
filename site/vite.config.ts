import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // An icon that stands twice on a page is cheaper as one file than as text in the page.
  build: { assetsInlineLimit: 0 },
  plugins: [
    sveltekit({
      // Every page is a file. An address without one gets the prerendered 404.html, which
      // `not_found_handling` in wrangler.toml serves with status 404.
      adapter: adapter(),
      // The 404 page answers at any depth, so its files need addresses from the root.
      paths: { relative: false },
      prerender: { entries: ["*"] },
      // The whole style sheet is smaller than the request it would cost.
      inlineStyleThreshold: 20_000,
    }),
  ],
});

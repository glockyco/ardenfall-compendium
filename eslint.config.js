import js from "@eslint/js";
import tseslint from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import globals from "globals";

export default tseslint.config(
  {
    ignores: [
      "node_modules/",
      ".worktrees/",
      "worktrees/",
      "**/.svelte-kit/",
      "site/build/",
      "site/.wrangler/",
      "site/test-results/",
      "mod/bin/",
      "mod/obj/",
      "mod/libs/",
      "snapshots/",
      "spikes/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        projectService: true,
        extraFileExtensions: [".svelte"],
      },
    },
  },
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...globals.bunBuiltin },
    },
  },
  {
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    // Links on the pages come from typed content and can carry a `#` fragment. The rule
    // `svelte/no-navigation-without-resolve` reports such an `href` although it is right
    // (https://github.com/sveltejs/eslint-plugin-svelte/issues/1353), so it skips links and
    // checks only `goto()`, `pushState()` and `replaceState()`. It reads the route types that
    // `svelte-kit sync` generates and misses violations without them, so `bun run lint` syncs first.
    files: ["**/*.svelte", "**/*.svelte.ts"],
    rules: {
      "svelte/no-at-html-tags": "error",
      "svelte/no-navigation-without-resolve": [
        "error",
        {
          ignoreLinks: true,
          ignoreGoto: false,
          ignorePushState: false,
          ignoreReplaceState: false,
        },
      ],
    },
  },
);

import js from "@eslint/js";
import tseslint from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import globals from "globals";

/**
 * Spaces come from the scale in `site/src/app.css`. Without a check every component had numbers of its own, and lists
 * stood closer to their headings than their rows to each other. Below 0.25rem a value corrects how a letter or a line
 * looks, a negative one undoes a padding, and above 3rem it is a position in a picture.
 */
const spaces = {
  create: (context) => ({
    SvelteStyleElement(node) {
      const css = context.sourceCode.getText(node);
      const declarations =
        /(?<![\w-])(?:(?:row-|column-)?gap|(?:margin|padding)(?:-[a-z]+)*)\s*:([^;}]*)/g;
      for (const { 0: whole, 1: value, index } of css.matchAll(declarations))
        for (const [size, number] of value
          .replace(/\w*\(.*\)/g, "")
          .matchAll(/(?<![\w.-])([\d.]+)rem\b/g))
          if (Number(number) >= 0.25 && Number(number) <= 3)
            context.report({
              loc: context.sourceCode.getLocFromIndex(node.range[0] + index),
              message: `${size} in "${whole.trim()}" isn't on the scale. Take a \`--space\` of app.css.`,
            });
    },
  }),
};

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
  { plugins: { site: { rules: { spaces } } } },
  {
    // Links on the pages come from typed content and can carry a `#` fragment. The rule
    // `svelte/no-navigation-without-resolve` reports such an `href` although it is right
    // (https://github.com/sveltejs/eslint-plugin-svelte/issues/1353), so it skips links and
    // checks only `goto()`, `pushState()` and `replaceState()`. It reads the route types that
    // `svelte-kit sync` generates and misses violations without them, so `bun run lint` syncs first.
    files: ["**/*.svelte", "**/*.svelte.ts"],
    rules: {
      "svelte/no-at-html-tags": "error",
      "site/spaces": "error",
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

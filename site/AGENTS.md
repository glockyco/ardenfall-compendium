# Site guide

The public website for players: SvelteKit, prerendered to files, served by Cloudflare without code. The [pipeline](../pipeline/AGENTS.md) writes the documents that it shows. The comments at the top of the files in `src/lib` explain how each part works.

Read the skill for your task first:

- Text that a reader sees: [`site-text`](../.omp/skills/site-text/SKILL.md)
- Layout, styles, pictures, maps or motion: [`site-design`](../.omp/skills/site-design/SKILL.md)
- New documents of the Demo, a deployment or a rollback: [`site-release`](../.omp/skills/site-release/SKILL.md)

## Commands

- `bun run --cwd site check` checks the types.
- `bun run --cwd site dev` serves the Demo's site and shows a change of a component, a style or a text at once. Reload the page after a change in a `.server.ts` file, and restart the command after new documents. Use it to work on the look, and `build` for the tests.
- `bun run --cwd site build` makes the public site from `demo`, and `build:test` the full one from the invented documents in [`tests/full`](tests/full). The tests read these finished files, so run both after a change.
- `bun run --cwd site test:built` checks the files in seconds. `visit` opens every page in Chromium and finds script errors, missing files, broken words, texts that something cuts off, pages that are too wide and a home that is too heavy for a phone. `test` uses the pages in Chromium, and `test:browsers` in Firefox and WebKit. Append a file name to run one test. Install the browsers with `bunx playwright install`.
- `bun run --cwd site build:full snapshots/published snapshots/snapshots/<snapshot>/images` makes the site of the full game in `snapshots/site`. Then run `bun run scripts/visit.ts ../snapshots/site` in `site`, because only this build has the real pictures. The build stops when a question in [`questions.ts`](scripts/questions.ts) no longer finds its answer through the search. Its documents come from the unreleased game, so never publish that folder without a password in front of it.
- `bun run --cwd site deploy:preview <snapshot> <capture of the map> <photos> --dry-run` builds the site of the full game from the current commit and tries on this computer that every file needs the password. Without `--dry-run` it also publishes it for the people who may see it before the release, so ask first. It can't replace ardenfall.compendiums.org: it has a Worker and an address of its own in [`preview/wrangler.toml`](preview/wrangler.toml), takes neither as an option and stops when one of them is the public site's. [`site-release`](../.omp/skills/site-release/SKILL.md) says how to set the password.

## Facts and documents

- Publish facts from the released Demo only, until the game is released. Keep names, numbers and pictures of the full game out of `demo` and the texts of the Demo's site. Tests use invented documents.
- Never edit `demo` by hand. It comes from a publication, as `site-release` describes.
- Fix the wording of a document in `pipeline/src/publish`. The site shows it as it is. To decide something, read the facts beside a text and never search the text with a pattern.
- A number that depends on an attribute or a skill has its formula in the documents. Calculate it with [`scaling.ts`](../pipeline/src/rules/scaling.ts), for the reader's character, on every page and in every list.
- A list and a page that give the same number take it from the same function.
- Written texts are in [`src/lib/guide`](src/lib/guide) and [`pipeline/guides`](../pipeline/guides). A number that the documents hold comes in through a parameter and never stands in the text. [`sources.md`](src/lib/guide/sources.md) names the evidence for the rest, so change both together. When no source settles a fact, play it in the Demo first or leave it out.

## Links and pages

- Link to an item, person or creature, quest, faction, spot of a place or rule only through `itemUrl`, `castUrl`, `questUrl`, `factionUrl`, `placePath` and `ruleUrl`. They know what has no page and which part to open.
- Keep the id of a part when its title changes, because links from outside lead there.
- One code base makes the site of the Demo and that of the full game. Ask [`build.ts`](src/lib/build.ts) for what you mean: `isDemo` for the game in the texts, `isIndexed` for who may see it. While only people with the password see the site, no page may lead to the public list of mistakes or to our Steam guide, and `compare.ts` checks that. In a page, write such a sentence as `{#if isIndexed} ... {:else} ... {/if}`, which `vite.config.ts` settles before Svelte does.
- Every page works without scripts. Style a part that needs them for both `scripting: none` and `.scriptless`.
- A new kind of page needs an entry in [`indexed.server.ts`](src/lib/full/indexed.server.ts) and [`search.server.ts`](src/lib/full/search.server.ts), its picture for links in [`previews.server.ts`](src/lib/full/previews.server.ts) and its card in [`tips.server.ts`](src/lib/full/tips.server.ts). A page without documents goes into [`pages`](src/lib/site.ts). One that search engines should skip must not pass `path` to `Head`.
- In the Demo, what comes of an ending stays inside the folded parts. Keep it out of tiles, map labels, picture texts and descriptions.

## Tests

- A check that needs no browser goes into [`facts.test.ts`](tests/facts.test.ts) when a document has the right value, into [`sense.ts`](scripts/sense.ts) when the text of one page shows the fault, into [`pairs.ts`](scripts/pairs.ts) when two pages or documents have to agree, and else into [`built.test.ts`](tests/built.test.ts). Find a part of a page by its id and not by its heading. Before a release and after a new export, read what [`patterns.ts`](scripts/patterns.ts) prints, because no check knows whether a sentence is worth reading.
- [`visit.ts`](scripts/visit.ts) finds what depends on the content of a page, and so it opens all of them. [`look.e2e.ts`](tests/look.e2e.ts) finds what depends on a component, such as a covered text or a cut ring. It opens the few pages that [`sample.ts`](tests/sample.ts) picks from the builds, so a new component or kind of page is among them by itself.
- Wait in a browser test for a state, not for a time or a quiet network. A click waits until its button works. A key, a focus or a script in the page doesn't, so call `expectLive` first. Stop the clock of the page with `page.clock` for something that must not happen. A test that moves a map takes `mapTest`.
- Repeat a new or repaired browser test with `--repeat-each` while the page is slowed, such as with a held response or `Emulation.setCPUThrottlingRate`, because GitHub's computers are several times slower.
- Mark a test `everywhere` only for a fault that would break the site in Firefox or WebKit. Run those while the display is awake, because macOS misplaces WebKit's clicks when it sleeps.
- [`drawn.ts`](tests/drawn.ts) judges the pixels of a map, because Firefox has painted right positions in the wrong place.

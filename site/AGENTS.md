# Site guide

The public website for players: SvelteKit, prerendered to files, served by Cloudflare without code. The [pipeline](../pipeline/AGENTS.md) writes the documents that it shows. The comments at the top of the files in `src/lib` explain how each part works.

Read the skill for your task first:

- Text that a reader sees: [`site-text`](../.omp/skills/site-text/SKILL.md)
- Layout, styles, pictures, maps or motion: [`site-design`](../.omp/skills/site-design/SKILL.md)
- New documents, a deployment, a rollback or the preview: [`site-release`](../.omp/skills/site-release/SKILL.md)

## Commands

- `bun run --cwd site check` checks the types.
- `bun run --cwd site dev` serves the site and shows a change of a component, a style or a text at once. Reload the page after a change in a `.server.ts` file, and restart the command after new documents. Use it to work on the look, and `build` for the tests.
- `bun run --cwd site build` makes the public site from `game-data`, and `build:test` one from the invented documents in [`tests/full`](tests/full). The tests read these finished files, so run both after a change.
- `bun run --cwd site test:built` checks the files in seconds. `visit` opens every page in Chromium and finds script errors, missing files, broken words, texts that something cuts off, pages that are too wide and a home that is too heavy for a phone. `test` uses the pages in Chromium, and `test:browsers` in Firefox and WebKit. Append a file name to run one test. Install the browsers with `bunx playwright install`.
- `bun run --cwd site build <documents> snapshots/snapshots/<snapshot>/images <output>` makes the site of a publication that nobody has taken into `game-data`. Add `--protected` for the site that only people with the password see. The build stops when a question in [`questions.ts`](scripts/questions.ts) no longer finds its answer through the search. Then run `bun run scripts/visit.ts <output>` in `site`.
- `bun run --cwd site deploy --dry-run` and `deploy:preview --dry-run` do everything but publish. The first is for the public site in [`live/wrangler.toml`](live/wrangler.toml), the second for the preview behind a password in [`preview/wrangler.toml`](preview/wrangler.toml). Both build from `game-data`. Ask before you run one without `--dry-run`, and follow [`site-release`](../.omp/skills/site-release/SKILL.md).

## Facts and documents

- `deploy` refuses until `isReleased` in [`release.ts`](scripts/release.ts) is true. Change it only once the developers and Johann have agreed that the full game may go public. Tests use invented documents.
- Never edit `game-data` by hand. It comes from a publication, as `site-release` describes.
- Take `game-data` again once for a group of merged branches and never in a branch, because each take adds its changed pictures and documents to the history for good. Whoever merges the branches does it, before the push, and commits the folder alone. The build and its tests fail until then when the merged code reads a member that the old documents lack.
- To check the pages of a branch whose documents changed, publish them into `snapshots/`, link the chosen pictures there as `photos`, and build that folder with `build <documents> <images> <output>`. For `dev`, name the two folders in `COMPENDIUM_DOCUMENTS` and `COMPENDIUM_IMAGES`. A change of the site alone needs neither, because `dev` and `build` read `game-data`.
- Fix the wording of a document in `pipeline/src/publish`. The site shows it as it is. To decide something, read the facts beside a text and never search the text with a pattern.
- A number that depends on an attribute or a skill has its formula in the documents. Calculate it with [`scaling.ts`](../pipeline/src/rules/scaling.ts), for the reader's character, on every page and in every list.
- A list and a page that give the same number take it from the same function.
- Written texts are in [`src/lib/guide`](src/lib/guide) and [`pipeline/guides-full`](../pipeline/guides-full). A number that the documents hold comes in through a parameter and never stands in the text. When no source settles a fact, play it first or leave it out.

## Links and pages

- Link to an item, person or creature, quest, faction, spot of a place or rule only through `itemUrl`, `castUrl`, `questUrl`, `factionUrl`, `placePath` and `ruleUrl`. They know what has no page and which part to open.
- Keep the id of a part when its title changes, because links from outside lead there.
- `isIndexed` in [`build.ts`](src/lib/build.ts) says who may see the site. While only people with the password see it, no page may lead to the public list of mistakes or to our Steam guide, and `compare.ts` checks that. In a page, write such a sentence as `{#if isIndexed} ... {:else} ... {/if}`, which `vite.config.ts` settles before Svelte does.
- Every page works without scripts. Style a part that needs them for both `scripting: none` and `.scriptless`.
- A new kind of page needs an entry in [`indexed.server.ts`](src/lib/full/indexed.server.ts) and [`search.server.ts`](src/lib/full/search.server.ts), its picture for links in [`previews.server.ts`](src/lib/full/previews.server.ts) and its card in [`tips.server.ts`](src/lib/full/tips.server.ts). A page without documents goes into [`pages`](src/lib/site.ts). One that search engines should skip must not pass `path` to `Head`.
- An address that goes away needs a line in [`_redirects`](static/_redirects) that leads to the closest page. The build stops when a target doesn't exist.

## Tests

- A check that needs no browser goes into [`facts.test.ts`](tests/facts.test.ts) when a document has the right value, into [`sense.ts`](scripts/sense.ts) when the text of one page shows the fault, into [`pairs.ts`](scripts/pairs.ts) when two pages or documents have to agree, and else into [`built.test.ts`](tests/built.test.ts). Find a part of a page by its id and not by its heading. Before a release and after a new export, read what [`patterns.ts`](scripts/patterns.ts) prints, because no check knows whether a sentence is worth reading.
- [`visit.ts`](scripts/visit.ts) finds what depends on the content of a page, and so it opens all of them. [`look.e2e.ts`](tests/look.e2e.ts) finds what depends on a component, such as a covered text or a cut ring. It opens the few pages that [`sample.ts`](tests/sample.ts) picks from the builds, so a new component or kind of page is among them by itself.
- Wait in a browser test for a state, not for a time or a quiet network. A click waits until its button works. A key, a focus or a script in the page doesn't, so call `expectLive` first. Stop the clock of the page with `page.clock` for something that must not happen. A test that moves a map takes `mapTest`.
- Repeat a new or repaired browser test with `--repeat-each` while the page is slowed, such as with a held response or `Emulation.setCPUThrottlingRate`, because GitHub's computers are several times slower.
- Mark a test `everywhere` only for a fault that would break the site in Firefox or WebKit. Run those while the display is awake, because macOS misplaces WebKit's clicks when it sleeps.
- [`drawn.ts`](tests/drawn.ts) judges the pixels of a map, because Firefox has painted right positions in the wrong place.

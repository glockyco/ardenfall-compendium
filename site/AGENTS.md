# Site instructions

The public site for players: SvelteKit, prerendered to files, served by Cloudflare without code.

- Publish facts from the released Demo only, until the game is released. Text on the pages follows `skill://user-text`.
- [`src/lib/guide/sources.md`](src/lib/guide/sources.md) names the evidence for the guide in [`content.ts`](src/lib/guide/content.ts). Change both together. When no source settles a fact that a reader needs, play it in the Demo before you write it. Until then leave it out. The page never says what was or wasn't tried, how a fact was found or what the guide lacks. That belongs in `sources.md`.
- Outcomes of the endings stay inside the folded parts. Tiles, map labels, picture texts and descriptions must not give them away, and neither must a picture outside them.
- Every page prerenders and works without scripts. Scripts are off by default in [`+layout.ts`](<src/routes/(public)/+layout.ts>). A page that needs them turns them on for itself and says why.
- One code base makes two sites. `build` makes the public one from [`(public)`](<src/routes/(public)>) and needs no data. `build:full` adds [`(full)`](<src/routes/(full)>), whose pages come from a closed beta: `bun run --cwd site build:full snapshots/published snapshots/snapshots/<snapshot>/images`, with both paths absolute or relative to `site`. It writes to `snapshots/site`. Never publish that folder without a password in front of it.
- Never write a name, number or picture from the beta into a tracked file. The tests use the invented documents in [`tests/full`](tests/full). `bun run --cwd site leaks <documents>` compares the public build with real ones.
- Put what only the full site shows outside `(full)`, such as a menu entry, behind `full` from [`build.ts`](src/lib/build.ts).
- An item page holds the best sources of each version. The rest is in its `sources.json`, which loads when the reader opens the list, and on its `all` page for a reader without scripts. Words come from the documents of `pipeline/src/publish`, so fix a wording there.
- [`kinds.ts`](src/lib/full/kinds.ts) sorts every type of item into a list, and [`lists.server.ts`](src/lib/full/lists.server.ts) gives each list its columns. A type without a list fails the build.
- The search compares the names in `search.json`, which loads when a reader opens the search. A new kind of page adds its entries in [`search.server.ts`](src/lib/full/search.server.ts). Set `placePages` there once places have pages.
- Every page of the full site loads scripts for the search, except the `all` pages.
- Add a page to [`pages`](src/lib/site.ts), which feeds the sitemap. A page that isn't listed must not pass `path` to `Head`, so that search engines skip it.
- Colours, sizes, spaces and tones are custom properties in [`app.css`](src/app.css). Meet WCAG 2.2 AA from 320 to 1920 px, also for text over a picture.
- Never use the game's or the studio's logo, or the key art that contains it. The site has its own name in `Lockup` and its own mark in `Mark`, which [`favicon.svg`](static/favicon.svg) repeats. Credit the studio for every picture in the footer.
- `--beam` is the light. Use it for the next thing to click, the place being read about and focus, never as decoration. `--crimson` fills whole areas. The display face is for names and headings from 1.1875 rem, and Alegreya Sans for everything else.
- Write like a wiki: name the people, places and numbers. No teasers, jokes, drama or selling. Say nothing about how a page was made, tested or checked. Take numbers about the full game from the studio's press kit.
- A heading or link names its subject in as few words as it can, such as "Iago's reward" and not "How to get 200 gold from Iago". The number belongs in the text below it. No "How to", "What to do", "All five" or commands such as "Play the free Demo" in a heading. The steps of a walkthrough are the exception, because each one tells the player what to do.
- Movement takes its durations and its curve from `--quick`, `--calm`, `--slow` and `--ease` in [`app.css`](src/app.css), and the map from [`flight.ts`](src/lib/map/flight.ts). Animate `transform`, `rotate`, `scale` and `opacity`. Only a fold animates its height.
- Reduced motion drops what travels, grows or never ends and keeps short fades of colour and opacity. Build and look at both modes: the owner uses reduced motion. Put movement behind `prefers-reduced-motion: no-preference` and never switch all transitions off.
- The header has one geometry for all pages. A page may change its ground, never its size, padding or position.
- Ko-fi's cup is the unaltered `kofi_symbol.svg` of the kit at https://more.ko-fi.com/brand-assets.
- [`brush.ts`](scripts/brush.ts) draws the brush strokes and [`pictures.ts`](scripts/pictures.ts) cuts the pictures. Change the script instead of its output. Home stays under 600 KB on a phone.
- `pictures <captures-dir> <studio-dir> [name...]` draws all pictures or the named ones, such as `lighthouse preview`. It needs the captures in `spikes/demo-scout` and the studio's press kit, both outside Git. It says what each folder must hold.
- The fonts hold Basic Latin and a few signs. A name with another letter needs a new subset. The display face is Almendra with the figures of Alegreya, because Almendra's 1 looks like a Roman I.
- The map fades into the page colour. [`pictures.ts`](scripts/pictures.ts) draws its edge from a capture without arches, treetops and cave roofs, as `sources.md` records. A legend under a map says only what its marks and lines mean. Never paint over or invent terrain. Position everything in game units, as [`area.ts`](src/lib/map/area.ts) describes.
- Names, marks and lines of the map and the panorama never cover each other. `labels.ts` places the names, and the tests compare the boxes at every width.
- One finger or a plain wheel over the map must scroll the page. [`gestures.ts`](src/lib/map/gestures.ts) sees to it, so deck.gl's own controller stays off.
- [`stage.ts`](src/lib/map/stage.ts) carries every map with deck.gl. Its `draw` places the HTML and returns the layers for one view, and both appear in the same step. Draw the ground, lines and marks as layers from [`layers.ts`](src/lib/map/layers.ts), and only links, buttons and names as HTML. Give a new map a file beside [`quest.ts`](src/lib/map/quest.ts), not a second stage.
- deck.gl stays on 9.3. Version 9.4 crashed the graphics process of Steam's overlay browser on Windows, where players read this site. Try a newer one there first.
- [`drawn.ts`](tests/drawn.ts) judges the pixels of the map. Positions that the page reports aren't enough, because Firefox has painted correct ones in the wrong place.
- Tests judge the built pages in a browser, so run `build` before `test`. Never assert on source text. Install the browsers with `bunx playwright install`. Run them while the display is awake. macOS misplaces WebKit's clicks when it sleeps.
- Ask before `bun run --cwd site deploy`, which replaces the live site. `--dry-run` stops before publishing.

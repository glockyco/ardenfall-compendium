# Site instructions

The public site for players: SvelteKit, prerendered to files, served by Cloudflare without code.

- Publish facts from the released Demo only, until the game is released. Text on the pages follows `skill://user-text`.
- [`src/lib/guide/sources.md`](src/lib/guide/sources.md) names the evidence for the guide in [`content.ts`](src/lib/guide/content.ts). Change both together. Leave out, or call unknown, what no source settles.
- Outcomes of the endings stay inside the folded parts. Tiles, map labels, picture texts and descriptions must not give them away.
- Every page prerenders and works without scripts. Scripts are off by default in [`+layout.ts`](src/routes/+layout.ts). A page that needs them turns them on for itself and says why.
- Add a page to [`pages`](src/lib/site.ts), which feeds the sitemap. A page that isn't listed must not pass `path` to `Head`, so that search engines skip it.
- Colours, spacing and tones are custom properties in [`app.css`](src/app.css). Meet WCAG 2.2 AA from 320 to 1920 px.
- The fonts hold Basic Latin and a few signs. A name with another letter needs a new subset.
- The map fades into the page colour. [`pictures.ts`](scripts/pictures.ts) draws its edge. Never paint over or invent terrain. Position everything in game units, as [`area.ts`](src/lib/map/area.ts) describes.
- One finger or a plain wheel over the map must scroll the page.
- Tests judge the built pages in a browser, so run `build` before `test`. Never assert on source text. Install the browsers with `bunx playwright install`.
- Ask before `bun run --cwd site deploy`, which replaces the live site. `--dry-run` stops before publishing.

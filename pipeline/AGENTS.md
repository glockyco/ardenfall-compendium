# Pipeline guide

The pipeline reads the snapshot that the mod exports. `src/check.ts` decides whether a snapshot can be trusted, `src/snapshot/` holds its checks and `src/rules/` holds the game's rules for loot, checks and rounding. `src/publish/` turns an accepted snapshot into the documents that the website shows, one for each item and each place. `src/map/basemap.ts` turns a map capture into tiles.

## Judge a snapshot

Run `bun run snapshot:check <folder> --previous <last accepted folder>`, or `--first` when there is no accepted snapshot. `--first` turns most of the comparison off, so use it only then. The command checks four things:

- The game is the accepted build (`identity.ts`).
- Every file follows the contract (`load.ts`).
- The mod reported no problem, and compared with the last snapshot no rows, names or values went missing (`problems.ts`, `compare.ts`). A reference to something deleted counts only where a player can come. The build still carries quests that the game never creates and conversations that nobody holds.
- The facts agree with what the running game answered (`answers.ts`), and the lists of each character can give what it carries (`carried.ts`).

The check also reports each member that holds one value in every row, because a reader that fills in a constant looks like that. A member of a record that several kinds share, such as `Check`, is judged over all of them.

Each finding points to a broken reader, a wrong rule or a change in the game. Look for the cause in that order and fix it in the mod or in `src/rules/`. When the finding is true of the game, add its rule, the printed hash and the reason to `src/snapshot/accepted.json`. That file is public, so a reason must not name an id or a name from the game. An entry that no longer covers a finding fails the check, so remove it. When the same true oddity would need dozens of entries, improve the rule instead.

## Publish the pages

Run `bun run pipeline/src/publish.ts <snapshot folder> <output folder>` with an accepted snapshot. It writes one JSON file for each page into `<output folder>/items` and `<output folder>/places` and the names for the map into `places.json`. It prints how many rows of the export it left out and why, so a new reason or a jump in a number points to a mistake. The documents come from a beta, so keep the output out of Git.

`document.ts` is the type of a page. The website only lays it out, so every sentence is worded in `src/publish/` and nowhere else. `grouping.ts` decides which rows share a page and which get none, `facts.ts` reads what an item is, `sources.ts` finds where to get it and `uses.ts` what it is for. `places.ts` builds the page of a place, and `worthwhile.ts` decides which finds it lists. It takes them from the sources of the item pages, so a chance or a condition is computed once. They build on `world.ts` (what a player can reach, what a place is called and which page covers it), `cast.ts` (who stands where and carries what) and `stories.ts` (which conversations and quests can happen and what they ask for). `conditions.ts` words locks, theft and demands for both kinds of pages.

To add a fact to a page:

1. Find it in the contract. When the export lacks it, extend the contract and the mod first. Don't derive it from an asset name.
2. Add the member to `document.ts` with its unit. A value that an item lacks is null.
3. Fill it in the file that owns that part. When the game computes it, put the rule into `src/rules/`.
4. Word it as the player reads it, with a `short` form when it is a condition, and look at the result on several pages. `internal.ts` stops asset names, ids, unfilled marks and dead links from being written, but it can't tell whether a sentence is clear.
5. If versions of one item can differ in the fact, add it to `traits` in `items.ts`, so that two versions with one name get different labels.
6. Test it with invented rows from `test/publish/support.ts`.

A source counts only when a player can reach it. Read places, people and conversations through `World`, `Cast` and `liveStories`, because the build still holds test rooms, regions that are left out, disabled quests and conversations that nobody holds.

## Change the pipeline

- Import the types from `contract/generated/snapshot.ts`. Never declare the shape of a row again.
- Compute a fact in one place. A rule of the game belongs in `src/rules/`, with the class it was read from in a comment. Read the decompiled class before you write the rule, because field names can mislead.
- Compare rows by their id, never by their name. Different rows share names, and some have none.
- Keep a row that lacks a name. Leaving it out hides everything else it says.
- Test with small snapshots of invented rows from `test/snapshot/support.ts`. Never copy rows from an export into a test.

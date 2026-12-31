# Pipeline guide

The pipeline reads the snapshot that the mod exports and writes the documents that the website shows. `src/snapshot/` checks a snapshot, `src/rules/` holds the rules of the game, `src/reach/` decides what a player can get to, `src/publish/` words the pages, `src/map/` draws the maps and `src/demo/` holds what only the Demo needs. The comments at the top of the files explain how each part works.

Read the skill for your task first:

- A new snapshot, an update of the game or a record of something tried in it: [`snapshot-update`](../.omp/skills/snapshot-update/SKILL.md)
- A walkthrough in `pipeline/guides` or `pipeline/guides-full`: [`guide-text`](../.omp/skills/guide-text/SKILL.md)
- Any sentence that a page shows: [`site-text`](../.omp/skills/site-text/SKILL.md)

## Change the pipeline

- Import the types from `contract/generated/snapshot.ts`. Never declare the shape of a row again.
- Compute a fact in one place. A rule of the game belongs in `src/rules/`, with the class it was read from in a comment. Read the decompiled class before you write the rule, because field names can mislead.
- Compare rows by their id, never by their name. Different rows share names, and some have none.
- Keep a row that lacks a name. Leaving it out hides everything else it says.
- Test with small snapshots of invented rows from `test/snapshot/support.ts` and `test/publish/support.ts`. Never copy rows from an export into a test.

## Publish the pages

`bun run pipeline/src/publish.ts <public | protected> <snapshot folder> <plays folder> <guides folder | none> <capture of the map> <output folder>` writes the documents of an accepted snapshot. `public` takes only a released build, and `protected` takes any accepted one. Both write the same pages. The pages of the Demo hold only what is proven (`onlyProven` in `src/rules/game.ts`), because its live site stays as it is. The output for the full game goes to `snapshots/`, never to `site/demo`.

For the Demo it also writes `things.json`, which lists everything in the world that a player can take, open, use or walk into (`publish/things.ts`). No page shows this file. The build of the site stops at a thing that is `open` there and that neither a map nor a page tells of. Show it, or decide about it in `site/scripts/things.ts`.

When the search through a quest stops at one of its `LIMITS`, find out why the quest has so many states before you raise the limit.

[`compare-demo.sh`](../scripts/compare-demo.sh) publishes the Demo again and names each document that differs from `site/demo`. Run it with `scripts/with-env.sh` after a change of a rule. A difference that nobody meant is a fault, and one that is meant belongs into the same commit.

## Add a fact to a page

1. Find it in the contract. When the export lacks it, extend the contract and the mod first. Don't derive it from an asset name.
2. Add the member to `document.ts` with its unit, and to `fields.ts` with whose words it holds. A link also needs its direction there. A value that an item lacks is null. Mark a text as `game` only when the game wrote it, because such a text may name what isn't published.
3. Fill it in the file that owns that part. When the game computes it, put the rule into `src/rules/`.
4. Word it in `src/publish/` as `site-text` describes, with a `short` form when it is a condition. Say what an item is needed for only when a step or a check of the game proves it. When the site or another page has to decide by it, give the fact a member of its own beside the text.
5. If versions of one item can differ in the fact, add it to `traits` in `items.ts`, so that two versions with one name get different labels.
6. Test it with invented rows, publish and look at several pages. `refusals.ts` stops asset names, ids and dead links, but it can't tell whether a sentence is clear.

A new file or folder of the output also needs an entry in the list in `replace.ts`.

Show a source only when a page may show it:

- Ask `World.conditionsOf` for a row of a scene and `World.isReached` for a bare spot. Null or false means that the page leaves it out. Otherwise add all the conditions that come back, because one of them can say how high it lies.
- Take the link to an item from `PublishedItems.link`. It is null for an item that nobody can get, and the sentence then has to work without it. Only the pages of such items may name them. `refusals.ts` stops the publication when another page does.
- Take who does something in a quest from the `speakers` of the step, because a quest can move a person, and what they ask for from `offerConditions`.
- Read people and conversations through `Cast` and `liveStories`, because the build still holds disabled quests and conversations that nobody holds.
- When something changes in the world, name what a player does for it, through `moments.ts`, instead of only the quest.

## Decide what can be reached

A player gets to all ground and into every place that nothing named closes, because the calculation knows no jumps, drops, swimming or lifts. Everything else is unavailable: what walls, a missing part of the world or a lock without a key close, an item that nothing gives, and a thing that is switched off and that nothing switches on. It stays off the map and the lists. Only an item or a spell that nobody can get has a page that says so (`obtainable` in `document.ts`). What the export can't tell counts for the player. The [guide in `src/reach`](src/reach/AGENTS.md) describes the calculation.

## Read the Demo

The Demo decides some things by other rules, so its snapshot has gaps, and reading a member with a gap throws. Open a snapshot through `openExport` in `src/open.ts`, which fills them from the Demo's own values. A new gap needs an answer in `src/demo/export.ts` first. Rules that differ belong in `GameRules` (`src/rules/game.ts`) or `src/rules/strength.ts`. Keep everything else that only the Demo needs in `src/demo/`, because that folder goes away when the full game is out.

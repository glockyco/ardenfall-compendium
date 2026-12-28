# Pipeline guide

The pipeline reads the snapshot that the mod exports. `src/check.ts` decides whether a snapshot can be trusted, `src/snapshot/` holds its checks and `src/rules/` holds the game's rules for loot, checks and rounding. `src/reach/` decides what a player can get to. `src/update/` compares two exports. `src/publish/` turns an accepted snapshot into the documents that the website shows, one for each item and each place. `src/map/` makes the maps.

## Judge a snapshot

Run `bun run snapshot:check <folder> --previous <last accepted folder>`, or `--first` when there is no accepted snapshot. `--first` turns most of the comparison off, so use it only then. The command checks four things:

- The game is the accepted build of the full game or a build on the list of public ones (`identity.ts`).
- Every file follows the contract (`load.ts`).
- The mod reported no problem, and compared with the last snapshot no rows, names or values went missing (`problems.ts`, `compare.ts`). A reference to something deleted counts only where a player can come. The build still carries quests that the game never creates and conversations that nobody holds.
- The facts agree with what the running game answered (`answers.ts`), and the lists of each character can give what it carries (`carried.ts`).

The check also reports each member that holds one value in every row, because a reader that fills in a constant looks like that. A member of a record that several kinds share, such as `Check`, is judged over all of them.

Each finding points to a broken reader, a wrong rule or a change in the game. Look for the cause in that order and fix it in the mod or in `src/rules/`. When the finding is true of the game, add its rule, the printed hash and the reason to `src/snapshot/accepted.json`. That file becomes public with the repository, so a reason must not name an id or a name from the game. An entry that no longer covers a finding fails the check, so remove it. When the same true oddity would need dozens of entries, improve the rule instead.

## Follow a game update

Run `bun run pipeline/src/update.ts <folder> --previous <last accepted folder> --plays <folder> --decisions <file>` on a new export that passed the check. It computes the classes of both exports and prints a line for each thing that a person has to decide:

- a kind of component, check, step or area that the last export didn't have
- an area that ends the game, moves the player or shows a message and that is new, gone or changed
- ground that a player couldn't walk on before
- everything that changed its class, came with a way to it or is gone, with one line for each cause
- a play record that no longer fits, or that contradicts the calculation
- a quote that a person's page newly opens with, because the pipeline picks it by its words

Look at the cause first, because one wall or area can explain many lines. Then add the rule, the printed hash and the reason to the decisions file, in the format of `accepted.json`. A line that changes needs a new decision. The file starts as `[]` and belongs to this one update. Lines and reasons name things from the export, so keep the file out of Git unless both exports are public builds.

## Record a play

What the calculation leaves unconfirmed can be tried in the game. `bun run pipeline/src/play.ts <snapshot folder> <plays folder> <kind> <id> <ground | thing> <person | script> <door id | open> <way | -> <what was done>` adds a record. `ground` says that a new character got to where the row is, which also proves the ground around it. `thing` says that it was there too. It says nothing about the lock of the row itself. Name the locked door on the only way there. For any other thing, the calculation finds the doors itself. The way is the sentence that a page shows where nobody can walk, jump or swim, such as "Only by air.", with the ids of the items that it names.

A record holds a fingerprint of the row's place, cell, lock and conditions (`fingerprint.ts`). When an update changes one of them, the record no longer counts. A record also counts only for the game that it was played in.

Records of public builds belong in `pipeline/plays`. Those of the full game belong in `snapshots/plays-main`, which Git ignores. The command refuses to write them into a folder that Git would track. `publish.ts` and `update.ts` stop when their folder has no record of the game.

## Publish the pages

Run `bun run pipeline/src/publish.ts <public | protected> <snapshot folder> <plays folder> <guides folder | none> <capture of the map> <output folder>` with an accepted snapshot. It runs the check itself, without the comparison with the last snapshot, and stops on a finding without a reason. `public` accepts only a build on the list in `identity.ts` and writes only what is proven to be reachable. `protected` also writes what is unconfirmed, with a mark and the reason. Neither writes what is cut off. It writes one JSON file for each page into the folders `items`, `places`, `people`, `creatures` and `spells` of the output, and the names for the map into `places.json`. It refuses a build that `src/rules/strength.ts` doesn't list, because its rules may have changed. Read the methods that are named there in the new build before you add it. It prints how many rows of the export it left out and why, so a new reason or a jump in a number points to a mistake. Documents from a build that isn't public must stay out of Git.

Every document goes into a new folder beside the output, and only a complete set takes the place of the old one (`replace.ts`). Until then the old documents stay, also when the run stops in the middle. `release.json` comes last, and the site refuses a folder without it. A new file or folder of the output needs an entry in the list in `replace.ts`. What else lies in the output, such as the photos, stays.

`refusals.ts` looks at the finished documents and stops the build when something is in them that must not be there: a member or a link that `fields.ts` doesn't declare, something unconfirmed on the public site, a link that only one of two pages knows, or the name of a thing that isn't published. Only the game's own words, such as a book, may name such a thing. So never mark a text as `game` in `fields.ts` when the pipeline wrote it.

`document.ts` is the type of a page. The website only lays it out, so every sentence is worded in `src/publish/` and nowhere else. A condition, an opening and a change of a quest carry the facts behind their text as members of their own. Whoever has to decide something by them, here or on the site, reads those members and never the text, so give a new decision a member first. `grouping.ts` decides which rows share a page and which get none, `facts.ts` reads what an item is, `sources.ts` finds where to get it and `uses.ts` what it is for. `places.ts` builds the page of a place, and `worthwhile.ts` decides which finds it lists. It takes them from the sources of the item pages, so a chance or a condition is computed once. `easiest.ts` decides which way to an item is the easiest and words the first sentence of its page. Its rule stands in the comment of `effortOf`, and the sources of a version stand in that order, so a list that shows only the first one agrees with the page. `moments.ts` follows the graphs of quests and conversations back from a change, such as someone who moves to a village, to what a player does for it, and `until` in `conditions.ts` words that. Name such a moment instead of only the quest. `trade.ts` words what changes the prices of a merchant. `openings.ts` words the first sentence of a person and a creature, and `places.ts` that of a place. `factions.ts` works out what a standing with a faction brings and what changes it: `gates.ts` walks every conversation once for each step of the standing and compares what a player gets to. `days.ts` works out what a person does at which hour, `closed.ts` when their shop is closed, and `voices.ts` picks the line that they say about themselves. `people.ts` builds the pages of people and creatures from the finished pages of places and items, and adds what `fights.ts` says about health and attacks. Everyone with one name shares a page, and people with a random name have none. `spells.ts` builds the pages of spells from the items that cast them. They build on `world.ts` (what a place is called, which page covers it and what a page says about whether a player gets there), `cast.ts` (the people and creatures that a page may show) and `stories.ts` (which conversations and quests can happen and what they ask for). `conditions.ts` words locks, theft and demands for both kinds of pages.

The page of a quest comes from playing its rules, not from the shape of its graph. `rules/quest-run.ts` does what the game does with one step, `quest-ways.ts` searches everything that a player can say, do or kill, and `quest-cone.ts` tells the search which values decide about its goal. `quest-steps.ts`, `quest-choices.ts` and `quest-results.ts` word what they find, `quest-changes.ts` compares how people treat a player before and after an end, and `quest-pages.ts` puts it together. `quest-kinds.ts` lists every kind of action and check with where the page tells it or why it doesn't. A new kind needs an entry there, and an `other` step that nobody has read stops the publication. `quest-scene.ts` sorts what a rule can wait for. A rule that waits for anything else stops the publication with the name of the quest when a task, an end or a variable that something asks for hangs on it. A search that reaches one of the `LIMITS` stops the publication too, because the page would lack a way or an end without saying so. Find out why the quest has so many states before you raise a limit. The tests compare each search with one that takes no two states for one.

The publication also writes the maps, all in metres of the game with x to the east and z to the north:

- `map.json` and `map/<zoom>/<x>/<y>.webp`: the world from above, cut to the playable area (`playable.ts`, `world.ts`). It shows our own pictures of the running game, which `hotrepl:capture` takes for each build (`capture.ts`). The sea turns into one light blue away from the coast (`sea.ts`), hidden landmarks leave a line (`landmarks.ts`), and all cells get the same light (`light.ts`).
- `interiors.json` and `interiors/<address>/<sure or all>.json`: each interior, drawn from the walkable ground because the game only has pictures of the roofs (`interiors.ts`). The file holds shapes in layers, from the highest to the lowest, because ground that lies above other ground can't share a picture with it (`layers.ts`, `outline.ts`). A bridge over a passage needs no choice, as the passage comes out on both sides. Only ground that goes on out of sight below other ground makes a level that a reader can choose. `floors` lists the levels as the number of layers that each takes away, and `stacks` in the shapes says where they differ. `spots` says how many layers have to be gone to show the ground of a spot of the documents, and a spot that isn't in it always shows.
- The drawing `sure` holds the ground that a player gets to for certain. `all` adds in stripes the ground without a proven way, which only shows where something of the documents stands on it, because the rest can be a roof, and never on the public site.

To add a fact to a page:

1. Find it in the contract. When the export lacks it, extend the contract and the mod first. Don't derive it from an asset name.
2. Add the member to `document.ts` with its unit, and to `fields.ts` with whose words it holds. A link also needs its direction there. A value that an item lacks is null.
3. Fill it in the file that owns that part. When the game computes it, put the rule into `src/rules/`.
4. Word it like a wiki, by the rule in `site/AGENTS.md`: name the fact, and say nothing about how it was found or what the reader should feel. No text says "we". Say what an item is needed for only when a step or a check of the game proves it. Word it as the player reads it, with a `short` form when it is a condition, and look at the result on several pages. `refusals.ts` stops asset names, ids, unfilled marks and dead links from being written, but it can't tell whether a sentence is clear.
5. If versions of one item can differ in the fact, add it to `traits` in `items.ts`, so that two versions with one name get different labels.
6. Test it with invented rows from `test/publish/support.ts`.

A source counts only when a page may show it. Ask `World.conditionsOf` for a row of a scene and `World.marksAt` for a bare spot. Null means that the page must leave it out. Anything else is the list of conditions to add, with the mark for something unconfirmed among them, so never drop it. A quest can move a person, so take who does something from the `speakers` of the step, which has them at the spot where they can do it, and what it asks for from `offerConditions`. Read people and conversations through `Cast` and `liveStories`, because the build still holds disabled quests and conversations that nobody holds.

## Write about a quest

A written text about a quest is a Markdown file with the address of the quest as its name. Those about the Demo belong in `pipeline/guides`, and those about the full game in `snapshots/guides-main`, which Git ignores until the game is released. `src/guides/parse.ts` knows the headings and lists that a text may have, and stops at everything else.

Points below a step are ways of which one is enough, or branches of a decision when they lead to endings. Comments also set what the text doesn't say:

- `<!-- for: Ending | Ending -->` names the endings of a step or a branch. The steps after it belong to the same ones. A branch with the name of an ending needs none.
- `<!-- optional -->` marks a step that a player can leave out, and `<!-- folded -->` a point that only some readers need. It stays closed.
- `<!-- id: mill -->` gives a step, an ending or a fold its own address on the page.
- `<!-- picture: people/old-ada -->` chooses the picture, and `none` leaves it out. Otherwise a step has the picture of the first page that its title names. `quests/<address>/<name>` is a picture of its own in the folder `photos/quests`. Say behind `=` what it shows when the text doesn't.
- `<!-- at: people/old-ada -->` chooses the spot on the map, and `<!-- at: step Find the goose -->` takes it from a task of the journal. `<!-- at: -30,2,5 -->` is a spot that someone measured. `<!-- path: -30,5 -12,8 -->` draws a way that is hard to find.
- `<!-- name: Mill = places/mill -->` on a line of its own says which page a name means in this text, and `none` that it means no page. `none` also lets a text say the name of something that isn't published. Names of pages become links by themselves (`src/guides/names.ts`), and one that several pages share stops the publication until the text says which.

Behind each sentence stands a comment with a place in the export and what stands there, such as `<!-- talk 7755 #1: Aim 30 -->`. `src/guides/sources.ts` lists the kinds of places. The value is a part of one line, in the words of the pages where they have some. `publish.ts` compares them, and stops with the file, the line and what the export says instead. Read the sentence again, correct it if it is wrong, and then edit the value. What the build can't look up begins with a letter: D for the export, C for the code of the game, T for a test in the Demo, G for a test in the full game and I for what is only inferred.

The build also stops when the page of the quest has a reward, a loss or a lasting change on which no `page:` of the text rests, because a text that leaves one out hides what an ending costs.

`bun run pipeline/src/guides.ts <snapshot folder> <plays folder> <guides folder>` checks the texts without publishing. It also lists the sources with a letter, which a person has to look up again after an update.

## Write about an achievement

The texts about achievements lie in the folder `achievements` of the guides, in the same form and with the same sources. Without that folder the site has no page about them.

- `list.md` holds all of them below `## Achievements`, in the order in which one character can get them, and the way to all of them below `## Way`. Each point has the name on Steam, one short sentence that says what to do, and two settings: `<!-- key: GOOSE_FOUND -->` is the key by which the game gives it, and `<!-- in: quests/lost-goose#home -->` the page and the part that explain it.
- An achievement without `in` has a guide of its own in a file with its address, such as `island-hopper.md`.
- The names of achievements become links in these texts. In a text about a quest they don't, because many are plain words, so write `<!-- name: Thief achievement = achievements/thief -->` there.

After a publication, `bun run --cwd site achievements <Steam app> <documents>` takes the icons from Steam. It stops when Steam has other achievements than the list.

## Decide what can be reached

`src/reach/evidence.ts` computes it once for a build. Every class is a `Reach` with its reason, and `byClass` makes a reader handle all three:

- Reachable: a chain of facts leads to it from a new character.
- Unavailable: every way to it is cut, and something named does it, such as a wall, an area that ends the game, a lock without a key or a quest that the game never creates.
- Unconfirmed: everything else. This is the default, so a new kind of door, check or area can't make something reachable by itself. `READINGS` in `checks.ts` sorts the kinds of checks, and one that isn't there counts as unread.

The ground and the chain are one calculation, because a door opens ground and the ground gives a key:

- `playable.ts` grows the ground. The mesh proves that someone can walk somewhere. It doesn't know jumps, drops, swimming or lifts, so ground without a link is no proof of a cut. It ends in the same way at a ledge, a fence and a wall, so a short gap is no proof of a jump either. The export tests such gaps with the player's body (`crossings`), and only a clear one or a play record is proof. What a player looks at counts from its colliders (`touchAreas`), because its own position can lie far away from them. Only what a player could get to without a wall, an area or a closed door, and not with it, counts as cut off by it.
- `areas.ts` puts each door that can be closed on the mesh, which runs through all of them. `Evidence.doorsBefore` names those on the easiest way to a spot, and every page that shows a thing says what they ask for (`behindDoors`). The export has no walls, so a thing that an arm reaches from both sides belongs to the home of its owners, or else to the closest ground. Look at the things near a door after a change there.
- `chain.ts` holds the rules by which one thing leads to another: who sells an item, what a step of a quest sets, what a recipe takes. `needs.ts` says what each check takes. `figures.ts` and `holders.ts` say who stands where and who holds which conversation. `moves.ts` says whom a quest moves, and whom it puts somewhere before a new game begins. The pages are built from the same two, so add a new way there and nowhere else.
- `solver.ts` follows the rules until nothing new appears, first with everything that we can't read counted as failed, then as passed. What holds only the second time is unconfirmed.

To teach it something new, write it as a `Need`. Use `unread` with a sentence for the reader when the export can't tell, and `cut` with the id of the row only when nothing else could lead there. Ask for the class of anything with `World.marksOf(need)`.

The calculation follows only that things can happen, each on its own. It doesn't see that a choice rules out another one, that an item is used up, or that a check asks for several of a thing.

## Read the Demo

The Demo decides some things by other rules, so its snapshot has gaps, and reading a member with a gap throws. Its own values stand in the folder `demo` of the snapshot. `src/demo/` turns them into the shops of a normal snapshot. It drops the recipes, because the Demo has no place to brew. It also fills the names that the Demo keeps as patterns and rewrites its loot lists, because an empty draw there takes the rest of its group away. Rules that differ in a number, such as prices and checks, are in `GameRules` (`src/rules/game.ts`), and what armor, spells and slates do in each game stands in `src/rules/strength.ts`. `openExport` in `src/open.ts` does that for whoever opens a snapshot for its pages. Keep everything that only the Demo needs in `src/demo/`, because the folder goes away when the full game is out. A new gap needs an answer in `src/demo/export.ts` first.

## Change the pipeline

- Import the types from `contract/generated/snapshot.ts`. Never declare the shape of a row again.
- Compute a fact in one place. A rule of the game belongs in `src/rules/`, with the class it was read from in a comment. Read the decompiled class before you write the rule, because field names can mislead.
- Compare rows by their id, never by their name. Different rows share names, and some have none.
- Keep a row that lacks a name. Leaving it out hides everything else it says.
- Test with small snapshots of invented rows from `test/snapshot/support.ts`. Never copy rows from an export into a test.

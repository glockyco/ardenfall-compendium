# Pipeline guide

The pipeline reads the snapshot that the mod exports. `src/check.ts` decides whether a snapshot can be trusted, `src/snapshot/` holds its checks and `src/rules/` holds the game's rules for loot, checks and rounding. `src/map/basemap.ts` turns a map capture into tiles. Nothing turns a snapshot into pages yet.

## Judge a snapshot

Run `bun run snapshot:check <folder> --previous <last accepted folder>`, or `--first` when there is no accepted snapshot. `--first` turns most of the comparison off, so use it only then. The command checks four things:

- The game is the accepted build (`identity.ts`).
- Every file follows the contract (`load.ts`).
- The mod reported no problem, and compared with the last snapshot no rows, names or values went missing (`problems.ts`, `compare.ts`). A reference to something deleted counts only where a player can come. The build still carries quests that the game never creates and conversations that nobody holds.
- The facts agree with what the running game answered (`answers.ts`).

`--first` also reports each member that holds one value in every row, because a reader that fills in a constant looks like that. A member of a record that several kinds share, such as `Check`, is judged over all of them.

Each finding points to a broken reader, a wrong rule or a change in the game. Look for the cause in that order and fix it in the mod or in `src/rules/`. When the finding is true of the game, add its rule, the printed hash and the reason to `src/snapshot/accepted.json`. That file is public, so a reason must not name an id or a name from the game. An entry that no longer covers a finding fails the check, so remove it. When the same true oddity would need dozens of entries, improve the rule instead.

## Change the pipeline

- Import the types from `contract/generated/snapshot.ts`. Never declare the shape of a row again.
- Compute a fact in one place. A rule of the game belongs in `src/rules/`, with the class it was read from in a comment. Read the decompiled class before you write the rule, because field names can mislead.
- Compare rows by their id, never by their name. Different rows share names, and some have none.
- Keep a row that lacks a name. Leaving it out hides everything else it says.
- Test with small snapshots of invented rows from `test/snapshot/support.ts`. Never copy rows from an export into a test.

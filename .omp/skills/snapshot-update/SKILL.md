---
name: snapshot-update
description: Judge a new Ardenfall snapshot, follow an update of the game through the pipeline or record what someone tried in the game. Use for `snapshot:check`, `update.ts`, `play.ts`, `accepted.json` and a new build in `strength.ts`.
---

# Accept a new snapshot

## Judge a snapshot

Run `bun run snapshot:check <folder> --previous <last accepted folder>`, or `--first` when there is no accepted snapshot. `--first` turns most of the comparison off, so use it only then. The command checks four things:

- The game is the accepted build of the full game or a build on the list of public ones (`identity.ts`).
- Every file follows the contract (`load.ts`).
- The mod reported no problem, and compared with the last snapshot no rows, names or values went missing (`problems.ts`, `compare.ts`). A reference to something deleted counts only where a player can come. The build still carries quests that the game never creates and conversations that nobody holds.
- The facts agree with what the running game answered (`answers.ts`), and the lists of each character can give what it carries (`carried.ts`).

The check also reports each member that holds one value in every row, because a reader that fills in a constant looks like that. A member of a record that several kinds share, such as `Check`, is judged over all of them.

Each finding points to a broken reader, a wrong rule or a change in the game. Look for the cause in that order and fix it in the mod or in `pipeline/src/rules/`. When the finding is true of the game, add its rule, the printed hash and the reason to `pipeline/src/snapshot/accepted.json`. That file becomes public with the repository, so a reason must not name an id or a name from the game. An entry that no longer covers a finding fails the check, so remove it. When the same true oddity would need dozens of entries, improve the rule instead.

## Follow a game update

Run `bun run pipeline/src/update.ts <folder> --previous <last accepted folder> --plays <folder> --decisions <file>` on a new export that passed the check. It computes the classes of both exports and prints a line for each thing that a person has to decide:

- a kind of component, check, step or area that the last export didn't have
- a spell, an enchantment or an effect that is new, gone or works in another way
- an area that ends the game, moves the player or shows a message and that is new, gone or changed
- ground that a player couldn't walk on before
- everything that changed its class, came with a way to it or is gone, with one line for each cause
- a play record that no longer fits, or that contradicts the calculation
- a quote that a person's page newly opens with, because the pipeline picks it by its words

The developers write what they changed in the channels `#announcements` and `#changelog` of the Discord server of the closed alpha and in `#beta-changelog` of the public one. Read them in the signed-in browser and compare them with the findings. What only one side names can be a gap in the export. Not every version has a note.

Look at the cause first, because one wall or area can explain many lines. An area that opens or closes between two exports shows up as places, people and things that change to or from "It lies behind an invisible wall." or "This build of the game leaves the area out.". Then add the rule, the printed hash and the reason to the decisions file, in the format of `accepted.json`. A line that changes needs a new decision. The file starts as `[]` and belongs to this one update. Lines and reasons name things from the export, so keep the file out of Git unless both exports are public builds.

`publish.ts` refuses a build that `pipeline/src/rules/strength.ts` doesn't list. Read the methods that this file names in the code of the new build before you add it, because their rules may have changed. `publish.ts` prints how many rows of the export it left out and why. A new reason or a jump in a number points to a mistake.

New rows of the game can fill our sentences in a way that nobody has seen yet. Build the site, print the patterns that the build before didn't have and read them, as `skill://site-text` describes under "Let someone else read it".

## Record a play

A player counts as getting everywhere that nothing in the game closes, because the calculation knows no jumps, drops, swimming or lifts. What it leaves unconfirmed for another reason can be tried in the game, and so can a way that a reader would walk far for in vain. A thing that nobody can get to although nothing closes it has no record of its own, so find what stops the player and teach the calculation to see it. `bun run pipeline/src/play.ts <snapshot folder> <plays folder> <kind> <id> <ground | thing> <person | script> <door id | open> <way | -> <what was done>` adds a record. `ground` says that a new character got to where the row is, which also proves the ground around it. `thing` says that it was there too. It says nothing about the lock of the row itself. Name the locked door on the only way there. For any other thing, the calculation finds the doors itself. The way is the sentence that a page shows where nobody can walk, jump or swim, such as "Only by air.", with the ids of the items that it names.

A record holds a fingerprint of the row's place, cell, lock and conditions (`fingerprint.ts`). When an update changes one of them, the record no longer counts. A record also counts only for the game that it was played in.

Records of the Demo belong in `pipeline/plays` and those of the full game in `pipeline/plays-full`. The command refuses to mix two games in one folder. `publish.ts` and `update.ts` stop when their folder has no record of the game.

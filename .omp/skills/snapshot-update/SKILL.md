---
name: snapshot-update
description: Judge a new Ardenfall snapshot, follow an update of the game through the pipeline or record what someone tried in the game. Use for `snapshot:check`, `update.ts`, `play.ts`, `accepted.json` and a new build in `strength.ts`.
---

# Accept a new snapshot

## Judge a snapshot

Run `bun run snapshot:check <folder> --previous <last accepted folder>`, or `--first` when there is no accepted snapshot. `--first` turns most of the comparison off, so use it only then. The command checks four things:

- The game is the accepted build or one on the list of public ones (`identity.ts`).
- Every file follows the contract (`load.ts`).
- The mod reported no problem, and compared with the last snapshot no rows, names or values went missing (`problems.ts`, `compare.ts`). A reference to something deleted counts only where a player can come. The build still carries quests that the game never creates and conversations that nobody holds.
- The facts agree with what the running game answered (`answers.ts`), and the lists of each character can give what it carries (`carried.ts`).

The check also reports each member that holds one value in every row, because a reader that fills in a constant looks like that. A member of a record that several kinds share, such as `Check`, is judged over all of them.

Each finding points to a broken reader, a wrong rule or a change in the game. Look for the cause in that order and fix it in the mod or in `pipeline/src/rules/`. When the finding is true of the game, add its rule, the printed hash and the reason to `pipeline/src/snapshot/accepted.json`. That file becomes public with the repository, so a reason must not name an id or a name from the game. An entry that no longer covers a finding fails the check, so remove it. When the same true oddity would need dozens of entries, improve the rule instead.

## Follow a game update

Steam deletes the old version when it installs a new one. Keep each installed version with `bun run game:keep`, and export it, before the next one comes.

`bun run game:compare` compares the two newest copies and names the places in our code, comments and guides that depend on a change. It needs [Diffodil](https://github.com/glockyco/diffodil), by its path in `DIFFODIL` or as `diffodil`. Run it twice:

1. After `game:keep` and before you build the mod against the new version. It compares only the code then. It lists what the built mod uses and the game no longer has, and changes near the methods that our comments name.
2. After the export. It then compares the data too, and names the guides that quote a changed conversation and the steps that have to be played again.

Read every linked change with `diffodil show --linked`, and then the others with `diffodil show --not-linked`. A new class of condition or a new flag stands only there, because none of our files names it yet. Look at the new fields with `diffodil show --new-fields`, because the mod leaves out what it doesn't know. Mark what you have read with `diffodil done <name> --note "<what you did>"`, and commit `diffodil.done.json`.

The steps to play again come from the marks in the guides, such as `<!-- G: played in 0.8.3.22 -->`. First stand those that quote a line or a rule that changed, then those with a change elsewhere in the same conversation or quest. Play the first ones, and read the change before you leave out one of the others. Write the new version into the mark of each step that you have played, and it leaves the list. A later comparison no longer knows about this one, so finish the list before the next update, or name the older version with `--from`. The list leaves out a played line on the page of a place or a lore question that quotes no conversation. For records of the ways to a place, `update.ts` says which ones no longer count.

It also lists the known bugs of `/known-bugs` that nobody has seen in the new version, with what to play or what it watched. Play them, then write the new version into `seen:` and its `G:` comment, or add `fixed:` as `skill://guide-text` describes. Until then, the page says that nobody has tried them in the new version.

The command can't see what an export gets wrong by itself, a quotation whose line has another number or a fact that only follows from several rows. The publication, `snapshot:check` and `update.ts` find those, so run all of them.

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

A player counts as getting everywhere that nothing in the game closes, because the calculation knows no jumps, drops, swimming or lifts. A way that a reader would walk far for in vain can be tried in the game. A thing that nobody can get to although nothing closes it has no record of its own, so find what stops the player and teach the calculation to see it. `bun run pipeline/src/play.ts <snapshot folder> <plays folder> <kind> <id> <ground | thing> <person | script> <door id | open> <way | -> <what was done>` adds a record. `ground` says that a new character got to where the row is, which also proves the ground around it. `thing` says that it was there too. It says nothing about the lock of the row itself. Name the locked door on the only way there. For any other thing, the calculation finds the doors itself. The way is the sentence that a page shows where nobody can walk, jump or swim, such as "Only by air.", with the ids of the items that it names.

A record holds a fingerprint of the row's place, cell, lock and conditions (`fingerprint.ts`). When an update changes one of them, the record no longer counts.

The records belong in `pipeline/plays-full`. `publish.ts` and `update.ts` stop when their folder has none of the game.

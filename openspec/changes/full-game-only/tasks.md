# Tasks

Everything that is left until the release on 25 January 2027 stands here, in the order of the work. The [roadmap](../../../ROADMAP.md) gives the reasons. Reports in `spikes/` hold the details, and what they leave open gets a line here.

## 1. Finish what is started

- [x] 1.1 Give the Demo's site the branch `demo`, and refuse to deploy its documents from `main`.
- [x] 1.2 Home, quests, regions, lists, achievements and Game Mechanics for the full game.
- [x] 1.3 Two rounds of simulated players, and the repair of what stopped them.
- [ ] 1.4 Everything counts as reachable unless something proves otherwise, and what is clearly closed gets no page. Count the pages that say "unconfirmed" before and after (514 on 30 December).
- [ ] 1.5 Controls and ways: the button from a row to the map, headings that stay in view, names on the map that aren't cut off.
- [ ] 1.6 Factions, enchantments and words as pages with a purpose.
- [ ] 1.7 Read every new sentence of 1.4 to 1.6 before the merge.
- [ ] 1.8 Show the result on one card, then push after a yes.

## 2. Repair the known faults

- [x] 2.1 Opening hours of a merchant who takes a break.
- [ ] 2.2 Eleven recipes say "On Drink" about the recipe itself.
- [ ] 2.3 Search: "best sword", "house", "steam deck", "companion" and "ishgana inn" give wrong or no answers.
- [ ] 2.4 Half sentences such as "Once you talk to Outlaw Guard Yorish in the quest".
- [ ] 2.5 Long lists on a phone: weapons and spells.
- [ ] 2.6 Nearly empty pages: fill them, join them with another page or leave them out.
- [ ] 2.7 The same names and pictures for the kinds of items on home and on Items.
- [ ] 2.8 Every change of reputation on a quest page leads to the faction. "Between a rock and a hard place" still leads to the village.
- [ ] 2.9 Go through both rounds of reports (`spikes/audit/ea-1229`, `ea-1230`) and note here what is still open.
- [ ] 2.10 Make the text of books findable, or say here why not.
- [ ] 2.11 Open points of [`tooltips`](../tooltips/tasks.md).
- [ ] 2.12 Say what Zoa cures besides wounds, that nobody but a summoned creature follows a player, and what is known about playing on a Steam Deck, if the full game confirms it.
- [ ] 2.13 Tests for the ten wrong rules that no test noticed, such as "more than" read as "at least" (`spikes/audit/audit-1228/testing.md`, part 5). Check first which of them another test catches by now.

## 3. Play the full game

Needs a yes before the start, and a word to the coordinator before and after.

- [ ] 3.1 Play all 25 quests as their walkthroughs say, with each ending, and record it in `pipeline/plays-full`.
- [ ] 3.2 Settle the 22 open rules (`spikes/audit/ea-1229/RulesOpen.md`).
- [ ] 3.3 Try the places in `spikes/audit/ea-1230/PlaysToMake.md`, and what 1.4 leaves in doubt.
- [ ] 3.4 Take the pictures in `spikes/audit/ea-1230/PicturesToTake.md` again, and those that quest steps lack.
- [ ] 3.5 Play again what only a play of the Demo proved, or leave it out.
- [ ] 3.6 Questions of players that only a play answers (`spikes/audit/audit-1229/questions.md`, last part): what works against a Kimashi, compass and quest markers, and how a controller puts an item on the wheel.
- [ ] 3.7 The way past the Giant Creature by sea for "Rule Breaker": does it work in the full game, and do its whirlpools belong on the map of the achievement?

## 4. Show it to others

- [ ] 4.1 Put the full site behind a password at its own address, with a way to report mistakes that isn't public.
- [ ] 4.2 Send Josh the address after a yes, and ask whether one or two players may see it and whether some of it may be public before the release. Ask too whether the pictures from the game are fine with the studio.
- [ ] 4.3 Ask them whether closed endings on quest pages help or annoy, because that was meant as a try.
- [ ] 4.4 Repair what they find.

## 5. Get ready for updates

- [ ] 5.1 Export the values in `pipeline/src/rules/unexported.ts` with the mod.
- [ ] 5.2 Finish [`track-interactables`](../track-interactables/tasks.md) for the full game.
- [ ] 5.3 Rehearse the update from 0.8.3.21 to 0.8.3.22, and close the gaps that the roadmap lists.
- [ ] 5.4 Repair what makes an export or a run for pictures fail unnoticed: a lost connection that counts as "refused", unknown effects of spells and enchantments, other mods, and no limit for memory.
- [ ] 5.5 Export again after the studio's last large update, and play what changed.

## 6. Take the Demo out of `main`

- [x] 6.1 List what exists for the Demo alone (`design.md`).
- [ ] 6.2 Remove the Demo guide, its texts and `isDemo` from the site. Move the tests to the full site or to invented documents.
- [ ] 6.3 Remove its reader, build, findings, plays, walkthroughs, photo lists and `scripts/compare-demo.sh`.
- [ ] 6.4 Remove its mod and the split that only served two games. An export of the accepted build has the same content as before.
- [ ] 6.5 Remove the check for traces once nothing has to be hidden any more.
- [ ] 6.6 Correct the README, the guides and the skills.

## 7. Release

- [ ] 7.1 A page for the first hour, once 3 has shown how it goes.
- [ ] 7.2 Look at each kind of page at 390, 768 and 1280 px, in three browsers.
- [ ] 7.3 Rehearse the release day and the way back, and decide where the pictures and clips of the full game are stored.
- [ ] 7.4 Show the version of the game on every page, such as in the footer.
- [ ] 7.5 Ask for the yes, replace the Demo's site, make the repository public and correct the Steam guide and the posts.

## Decided against

So that nobody proposes these again without a new reason:

- **A map that glides on after a drag.** It was tried and caused more problems than stopping at once (30 December).
- **A search in conversations, and whole conversations on the pages of people.** Quests and skills show the replies that matter.
- **Models to turn in 3D.** The pictures of the models replaced them.
- **A collection of screenshots of the game's interface.** A picture is taken when a page needs it.

# What is left until the release

Ardenfall is released on 25 January 2027. By then, the site of the full game should be ready to replace the site of the Demo. This list has all the work until then, in the order in which it should be done. Six audits of 31 December are behind it (`spikes/audit/state-1231`). Finished tasks are in the Git history.

When the studio publishes its next large update, section 10 comes first.

## 1. Publish what is already corrected

- [ ] Run all checks on the current state of `main`, ask for permission and push it. The last two pushes failed on GitHub, each in one browser test.
- [ ] Publish the preview for Josh again, after permission. It still has the broken sentence "Most everyone pay these prices" and the old directions in several walkthroughs.

## 2. Make sure that nothing can get lost

- [ ] Wait until the first backup of the projects to Google Drive has finished, and then restore one picture from it as a test. Until then, the pictures and exports of the full game exist only on one Mac.
- [ ] Record which steps we have played, with the version of the game. After an update, only the changed steps then have to be played again.
- [ ] Move the scripts for exports, pictures and films that we need for every update from the ignored folder `spikes/` into the repository.

## 3. Build the way to publish the full game

At the moment, `main` can publish the preview but not the real site.

- [ ] Let `deploy` build and publish the full game. It refuses today, and its commands only know the Demo.
- [ ] Store the published documents and pictures where GitHub and a second computer can get them, once the place is decided.
- [ ] Prepare the release day: the site goes online with the last version that we have checked, and each page names it. The new version follows as soon as it is exported and compared.
- [ ] Accept a new name of the game. Our tools only accept "Ardenfall Alpha".
- [ ] Lead the 35 addresses that only the Demo has to the closest page. Our Steam guide links to one of them, `/demo-guide`.
- [ ] Compare each page of the live Demo with the full game, so that nothing else gets lost in the switch.
- [ ] Practice the release and the way back to the old site, after permission.

## 4. Correct what is wrong

- [ ] Say in the search and in the lists when an item depends on a quest. 40 items leave it out. "Goldenflower Boots" says "99% chance" but not that the boots only appear after a choice in "Disenchanted".
- [ ] Say that you can get the Glowing Cave Jellyfish. "A Lantern for the Sea" needs it, and its page says that nobody can get it.
- [ ] Bring back the words that are missing in what people say. Khosh says "Did ye' need something, ?", because we drop words that depend on the player's race or gender.
- [ ] Say on what a combined chance depends. "15% in the 3 chests" of the Haneyura Temple counts two chests that are only there at night.
- [ ] Give the eight recipes the same numbers as the potions that they make.
- [ ] Correct the two endings of "An Unlikely Unlocking" whose rewards don't match the code of the game, after we have played them.
- [ ] Correct the direction to the wagon in "Cart before the Yanaki". It stands east of the Hold, and we send readers north.
- [ ] Show the damage from the game's inventory beside ours. The Rusted Greataxe has 11 on our page and 27 in the game, so readers will think that we are wrong.
- [ ] Replace sentences that hide too much, such as "after a step of the quest", and those that tell nobody anything, such as "you can say something else to Metalsmith Sagyo".
- [ ] Say on the pages of Zoa and Chasa that they still help you if you break the beam before you ask Iago.
- [ ] Say that Yoichi Shuncho sells potions, and that Kiyasodan Osoga sells a house. Their pages begin with something else.
- [ ] Link reputation with Akaga, Bisawa and the Empire to the faction. In several quests, it leads to the town or nowhere.
- [ ] Name the game's version on every page.

## 5. Play the full game

Ask the coordinator for a time before starting the game. The plan is in `spikes/session/plays-plan.md`. We have played parts of 5 of the 25 walkthroughs, and nearly every session found mistakes.

- [ ] Follow the walkthroughs of all 25 quests, including every ending.
- [ ] Check the other walkthroughs for directions and things in buildings before playing them, because most mistakes were of that kind.
- [ ] Answer the 22 open questions about the rules (`spikes/audit/ea-1229/RulesOpen.md`), and check the slam of a greataxe and the reach of a dagger.
- [ ] Go to the things that no path leads to, and look for the Rusty Key and the Pearl Lichen (`spikes/audit/ea-1230/PlaysToMake.md`).
- [ ] Go to the 20 places whose way we only know from the Demo, such as the chests that you reach with a Potion of Levitation, and record each way. Our pages show these things but not how to get there (`spikes/audit/state-1231/DemoProofs.md`).
- [ ] Find out what works against a Kimashi, whether the game has a compass and quest markers, how to assign items with a controller, and whether you can still pass the Giant Creature by sea.
- [ ] Look at Arakasha Stronghold and Utsu-Ara Smithy, and describe what is there.
- [ ] Answer what the texts about places couldn't say. The spots are x, height and z:
  - Small Cavern southwest of Ishgana: does the heap of bones outside (-430, 41, -588) talk and sell spells of necromancy, and does the man inside (-2919, 52, 3650) admit that the voice is his? The export has both talks, but nothing that starts their quest, so our page only shows a nameless stranger.
  - Sari Outlook: where in Akaga does the way up to (-19, 52, -1097) begin?
  - Itsaru Burrow: do the vines at (2746, 75, 3960) and (2723, 75, 3938) close a nest, and what does it take to cross the loose ground at (2722, 77, 4019) to the reinforced chest?
  - Haneyura Temple of the Flower: how do you get to the bandit at (-143, 73, -123), who isn't in the tower?
  - Katsowa Coastal Cavern: do the red sparks at (2602, 34, -782) heal, and is the Raider's Cache (2618, 22, -871) beside a statue, as in the Demo?
  - Tsubaki Hold: does the Watchful Eye (-163, 60, -701) shoot at a player who commits a crime there?

## 6. Answer the questions that readers have

- [ ] Write a few sentences about each place in `pipeline/guides-full/places`. 12 have some. Begin with dungeons and places of quests, and use what our walkthroughs already know.
- [ ] Take over what only the Demo's site tells about its places, once somebody has seen it in the full game (`site/src/lib/guide/places.ts` on the branch `demo`): the way into the Strange Cavern, the places of some 30 chests in words, the houses of Bisawa with their owners, and the Small Gap in the Bubbledew Cavern.
- [ ] Say in which order a new player gets to the first places, such as on the page for the first hour.
- [ ] Explain how to get up to the floating islands and down again. 330 pages name one, and none says how. The Demo's site has a page for this.
- [ ] Show on the page of a quest item the step that leads to it. The page of the Vine of Chaos doesn't say where in Sinang Hollow it grows or that a Kimashi guards it.
- [ ] Improve the search. "khosh" shows a question about lore before the person, and "how do i get down" and "the hermit is dead" miss answers that exist. An empty search shows the menu as if it had found something.
- [ ] Say how strong the creatures of each region and place are.
- [ ] Write a page for the first hour of the game, based on what we saw while playing.
- [ ] Answer questions about the Steam Deck and the whirlpools again, as the Demo's site does.
- [ ] Say in Game Mechanics what else each kind of weapon does, such as the dash of a dagger, and how much Stamina a block or a shot costs. The Demo's site says it, as it does for the next eight tasks. `spikes/audit/state-1231/DemoPages.md` lists the texts. Check each number in the full game first.
- [ ] Say from how far an enemy hears and sees you, by day and by night, and with how much Stealth. Our bars only compare the ways of walking.
- [ ] Tell of the Sun Kissed chests and doors, which are there by day. We only tell of the Moon Kissed ones.
- [ ] Say from when to when a night is dark, how far a torch shines and that the Amulet of The Delver lets you see in the dark.
- [ ] Say how to sell only a part of a stack.
- [ ] Show the sparks in caves that heal you or make you faster, and the vines that you can cut for XP.
- [ ] Show on the page of a skill the quests and spells that raise it, such as the wishes of "A Lantern for the Sea".
- [ ] Name the best first spells on the page of the spells.
- [ ] Say what the people of Bisawa really do through the day, such as "Kneels in front of his house" instead of "Works".
- [ ] Decide what the site should say about the 213 things in the world that a player can use and that no page mentions. Begin with the 26 that open a text. First let the pipeline write `things.json` for the full game too, so that the build stops at a new thing that nobody has decided about.
- [ ] Say on the pages of Chief Renhai, Zoa and others which deed in a quest leads to which answer, and that Tama starts "Where the Wind Blows".

## 7. Improve the weakest pages

- [ ] Give all lists of items and spells one clear row on a phone. The lists of armor and jewelry are 20 screens long.
- [ ] Show the map of a place and the walkthrough of a quest earlier. The large picture pushes both below the first screen.
- [ ] Move the questions about lore on the pages of towns below the quests and people. On Akaga's page, seven parts stand before the map.
- [ ] Fill or remove the empty half beside the map on the pages of interiors and of people with little content.
- [ ] Shorten the long lists of sources on item pages.
- [ ] Find better pictures for the 361 items that show a shared symbol, first for quest items.
- [ ] Separate the overview of the skills from the planner on the page Character.
- [ ] Show no hover card in lists where it covers the rows and repeats them.
- [ ] Show the reward at the same place on every quest page.
- [ ] Keep the selected mark on the map when someone clicks beside it.
- [ ] Give "Casting spells" and "How spells work" names that tell them apart, and call "Magic items" the same everywhere.
- [ ] Repair the small flaws that `StateLook.md` lists in its finding 12.
- [ ] Keep titles larger than the headings below them on narrow phones, and lines of text short on wide screens. The branch is `steady-widths`.
- [ ] Try the hover cards in the browser of Steam's overlay on Windows, because a map once crashed it.
- [ ] Let VoiceOver in Safari read a page with thirty links that have hover cards.

## 8. Take pictures and films

- [ ] Film the spells. The Demo's site shows 15 of them with a film, and the full site only 3.
- [ ] Take the pictures of places again that show an empty corridor or hide what they should show. `StateLook.md` names the ten worst.
- [ ] Take pictures for steps of quests where a reader can't find something from the text and the map.
- [ ] Take pictures of the entrances of caves.
- [ ] Take pictures of what a text explains badly: the red letters of a crime, the icons of effects, and a Moon Kissed chest at night and at noon.
- [ ] Take the pictures for the gallery and the guessing game in the same sessions (`spikes/public-site/gallery/shots.md`).

## 9. Build the gallery and the guessing game

- [ ] Give the game more character. The page after a guess is bland, with a half empty lower part. The rest of the draft is approved (`spikes/public-site/gallery/concept.md`).
- [ ] Build the gallery. The tile "Language" in the menu then makes room for "Pictures".
- [ ] Build the game in which you guess where a picture was taken.

## 10. Be ready for the next update of the game

- [ ] Notice when Steam has a new version of the game.
- [ ] Set up Diffodil. A trial with the last update took under a minute. It named each changed value of the items and the places in our code that depend on a changed rule.
- [ ] Make the page about an update from the list of changed values that Diffodil writes.
- [ ] Export the game again after the studio's large update, and play what changed.
- [ ] Read the mini quests and the quests written as code, once the game uses them.

## 11. Remove the Demo from `main`

The branch `demo` keeps the live site, so nothing on `main` has to work for the Demo. This starts now, beside the other sections, because every leftover makes other work slower.

- [ ] Remove the Demo guide, all texts about the Demo and every `isDemo` from the site. Some pages of the full game still use the Demo's texts and icons.
- [ ] With the next export, take `gaps` out of the contract. Only the Demo had members that it couldn't export. Then the members marked `[NullOnlyForGap]` can no longer be null, and the checks for them go. `Stacking.addedLevel` and `SpellAction.eachProjectile` go too, because they never differ in the full game.
- [ ] Remove the check that searches the public site for beta content, once the full game is public.
- [ ] Update the README, the agent instructions and the skills.

## 12. Before and on the release day

- [ ] Read all new sentences, and look at every kind of page on a phone, a tablet and a desktop, in Chrome, Firefox and Safari.
- [ ] Repeat the test with new simulated readers.
- [ ] Ask Google to index the main pages, and hand in the new list of addresses.
- [ ] Once Johann is happy with the site, or Josh brings it up, ask Josh when it may go public.
- [ ] Post a short update for players, without spoilers.
- [ ] Remove old branches and worktrees, and take private notes out of this list.
- [ ] Ask for permission, then replace the Demo's site, make the repository public, protect `main`, and update the Steam guide and the Discord posts.

## Not planned

- The map stops at once when you let go of it. We tried a map that keeps gliding, and it caused more problems than it solved.
- We don't export the Demo again. Section 11 removes the code that would need it.
- The names at the marks of the map keep their own look.

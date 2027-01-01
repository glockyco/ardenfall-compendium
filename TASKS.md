# What is left until the release

Ardenfall is released on 25 January 2027. By then, the site of the full game should be ready to replace the site of the Demo. This list has all the work until then, in the order in which it should be done. Six audits of 31 December are behind it (`spikes/audit/state-1231`). Finished tasks are in the Git history.

When the studio publishes its next large update, section 10 comes first.

## 1. Publish what is already corrected

- [ ] Publish the preview for Josh again, after permission. It still has the broken sentence "Most everyone pay these prices" and the old directions in several walkthroughs.

## 2. Make sure that nothing can get lost

- [ ] Wait until the first backup of the projects to Google Drive has finished, and then restore one picture from it as a test. Until then, the pictures and exports of the full game exist only on one Mac.
- [ ] Move the scripts for exports, pictures and films that we need for every update from the ignored folder `spikes/` into the repository.

## 3. Build the way to publish the full game

At the moment, `main` can publish the preview but not the real site.

- [x] Let `deploy` build and publish the full game. It refuses today, and its commands only know the Demo.
- [x] Store the published documents and pictures where GitHub and a second computer can get them, once the place is decided.
- [ ] Prepare the release day: the site goes online with the last version that we have checked, and each page names it. The new version follows as soon as it is exported and compared.
- [x] Accept a new name of the game. Our tools only accept "Ardenfall Alpha".
- [x] Lead the 35 addresses that only the Demo has to the closest page. Our Steam guide links to one of them, `/demo-guide`.
- [ ] Compare each page of the live Demo with the full game, so that nothing else gets lost in the switch.
- [ ] Practice the release and the way back to the old site, after permission.

## 4. Correct what is wrong

- [ ] Say on the pages of Zoa and Chasa that they still help you if you break the beam before you ask Iago.
- [ ] Tell nobody to open a lock for a quest when the quest can't notice it. The cage in "An Unlikely Unlocking" stays without effect, because the quest's link to its door is deleted in the game. The export has such links without an object and a position.
- [x] Name the game's version on every page.

## 5. Play the full game

The plan is in `spikes/session/plays-plan.md`. All 25 walkthroughs have been played in 0.8.3.22, and nearly every session found mistakes.

- [ ] Play the single replies and ways of the walkthroughs that nobody has tried yet.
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
  - Korsa Niru Temple Ruins: does the black ball at (-452, 79, 73) shoot, and who is the stranger of level 13 at (-451, 65, 70)?
  - Waterlogged Cavern: does the water run off, and can you reach the Fallen Star at (2462, 13, 25) only then?
  - Chasm: where does the Small Gap at (145, 23, -1026) lead?
  - Wazumo Ruin: do the holes in the walls take you to the other halls?
  - Sharabyu Ruins: where is the way down to the captives at (142, 67, -231)?
  - Bisawa: does the bubble from the vent at (-158, 35, -1049) carry you up, as in the Demo?
  - Falanas-Maro Settlement: is the glowing green plant good for something, and why does nobody live there? The place has no text.
  - Kawasi Plantation: what do Ami and Ore Kawasi grow, and how do you get to the chest on the floating island at (-444, 199, -243)? The place has no text.
  - Katsowa Coastal Cavern, for the page about the first hour: see the stave from (2615, 34, -728) break the blue vines at (2581, 41, -886), and try a Scroll of Standard Ice Spike on them. We know from the files that they yield to frost only. Walk hurt into the red sparks at (2602, 34, -782) from outside. The files say that they heal about 50 health when you step in. The page tells of them once somebody has seen it.
  - Pictures for three steps of the first hour, as `photos/quests/first-hour/<name>.png`: `vines` at (-372, 39, -1098) on the beach, `stave` with the camera at (2615, 36, -734) and the look at (2615, 34, -728), and `blue-vines` with the camera at (2580, 40, -878) and the look at (2580, 38, -886). Then name them in `start/first-hour.md`.
  - Katsowa Coastal Cavern: how do you get up to the two Potions of Standard Levitation at (2675, 45, -909)? Jumping over the rocks at (2666, 38, -913) ends at a height of 42.
  - Strange Cavern under the first beach: what is in the Pirate's Chest at (-580, 31, -1154)? We know the way in, at (-584, 24, -1159).

## 6. Answer the questions that readers have

- [ ] Take over what only the Demo's site tells about its places, once somebody has seen it in the full game (`site/src/lib/guide/places.ts` on the branch `demo`): the way into the Strange Cavern, the places of some 30 chests in words, the houses of Bisawa with their owners, and the Small Gap in the Bubbledew Cavern.
- [ ] Explain how to get up to the floating islands and down again. 330 pages name one, and none says how. The Demo's site has a page for this.
- [ ] Say how strong the creatures of each region and place are.
- [ ] Answer questions about the Steam Deck and the whirlpools again, as the Demo's site does.
- [ ] Say in Game Mechanics what else each kind of weapon does, such as the dash of a dagger, and how much Stamina a block or a shot costs. The Demo's site says it, as it does for the next eight tasks. `spikes/audit/state-1231/DemoPages.md` lists the texts. Check each number in the full game first.
- [ ] Say from how far an enemy hears and sees you, by day and by night, and with how much Stealth. Our bars only compare the ways of walking.
- [ ] Tell of the Sun Kissed chests and doors, which are there by day. We only tell of the Moon Kissed ones.
- [ ] Say from when to when a night is dark, how far a torch shines and that the Amulet of The Delver lets you see in the dark.
- [ ] Say how to sell only a part of a stack.
- [ ] Show the sparks in caves that heal you or make you faster, and the vines that you can cut for XP.
- [ ] Show on the page of a skill the quests and spells that raise it, such as the wishes of "A Lantern for the Sea".
- [ ] Name the best first spells on the page of the spells.
- [ ] See in the game how Iago the Old rests in Bisawa from 6:00 to 12:00. The object there is only called `rest`, so his page says "Rests". In the Demo he kneeled in front of his house.
- [ ] Decide what the site should say about the 194 things in the world that a player can use and that no document mentions. Nine of them are benches that the map shows, so let `things.ts` count what the rules, the walkthroughs and the creation page tell. It also says that nothing switches on the two bubble lifts, although unblocking the vents does. Begin with the winds that throw a player from island to island above the plains. First let the pipeline write `things.json` for the full game too, so that the build stops at a new thing that nobody has decided about.
- [ ] Say on the pages of Chief Renhai, Zoa and others which deed in a quest leads to which answer, and that Tama starts "Where the Wind Blows".

## 7. Improve the weakest pages

- [ ] Find better pictures for the items that still show a shared symbol. Recipes show what they make. The 16 quest items without a picture, such as the Vine of Chaos, show the sign of a quest, and only the picture of its step shows where it grows.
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
- [ ] Make a page `/updates` that tells players what an update changed, from the first version after the release on. It has a part for each version, the newest on top, and "About" and the version number link to it. Each part says in a sentence which kinds of weapons, armor and spells became stronger or weaker and by how much, with the full list in a fold, and which quests and people changed, without endings. The numbers come from the two exports and are those of the game's inventory, which the page has to say. Somebody writes the sentences about quests by hand.
- [ ] Export the game again after the studio's large update, and play what changed.
- [ ] Read the mini quests and the quests written as code, once the game uses them.

## 11. Remove the Demo from `main`

The branch `demo` keeps the live site, so nothing on `main` has to work for the Demo. This starts now, beside the other sections, because every leftover makes other work slower.

- [x] Remove the Demo guide, all texts about the Demo and every `isDemo` from the site. Some pages of the full game still use the Demo's texts and icons.
- [ ] With the next export, take `gaps` out of the contract. Only the Demo had members that it couldn't export. Then the members marked `[NullOnlyForGap]` can no longer be null, and the checks for them go. `Stacking.addedLevel` and `SpellAction.eachProjectile` go too, because they never differ in the full game.
- [x] Remove the check that searches the public site for beta content, once the full game is public.
- [x] Update the README, the agent instructions and the skills.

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

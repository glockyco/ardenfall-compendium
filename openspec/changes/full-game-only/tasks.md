# What is left until the release

Ardenfall is released on 25 January 2027. By then, the site of the full game should be ready to replace the site of the Demo. This list has all the work until then, in the order in which it should be done.

## 1. Finish the pages in progress

- [x] Write home, quests, regions, achievements and Game Mechanics for the full game.
- [x] Add a button that shows the place of a row on the map, and keep the heading of a long page in view.
- [x] Show the right name on the quest map. When you point at one quest, the map showed the name of the quest you clicked before.
- [x] Treat places as reachable unless we can prove that they aren't. The number of pages that call something unconfirmed went from 517 of 1,188 to 211 of 1,178. Most of these are about items without a known source.
- [x] Replace "unconfirmed" with two clear states. Whatever is placed in the world counts as obtainable, unless a barrier, a disabled area or something similar excludes it. Whatever has no source can't be obtained in this version, and its page says so. First search all files of the game for references that our export doesn't read, because a gap there would turn into a false claim.
- [x] Rework the pages about factions, enchantments and the words of Ardenfall. They only listed data and didn't answer the questions that bring people there.
- [ ] Read all new text, test everything together, show the pages and ask for permission to push `main`.

## 2. Fix known problems

- [x] Show all opening hours of Yoichi Shuncho. His page said that he closes at 12:00, but he only takes a break.
- [x] Remove "On Drink" and "On Consume" from recipes. Players drink the potion, not the recipe.
- [x] Improve the search. "best sword" found a note called "Password", "house" missed the house near Akaga, and "ishgana inn" missed Yurtkeeper Nori, who rents out beds there.
- [x] Search the text of books too, so that a player who remembers a sentence can find the book.
- [x] Rewrite unfinished sentences such as "Once you talk to Outlaw Guard Yorish in the quest "Disenchanted"." They are on about 80 pages.
- [ ] Make it faster to find something in the long lists on a phone. The list of spells is about 12 screens long, and the list of weapons about 10.
- [x] Use the same names and pictures for the kinds of items everywhere. Home said "Magic items", but the page Items said "Slates, scrolls and staves".
- [ ] Link reputation with Bisawa to the faction. In "Between a rock and a hard place", it leads to the village.
- [ ] Say that Yoichi Shuncho sells potions. The page of Akaga lists him with "jewelry, recipes, slates and more", so a player who looked for potions there nearly missed him.
- [ ] Make clear who pays the selling price. A player read "Selling price 72 Diyuul from Sazziad Merchant" as the price that the merchant asks.
- [ ] Give "Casting spells" and "How spells work" names that tell them apart. A new visitor opened both to find out which one she needed.
- [ ] Read the reports of the simulated players again (`spikes/audit/ea-1229` and `spikes/audit/ea-1230`), and add every problem that still exists to this list.
- [ ] Try the tooltips with a screen reader and in the browser of the Steam overlay. The steps are in [`tooltips`](../tooltips/tasks.md).
- [ ] Test the rules that no test covers. On 28 December, we put mistakes into the code on purpose, and ten of them went unnoticed (`spikes/audit/audit-1228/testing.md`). One of them read "more than 5" as "at least 5".

### Make the site look and read as one

The font sizes, spaces and labels differ between places that do the same job, because the rules only stand in a guide and nothing checks them. Five audits of 30 December are in `spikes/audit/ea-1230/personas`.

- [ ] Give each kind of text, space and state one look, use it on every page, and let a check fail on any other.
- [x] Say facts of the same kind alike. In the services of Chasa, two sentences about the same quests had different sizes.
- [ ] Give the selected step or row another colour than the one under the pointer.
- [x] Replace header pictures that show nothing of the person's surroundings, such as the one of Yusuf Sherin.
- [x] Replace strange labels, such as "Midnight to midnight" for a person who stays in one place all day.
- [x] Let a check find curly quotes and the other patterns that the text rules exclude.
- [x] Rewrite the sentences that the site fills in from patterns, and add a script that lists every new or changed pattern once. Read that list before each release and after each export, because good writing needs regular reading.
- [x] Fix what the simulated players found on 30 December. Steps no longer reveal the endings, the mouse wheel no longer changes a character, lists show where to buy something and for how much, and a new table compares all creatures.
- [ ] Say on the pages of Zoa and Chasa that they still help you if you break the beam before you ask Iago.
- [ ] Build the new menu on the branch `menu`. World opens six equal tiles and Character four, and the regions leave the menu. The sixth tile of World is "Words" until the gallery exists, and "Pictures" after that.
- [ ] Build the new landing page on the same branch. "Quests" lists the regions with their quests and what the reader has done, and World and Character have the same tiles as in the menu.
- [ ] Repeat the audits with new testers, once the shared design and the new sentences are on all pages.

## 3. Add what is missing on nearly empty pages

On 30 December, 7 people, 4 places and 63 items had fewer than 60 words on their page.

- [x] Show what people say. The pages of 84 people now have a part "Dialogue", in which every question opens its answer.
- [ ] Say on the pages of Chief Renhai, Zoa and others which deed in a quest leads to which answer.
- [ ] Let the search find a question that players can ask someone.
- [ ] Find out who starts "Where the Wind Blows". Renhai's page says that she does, and the page of the quest names Tama.
- [x] Find out where the items without a known source come from. They are about two thirds of the nearly empty item pages. The cause can be missing data in our export, a mistake in our rules, or an item that the game doesn't hand out yet.
- [ ] Look at the four places in the game and describe what is there: Arakasha Stronghold, Sari Outlook, Utsu-Ara Smithy and the Small Cavern in the Plains of Gan.

- [x] Write a sentence about each place that players can see or hear of but not reach. Otherwise they keep looking for a way.
- [ ] Add pictures to the steps of quests that have none.
- [ ] Take pictures of the entrances of caves. Only two of them have one.

## 4. Export everything that a player can use

A lot of the game is behind things that you click, open or walk into. Our export doesn't know all kinds of them yet, such as stoves, training dummies and many objects that open a text.

- [x] Extend the mod so that it lists every such thing. The plan is in [`track-interactables`](../track-interactables/proposal.md).
- [x] Let the mod also export the values that we copied from the game's files by hand (`pipeline/src/rules/unexported.ts`).
- [x] Stop the export with an error when the connection to the game breaks, when other mods are active, when memory runs out or when the game has a new kind of effect. Until now, some of these went unnoticed.
- [x] Export version 0.8.3.22, which Steam installed on 29 December, and compare it with 0.8.3.21. This is also our rehearsal for the studio's next large update. The [roadmap](../../../ROADMAP.md) says what is still missing for updates.
- [x] Take the values from that export and delete `pipeline/src/rules/unexported.ts`, which stood in for them.
- [ ] Export the Demo again with the current mod, and then delete `pipeline/src/snapshot/awaited.ts`. It says which members the older export lacks.
- [x] Keep a copy of each version of the game that we export, because Steam deletes the old one. `bun run game:keep` makes it, and 0.8.3.22 is kept.
- [ ] Read the mini quests and the quests written as code, once the game uses them. Version 0.8.3.22 has the classes and only tests of its developers.
- [ ] Decide what the site should say about each thing that the new export finds.

## 5. Play the full game

Ask for permission before starting the game, and tell the coordinator before and after.

- [x] Find out why the sky is white by day in the full game but never in the Demo. The game itself looks like this, so no picture has to be taken again for its sky. Less haze and more light in dark places are fine, because they help readers to see.
- [ ] Take 13 pictures of places again, because they hide or cut off what they should show. `game-pictures` says how to choose a view.
- [x] Find out what the objects "Akaga Fog" and "Tornado" are. Both are switched off when a game starts and draw nothing, so the maps go on hiding them.
- [ ] Follow the walkthroughs of all 25 quests, including every ending. So far, nobody has checked them by playing the full game.
- [ ] Answer the 22 open questions about the rules (`spikes/audit/ea-1229/RulesOpen.md`).
- [ ] Go to the things that we only tried in the Demo and to those that no path leads to, and look for the Rusty Key and for the Pearl Lichen that lies 7 m below the ground near Sinang Hollow (x -232, z -1027) (`spikes/audit/ea-1230/PlaysToMake.md`).
- [ ] Check two claims about weapons: whether the slam of a greataxe hits enemies that the swing missed, and how far a dagger reaches.
- [ ] Find out what works against a Kimashi, whether the game has a compass and quest markers, and how to assign items with a controller. Players asked about all three.
- [ ] Check whether you can still get past the Giant Creature by sea. If so, show the whirlpools on the page of the achievement "Rule Breaker".
- [ ] Take the missing and the bad pictures again (`spikes/audit/ea-1230/PicturesToTake.md`). Take the pictures for the gallery in the same session (`spikes/public-site/gallery/shots.md`), because nearly all of ours show the day in clear weather.

## 6. Show the site to the developers

- [ ] Put the full site online at its own address with a password. Its link for reporting mistakes must not lead to the public list.
- [ ] Ask for permission, then send Josh the address. Ask him whether we may post about the site, when it may replace the site of the Demo, and what he thinks of the hidden endings on quest pages. Some communities like to wait a while after a release before a wiki shows everything.
- [ ] After his answer, post a short update without spoilers for players, with the new landing page and strong pictures.
- [ ] Fix what the developers find.

## 7. Add lore, a gallery and a guessing game

All three belong into the release.

- [ ] Build the pages about lore. Each answers one question, such as "Where does the fog come from?", with the words of everyone who has an answer (`spikes/public-site/lore`). Improve the sample first: its top picture shows no fog, and one of its sentences is awkward.
- [ ] Build the gallery (`spikes/public-site/gallery`). First decide what people would do there and which features help them with it.
- [ ] Build a game in which you guess where a picture was taken. It can be played at any time, in rounds, and not only once a day.
- [ ] Find other pages on which a picture would help, and leave out those where it would be too much.

## 8. Remove the Demo from `main`

The branch `demo` keeps the live site, so `main` doesn't need any of this.

- [ ] Remove the Demo guide, all texts about the Demo and every `isDemo` from the site. Tests that read the Demo's pages get invented data or the pages of the full game.
- [ ] Remove everything for the Demo from the pipeline and the controller.
- [ ] Remove the mod for the Demo, and merge the code that was only split because there were two mods.
- [ ] Remove the check that searches the public site for beta content, once the full game is public.
- [ ] Update the README, the agent instructions and the skills.

## 9. Release

- [ ] Write a page for the first hour of the game, based on what we saw while playing.
- [ ] Export the game again after the studio's large update, and play what changed.
- [ ] Show the version of the game on every page.
- [ ] Decide where the pictures and clips of the full game are stored.
- [ ] Look at every kind of page on a phone, a tablet and a desktop, and in Chrome, Firefox and Safari.
- [ ] Practice the release, and also how to go back to the old site.
- [ ] Ask for permission, then replace the Demo's site, make the repository public, and update the Steam guide and the Discord posts.

## Not planned

- The map stops at once when you let go of it. We tried a map that keeps gliding, and it caused more problems than it solved.

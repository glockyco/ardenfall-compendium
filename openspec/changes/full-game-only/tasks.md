# What is left until the release

Ardenfall is released on 25 January 2027. By then, the site of the full game should be ready to replace the site of the Demo. This list has all the work until then, in the order in which it should be done.

## 1. Finish the pages in progress

- [x] Write home, quests, regions, achievements and Game Mechanics for the full game.
- [x] Add a button that shows the place of a row on the map, and keep the heading of a long page in view.
- [x] Show the right name on the quest map. When you point at one quest, the map showed the name of the quest you clicked before.
- [ ] Treat places as reachable unless we can prove that they aren't. On 30 December, 514 of 1,188 pages called something unconfirmed. Count them again afterwards.
- [x] Rework the pages about factions, enchantments and the words of Ardenfall. They only listed data and didn't answer the questions that bring people there.
- [ ] Read all new text, test everything together, show the pages and ask for permission to push `main`.

## 2. Fix known problems

- [x] Show all opening hours of Yoichi Shuncho. His page said that he closes at 12:00, but he only takes a break.
- [x] Remove "On Drink" and "On Consume" from recipes. Players drink the potion, not the recipe.
- [ ] Improve the search. "best sword" finds a note called "Password", "house" misses the house near Akaga, and "ishgana inn" misses Yurtkeeper Nori, who rents out beds there.
- [ ] Search the text of books too, so that a player who remembers a sentence can find the book.
- [ ] Rewrite unfinished sentences such as "Once you talk to Outlaw Guard Yorish in the quest "Disenchanted"." They are on about 80 pages.
- [ ] Make it faster to find something in the long lists on a phone. The list of spells is about 12 screens long, and the list of weapons about 10.
- [x] Use the same names and pictures for the kinds of items everywhere. Home said "Magic items", but the page Items said "Slates, scrolls and staves".
- [ ] Link reputation with Bisawa to the faction. In "Between a rock and a hard place", it leads to the village.
- [ ] Read the reports of the simulated players again (`spikes/audit/ea-1229` and `spikes/audit/ea-1230`), and add every problem that still exists to this list.
- [ ] Try the tooltips with a screen reader and in the browser of the Steam overlay. The steps are in [`tooltips`](../tooltips/tasks.md).
- [ ] Test the rules that no test covers. On 28 December, we put mistakes into the code on purpose, and ten of them went unnoticed (`spikes/audit/audit-1228/testing.md`). One of them read "more than 5" as "at least 5".

## 3. Add what is missing on nearly empty pages

On 30 December, 7 people, 4 places and 63 items had fewer than 60 words on their page.

- [ ] Show what people say. We have the conversations of 144 of the 225 people with a name, but their pages show almost nothing of them. For example, Yusuf Sherin tells you that he is a surveyor, and his page doesn't mention it. An attempt in September was hard to read. Try again with a few very different people, and show the drafts before all pages change.
- [ ] Find out where the items without a known source come from. They are about two thirds of the nearly empty item pages. The cause can be missing data in our export, a mistake in our rules, or an item that the game doesn't hand out yet.
- [ ] Look at the four places in the game and describe what is there: Arakasha Stronghold, Sari Outlook, Utsu-Ara Smithy and the Small Cavern in the Plains of Gan.

- [ ] Write a sentence about each thing that players can see but not reach. Otherwise they keep looking for a way.
- [ ] Add pictures to the steps of quests that have none.

## 4. Export everything that a player can use

A lot of the game is behind things that you click, open or walk into. Our export doesn't know all kinds of them yet, such as stoves, training dummies and many objects that open a text.

- [x] Extend the mod so that it lists every such thing. The plan is in [`track-interactables`](../track-interactables/proposal.md).
- [x] Let the mod also export the values that we copied from the game's files by hand (`pipeline/src/rules/unexported.ts`).
- [x] Stop the export with an error when the connection to the game breaks, when other mods are active, when memory runs out or when the game has a new kind of effect. Until now, some of these went unnoticed.
- [ ] Export version 0.8.3.22, which Steam installed on 29 December, and compare it with 0.8.3.21. This is also our rehearsal for the studio's next large update. The [roadmap](../../../ROADMAP.md) says what is still missing for updates.
- [ ] After that export, take the values from it and delete what stood in for them: `pipeline/src/rules/unexported.ts` with its use in `pipeline/src/publish/basics.ts`, and `pipeline/src/snapshot/awaited.ts` with its use in `load.ts`. The latter says which members older exports lack.
- [x] Keep a copy of each version of the game that we export, because Steam deletes the old one. `bun run game:keep` makes it, and 0.8.3.22 is kept.
- [ ] Read the mini quests and the quests written as code, once the game uses them. Version 0.8.3.22 has the classes and only tests of its developers.
- [ ] Decide what the site should say about each thing that the new export finds.

## 5. Play the full game

Ask for permission before starting the game, and tell the coordinator before and after.

- [ ] Compare our pictures with what a player sees, before we take any others. On many daylight pictures of the full game, the sky is white and the sea is bright green, while the Demo has a blue sky at the same place and hour (`spikes/public-site/gallery/sky.jpg`). If our tool causes this, repair it and take the pictures of all places again.
- [ ] Follow the walkthroughs of all 25 quests, including every ending. So far, nobody has checked them by playing the full game.
- [ ] Answer the 22 open questions about the rules (`spikes/audit/ea-1229/RulesOpen.md`).
- [ ] Go to the places that are still unconfirmed, and to those that we only tried in the Demo (`spikes/audit/ea-1230/PlaysToMake.md`).
- [ ] Check two claims about weapons: whether the slam of a greataxe hits enemies that the swing missed, and how far a dagger reaches.
- [ ] Find out what works against a Kimashi, whether the game has a compass and quest markers, and how to assign items with a controller. Players asked about all three.
- [ ] Check whether you can still get past the Giant Creature by sea. If so, show the whirlpools on the page of the achievement "Rule Breaker".
- [ ] Take the missing and the bad pictures again (`spikes/audit/ea-1230/PicturesToTake.md`). Take the pictures for the gallery in the same session (`spikes/public-site/gallery/shots.md`), because nearly all of ours show the day in clear weather.

## 6. Show the site to the developers

- [ ] Put the full site online at its own address with a password. Its link for reporting mistakes must not lead to the public list.
- [ ] Ask for permission, then send Josh the address. Ask him whether the full site may go public before 25 January, and what he thinks of the hidden endings on quest pages.
- [ ] Fix what the developers find.

## 7. Remove the Demo from `main`

The branch `demo` keeps the live site, so `main` doesn't need any of this.

- [ ] Remove the Demo guide, all texts about the Demo and every `isDemo` from the site. Tests that read the Demo's pages get invented data or the pages of the full game.
- [ ] Remove everything for the Demo from the pipeline and the controller.
- [ ] Remove the mod for the Demo, and merge the code that was only split because there were two mods.
- [ ] Remove the check that searches the public site for beta content, once the full game is public.
- [ ] Update the README, the agent instructions and the skills.

## 8. Release

- [ ] Write a page for the first hour of the game, based on what we saw while playing.
- [ ] Export the game again after the studio's large update, and play what changed.
- [ ] Show the version of the game on every page.
- [ ] Decide where the pictures and clips of the full game are stored.
- [ ] Look at every kind of page on a phone, a tablet and a desktop, and in Chrome, Firefox and Safari.
- [ ] Practice the release, and also how to go back to the old site.
- [ ] Ask for permission, then replace the Demo's site, make the repository public, and update the Steam guide and the Discord posts.

## Ideas that need a concept first

These are not tied to the release. The concepts come first, because both affect what we collect while we play the game.

- [ ] Make the lore easy to discover. It is spread over conversations, books, descriptions of items, rumors, and posts by the studio on Discord and Steam. The concept in `spikes/public-site/lore` proposes pages such as "Where does the fog come from?", which quote everyone who has an answer. It still needs a decision.
- [ ] Give the pictures of the game a place of their own, where people like to browse and come back. The concept in `spikes/public-site/gallery` proposes a gallery in which each view can be seen at dawn, by day, in the evening and at night, and a daily game in which you guess where a picture was taken. It still needs a decision.

## Not planned

- The map stops at once when you let go of it. We tried a map that keeps gliding, and it caused more problems than it solved.

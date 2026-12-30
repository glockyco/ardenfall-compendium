# Ardenfall Compendium roadmap

A player arrives with a question and leaves with the answer, the place on the map, and what it costs or changes.

Unfinished parts stay out of the menu, and a change removes what it replaces. A larger piece of work gets a proposal and a task list in `openspec/changes/`.

## What gets a page

A page exists for something a player can meet, hold, learn, join, read or visit in normal play, under the name the game shows. A single barrel, plant or coin is a marker on the map and a row on the item it can hold.

What the files hold but no player can reach stays out of pages, lists, search and map: land behind walls, content that the game has disabled and pieces of a future update. Reachability is [proven from the game](pipeline/AGENTS.md#decide-what-can-be-reached) and computed again for every build. Something that a player can see and that no proven way leads to gets a sentence, not silence.

A page is designed, not a dump of what the export knows. What people come for stands first and is easy to see, related facts stand together, long lists are grouped, and trivial things are one step away or left out. The page states facts and leaves the verdict to the player: no "worth buying", no best picks and no advice by level.

Pictures answer a question that the text can't, such as where an icon stands on the screen or what the vines look like. Places, people and creatures open with a screenshot from the game, taken where a player meets them, and items show a render of their own model. Until a picture exists, the page does without it.

Facts are generated from the game. Quest steps, decisions and short guides are written, and each step names the game objects it relies on so that a build stops when an update changes them.

## Before the release on 25 January 2027

Until the game is released, the site at ardenfall.compendiums.org covers the Demo and is built only from the released Demo, because the studio asks testers to avoid spoilers. Once the full site is right, ask Josh Stein whether some of it may be public earlier.

The tasks stand in one list, [`full-game-only`](openspec/changes/full-game-only/tasks.md), in this order: finish what is started, repair known faults, play all quests in the full game, show the site to others, rehearse an update, take the Demo out of `main`, release. New kinds of pages wait until the walkthroughs have been played, because a wrong step costs more trust than a missing page. The points below say what each part has to reach.

1. **Leave the Demo behind.** `main` describes only the full game, as [`full-game-only`](openspec/changes/full-game-only/proposal.md) plans. The branch `demo` keeps the live site and takes only corrections.
2. **Close the gaps that the Demo's site had**, for the full game:
   - A sentence for each thing that players see and can't reach.
   - Links from the reputation that a quest gives to the page of factions, plants on the pages of places, the field of view and the player's own map marks under Controls, and what an enchantment is.
   - A map that glides on after a drag, for the mouse and for touch.
   - Pictures for the steps of quests that have none.
   - A search in the text of books, or a reason against it.
   - Plays that show whether the slam of a greataxe hits someone whom the swing missed, and how far a dagger reaches.
3. **Show the developers the full site** at a preview address that only they can open. It has to answer what a beginner asks: healing, locks, crime, light, levels, controls and the first hour, checked in the full game. The Demo's text can't be copied, because some rules differ. Mistakes reported from the preview must not go to the public list, as the link in the footer does now.
4. **Rehearse an update** from one build of the game to the next. A patch must not make pictures outdated whose subject hasn't changed. The studio has announced one more large update before the release, so the full game has to be exported again after it. Missing for that:
   - Something that notices a new build of the Demo or the game on Steam.
   - An export of the rules that only the game's files hold (`pipeline/src/rules/unexported.ts`), because a patch can change them unnoticed.
   - A copy of the accepted build, because Steam replaces the installed one.
   - A report when the mod meets a kind of spell or enchantment effect that it doesn't know. It passes over them silently, and `pipeline/src/update/kinds.ts` leaves spells, enchantments and effects out of the comparison.
   - A list of the values that changed, for the page that says what a patch did.
   - The comparison that finds spells whose look has changed, which exists only as scripts outside of the repository.
   - An export that refuses to run with other mods, closes the game when it is interrupted and stops when it needs too much memory, and a run for pictures that stops when it loses the game.
5. **Rehearse the release day** with the full documents, built the way they go public. Decide where the full game's pictures and clips are stored, and try the way back to the version before.

## On the release day

- The full game takes the place of the Demo at ardenfall.compendiums.org, the one address that players are told. The Demo's pages and texts go. A page that both have keeps its address, and an address that only the Demo had leads to the nearest page.
- The preview address closes, or serves to look at the next update.
- A page about something unconfirmed is public with a clear mark that says what isn't known. Something proven to be out of reach stays out.
- Every page says which version of the game it describes.
- The date isn't a gate. If the full site isn't right by then, the Demo's stays until it is.

## After the release

- Correct the numbers on the day of a patch, and say what changed.
- Answer what players then ask on Steam, Reddit and Discord, the most frequent questions first.
- What works against a creature, which quests exclude each other or can be missed, where to brew and cook, and the names and words of the world.
- Clips of the attacks of each kind of weapon, as spells have them.
- Marks for places that a player has already found.

## Questions that the site has to answer

They come from the game's Steam forum. The Demo's site answers them, except what works against a Kimashi. Each one has to be answered again for the full game.

1. How do I reach [each ending](https://steamcommunity.com/app/1154960/discussions/0/567053482373153582/) of "Between a Rock and a Hard Place"?
2. Where is the [Vine of Chaos](https://steamcommunity.com/app/1154960/discussions/0/758430465206133731/)?
3. The hermit is dead. [Do I have to start over?](https://steamcommunity.com/app/1154960/discussions/0/695375393909353778/)
4. Does anything [carry over from the Demo](https://steamcommunity.com/app/1154960/discussions/0/767436396145232846/)?
5. Which [stats](https://steamcommunity.com/app/1154960/discussions/0/767436396145263741/) do I need to see everything?
6. How do I [heal](https://steamcommunity.com/app/1154960/discussions/0/792200576013306902/)?
7. How do I start as a mage when I [own no spell](https://steamcommunity.com/app/1154960/discussions/0/804594567087230409/)?
8. How do I [get down](https://steamcommunity.com/app/1154960/discussions/0/567053482373263350/) from the island after the tutorial?
9. How do I get the [Island Hopper](https://steamcommunity.com/app/1154960/discussions/0/686365798279710013/) achievement?
10. What do [summoned creatures](https://steamcommunity.com/app/1154960/discussions/0/562532756309060569/) do at each spell level?
11. How do I reach the [chest above the first cave](https://steamcommunity.com/app/1154960/discussions/0/809096595266183838/)?
12. How do I beat a [Kimashi](https://steamcommunity.com/app/1154960/discussions/0/758430465206005920/)?

# Ardenfall Compendium roadmap

A player arrives with a question and leaves with the answer, the place on the map, and what it costs or changes.

Unfinished parts stay out of the menu, and a change removes what it replaces. A larger piece of work gets a proposal and a task list in `openspec/changes/`.

## What gets a page

A page exists for something a player can meet, hold, learn, join, read or visit in normal play, under the name the game shows. A single barrel, plant or coin is a marker on the map and a row on the item it can hold.

A player gets everywhere unless something in the game [closes the way](pipeline/AGENTS.md#decide-what-can-be-reached), because the calculation knows no jumps, drops, swimming or lifts and its doubts would tell nothing about the game. It is computed again for every build.

Everything is either obtainable or not. Whatever lies, stands or is given somewhere in the game counts as obtainable, as long as nothing in the data rules it out. An item or a spell that only the files of the game have, or that lies only where nobody gets to, keeps its page, because players find its name elsewhere and ask for it. The first sentence says that they can't get it in this version. The list of its kind shows it on request, the search puts it after everything else, and no other page names it or leads to it. Versions of an obtainable item that nobody can get don't stand on its page, which says how many there are.

What the developers have closed stays out of pages, lists, search and map: land behind a row of invisible walls, parts of the world that the build leaves out, content that the game has disabled and pieces of a future update. A trick that leads there changes nothing. A place that a player sees or hears of and can't get to gets one sentence where they would look for it, and the search finds it.

A page is designed, not a dump of what the export knows. What people come for stands first and is easy to see, related facts stand together, long lists are grouped, and trivial things are one step away or left out. The page states facts and leaves the verdict to the player: no "worth buying", no best picks and no advice by level.

Pictures answer a question that the text can't, such as where an icon stands on the screen or what the vines look like. Places, people and creatures open with a screenshot from the game, taken where a player meets them, and items show a render of their own model. Until a picture exists, the page does without it. A picture may have less haze or more light than the game, so that readers can see what is there. It never shows something that the game doesn't, such as light that was calculated afterwards, and it never leaves out what a player would look for in that place.

Facts are generated from the game. Quest steps, decisions and short guides are written, and each step names the game objects it relies on so that a build stops when an update changes them.

## Before the release on 25 January 2027

Until the game is released, ardenfall.compendiums.org only covers the Demo, because the studio asked testers not to spoil the full game. That site lives on the branch `demo` and only gets corrections. `main` only covers the full game. When the full site is ready, we ask Josh Stein whether it may go public before the release.

[The task list](openspec/changes/full-game-only/tasks.md) has everything that is left to do, in order. We play all quests before we add new kinds of pages, because a wrong step in a walkthrough harms players more than a missing page.

Before the developers see the site, it has to answer the questions of someone who has just started: how to heal, how to pick locks, what happens after a crime, how to see in the dark, how to level up and which keys to press. The answers have to come from the full game, because some rules of the Demo were different.

We also have to be ready for updates, because the studio plans another large one before the release. These parts are missing:

- We don't notice when Steam has a new version of the game.
- We have no list of the values that an update changed, such as prices and damage. The page about an update needs it.
- The scripts that find spells with a new look are still in `spikes/`. They belong into the repository, so that we only film those spells again.

## On the release day

- The site of the full game replaces the site of the Demo at ardenfall.compendiums.org. Pages that exist in both keep their address. Addresses that only the Demo had lead to the closest page.
- If the full site isn't ready on that day, the site of the Demo stays online until it is.

## After the release

- Correct the numbers on the day of an update, and tell players what changed.
- Answer the questions that players ask on Steam, Reddit and Discord, the most frequent ones first.
- Film the attacks of each kind of weapon, like the spells.
- Let players mark the places on the map that they have already found.

## Questions that the site has to answer

Players asked these in the game's Steam forum. The site of the Demo answers all of them except the one about the Kimashi. The answers have to be checked again for the full game.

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

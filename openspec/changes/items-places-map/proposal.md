# Items, places and the map

## Why

A player who needs a potion, a key or a better sword asks where to get it and whether it is worth the way. No page answers that today. The export now holds every container, shop, plant, person and loose item with its position, and loot lists with the weights the game really uses. What is missing is the step that joins them and the pages that show the result.

This is stage 2 of the [roadmap](../../../ROADMAP.md). It is finished when every source of an item has a place and a price, a chance or a condition.

## What changes

For the player:

- An item page opens with what the game's tooltip says, then one table of where to get the item. Certain sources come first, then shops with their price, then chances. Each row names the place and marks it on the map beside it. After that comes what the item is used for. An item without a known source says so.
- Versions of one item, such as the four strengths of a potion, share a page, because players look for the potion.
- A place page says how to get there, how to get in, who is there, what is locked and with which key, and which things are worth the way.
- The map shows places first. A player picks an item, a person or a kind of thing, and the map marks every spot. Doors lead to the map of the interior.
- One search field in the header finds items and places by name and forgives small typos.
- Everything carries the look of the public site.

In the code:

- A publication step in `pipeline/` reads an accepted snapshot and writes one typed document per page, plus the search index and the map layers. It joins, computes prices and chances and words the result. The site only renders documents.
- One list of page kinds feeds the routes, the menu, the search and the sitemap.
- The site builds twice from one code base. The public build holds what [the roadmap allows before the release](../../../ROADMAP.md#before-the-games-release). The protected build adds the pages made from an export and goes to its own address behind a password. The public build must fail when a page from an export gets into it.

## Out of scope

- Pages for people, creatures, quests, spells and the character. They appear as plain names until their stage gives them a page.
- Saved progress, collections and planners.
- Opening the full compendium to the public.

## Decisions

- **One page per name a player reads, not per asset.** The game stores variants and templates as separate assets. Pages group rows that share a name and differ only in strength, quality or place. Rows that share a name but are different things stay apart and are told apart by what a player sees, such as the slot.
- **A template is not an item.** Rows that only pass values on to others get no page and no search result.
- **Chances are computed from the game's rules and never sampled.** `pipeline/src/rules/loot.ts` is checked against rolls made by the game. A list that one container holds several times gives the same roll several times, so its chances must not be combined as if they were independent.
- **Prices are shown for a named situation.** The price depends on skill, reputation and discounts. A page shows what a new character pays and links to the rule.
- **The map is drawn with deck.gl.** [Show the playable game](../show-the-playable-game/proposal.md) decides its picture, its edge and how it is used.
- **Static files for the public site.** The protected address needs a small Worker for the password and nothing else.

## Open questions

- How well a tooltip that is laid out like the game's reads on a phone. Two built pages with real data will show it before the rest is made.
- Whether interiors need their own capture settings. One captured interior settles it.
- How a player tells apart containers of the same kind in one place. Walking one place in the game with the finished page settles it.

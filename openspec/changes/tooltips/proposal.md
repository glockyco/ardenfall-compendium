# Tooltips for links

## Why

A player reads "The chest holds a Potion of Standard Levitation" or "You need Agility 5" and wants to know what that is before going on. Today the only way is to open the page, read it and come back. On a page with thirty links nobody does that. The question is always small: how long does the potion last, how hard does this creature hit, what does this effect do to me?

## What changes

- A link to an item, spell, creature, person, place, quest, achievement, attribute, skill, faction, effect or rule shows a small card beside it when the mouse rests on it or the keyboard reaches it. The card says what the thing is, in the order of the game's own item window, with the same picture and the same numbers as its page.
- A link to one version of an item shows that version. A link to an item with several versions shows what sets them apart.
- Numbers that depend on the character follow the reader's character.
- The build stops when a link that should have a card has none.

## Out of scope

- Phones. A tap follows the link, as it does today.
- Links inside the card, comparisons with what the reader wears, and a switch that turns the cards off.
- What the marks of the maps show on hover, beyond taking the look of the card.

## Decisions

[`design.md`](design.md) gives the rules, what each kind shows and the evidence.

- **A card never holds a fact that its page lacks.** A reader on a phone, without scripts or with a screen reader loses time and no information.
- **One card component and one data file for each page.** The kinds differ in what they fill in, not in how they look, so that all of them stay calm and alike.
- **Same functions as the pages and lists.** The card takes its values from the functions that already give them to the page, the list row and the search result, so they can't disagree.

## Open questions

- Whether a tap on a phone should open the card first, as in the compendiums of Afallon and The Bloodline.
- Whether the names in the large lists, whose rows show the numbers already, should have a card too.

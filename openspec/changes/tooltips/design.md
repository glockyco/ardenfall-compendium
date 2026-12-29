# Design

## Which links have a card

Every link to a thing has a card, wherever it stands: in a sentence, a list, a comparison, a table, on a picture or a medal, in the menu, in the panel of the map and among the results of the search. Things are items and their kinds, spells, creatures, people, places, quests, achievements, attributes and skills, traits and races, factions, rules and effects. The address of the link decides, and nothing in the source can switch a card off, because a link without its card looks broken to a reader who has seen others.

What has no card:

| Link                                                              | Reason that a reader sees                                                              |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| To the page that is open, or a part of it                         | The reader is there                                                                    |
| To the list of everything of a kind, such as all creatures        | Its name says all, and it leads to things instead of being one                         |
| Home, Demo guide, Map, Character, Factions, Game Mechanics, About | They are pages to read or to use. The parts of Character and Game Mechanics have cards |
| A film                                                            | It plays                                                                               |
| To another site                                                   | It isn't ours                                                                          |
| A result in the search of the map, a mark, a number on a map      | It is no link. A press shows the thing on the map with everything about it             |

[`tips.ts`](../../../site/src/lib/full/tips.ts) holds the addresses without a card. The build reads every link of every page, also those of the header, and stops at one that has neither a card nor a reason there.

## What each kind shows

A card answers "what is this, and does it matter to me now?" in at most a picture, a name, the kind, two sentences and five numbers. The order is that of the game's item window: name, what it asks for, main numbers, what it does. The game puts weight and value small at the edge, and the card leaves them out.

| Kind                   | Shows, in this order                                                                                                                                                                                                                   | Leaves out                                                       | Example                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Item                   | Picture. Name, type and slot. What it does. Damage or armor, heavy attack, Mana, cooldown, the skill it needs and what a lack costs. Our note where the words of the game are wrong or leave the main thing out                        | Where to get it, weight, value, price, durability, critical hits | **Potion of Standard Levitation**: "Potion" and for how long it lifts you                                                |
| Item with versions     | The same, with one line for each version and the number in which they differ, or only their names when they differ in words                                                                                                            | The ways to each version                                         | **Potion of Levitation**: Lesser, Standard and Supreme with their seconds                                                |
| Item without an effect | What it is for: the door a key opens, what a recipe makes, who wants a quest item. Otherwise the description of the game, and for a thing to sell its price                                                                            |                                                                  | **Isani Mushroom**: that nobody can brew in the Demo, and its price                                                      |
| Spell                  | Symbol. School. What it does. A line for each kind of thing that casts it, with its numbers, Mana and skill. The only thing that casts it stands by name                                                                               | Where to get them                                                | **Ice Spike**: slate, scroll and stave with their damage                                                                 |
| Creature               | Figure. Every place where it lives. Level, health, damage per hit, range, weaknesses and resistances, or that it is harmless                                                                                                           | Drops and XP, which don't say what it is                         | **Treasured Ogobi**: how much it can take and how hard and from how far it hits                                          |
| Person                 | Face. What they do for a player, and after what they do it for free. Hours, prices, the most they pay                                                                                                                                  | Their day, what they carry, how to rob them                      | **Zoa**: her price, and that she heals for free after a quest                                                            |
| Place                  | Picture across the card. Kind. The way in. Level of the creatures, the merchants, and in a village everyone who heals, trains, repairs, carries or has a bed. Someone who isn't there from the start has the condition behind the name | Loot, the list of everything in it                               | **Sinang Hollow**: "Gekki (after you talk to him) and Hermit Yogek"                                                      |
| Quest                  | Picture. Where it starts. What it is about, in the words of the game                                                                                                                                                                   | Steps, endings, rewards                                          | **A Lantern for the Sea**                                                                                                |
| Achievement            | Icon. What to do                                                                                                                                                                                                                       |                                                                  | **Thief**: "Steal something"                                                                                             |
| Kind of items          | How many it holds and which kinds, because names such as "Clothing and bags" leave that open                                                                                                                                           |                                                                  | **Potions**: potions and throwing potions                                                                                |
| Trait, race            | Icon. The words of the game. What the replies of a trait bring, or the skills of a race                                                                                                                                                | The replies themselves                                           | **Capitalist**                                                                                                           |
| Attribute, skill       | Icon. What it does. The value of the reader's character                                                                                                                                                                                | Items that raise it                                              | **Agility 5**: what Agility increases, and "Your character: 5"                                                           |
| Effect                 | Icon. The row of Game Mechanics: what it does and how it ends                                                                                                                                                                          |                                                                  | **Overburdened**: "You're carrying too much, so you move at half speed. Drop, sell or store something to get rid of it." |
| Rule                   | Title and its first sentences                                                                                                                                                                                                          | The drawing and its table                                        | **Lockpicking**                                                                                                          |
| Faction                | Emblem. Everything that its reputation changes, up to three sentences                                                                                                                                                                  | Members, all steps                                               | **Bisawa**: that Hiamo's prices follow it                                                                                |

**A part never passes for the whole.** A reader takes a card for the answer and doesn't open the page to check it. So a card either names all of something, says that there is more, or leaves it out:

- Where to get an item is left out. The card named the easiest way, and players took it for the only one.
- A spell showed the numbers of the thing that is easiest to get. They now stand behind each thing that casts it.
- A price or a service that changes after a quest says so.
- A village lists every kind of help in it, because a list of merchants and healers alone would mean that nobody rents a bed.
- A rule ends after a whole sentence, so no first sentence of a rule may be corrected only by a later one.

Numbers follow the reader's character wherever those of the page do, and a line says for which values they are, such as "With Strength 5 and Heavy Weapon 1". The game's window shows the damage without the character, so a number without that line looks wrong to a player who compares the two.

A mark of the map keeps its name on hover, because a press opens the panel with everything else, and a card at each mark would cover the marks beside it. The label takes the style of the card. Links in the panel and in the list beside a map have cards.

Icon-only buttons keep the browser's own `title`, which names a control and explains nothing.

## When it opens and goes

| Case                                 | Behaviour                                                                                                                             | Reason                                                                                                                                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mouse                                | Opens when it has rested on the link for 150 ms. Moving on the link starts the time anew. Its data loads as soon as the mouse arrives | Some people read with the mouse, and one that crosses a link asks for nothing. Nielsen Norman Group asks for a mouse at rest and 300 to 500 ms, Wikipedia waits 500 to 650 ms, and the compendiums 160 to 300 ms. Waiting for rest allows the shorter time |
| The next link                        | Opens after 50 ms while a card is open or has just gone                                                                               | A reader who goes down a list of goods compares them                                                                                                                                                                                                       |
| Leaving                              | Goes 200 ms after the mouse has left both the link and the card                                                                       | The way from the link to the card has to survive (WCAG 1.4.13, hoverable), and nothing may stay behind                                                                                                                                                     |
| Escape                               | Closes it alone, and it stays closed until the mouse or the focus reaches a link again                                                | WCAG 1.4.13, dismissible                                                                                                                                                                                                                                   |
| Press on the link                    | Closes it and follows the link                                                                                                        |                                                                                                                                                                                                                                                            |
| Keyboard                             | Opens for a link with visible focus, and goes when the focus does                                                                     | WCAG 2.1.1. A click also focuses a link, and doesn't ask for a card                                                                                                                                                                                        |
| Scrolling                            | The card moves with a link that has the focus, and goes when the link leaves the mouse                                                |                                                                                                                                                                                                                                                            |
| Search                               | The mouse and the arrow keys open the card of a result. Typing opens none and closes one                                              | Whoever types looks at the field                                                                                                                                                                                                                           |
| Finger                               | Nothing opens, and a tap follows the link                                                                                             | A link that needs two taps looks broken, and nothing on the card is missing on the page                                                                                                                                                                    |
| Screen reader                        | `role="tooltip"`, named by `aria-describedby` while it is open. The card holds no links                                               | [ARIA pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/)                                                                                                                                                                                          |
| No scripts, or the data doesn't load | The link works, and nothing opens. No "Loading" and no error                                                                          | A card is an extra                                                                                                                                                                                                                                         |

**Place.** [`tipanchor.ts`](../../../site/src/lib/full/tipanchor.ts) decides by what surrounds the link, and [`tipplace.ts`](../../../site/src/lib/full/tipplace.ts) calculates:

| Link                                   | Card                                                                 | What stays in view                                                |
| -------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| In a sentence                          | Above its line, or below it near the header                          | The line, and what is still to be read                            |
| The name of a row in a list or a table | Above or below the whole row, beginning where the name ends          | Every number of the row, and the way to the names above and below |
| A picture with its name                | Above or below the picture, or beside it where the window is too low | The whole picture                                                 |
| A link that spans a part of the page   | Beside the mouse                                                     |                                                                   |
| A result of the search                 | As in a list, below the field                                        | What the reader types                                             |

A link that breaks into two lines counts by the line under the mouse. The card never covers its link and stays below the header. A card that is too high for that at a row covers the header rather than the numbers.

The first draft put the card to the right of a name in a list, which hid its price or its damage. The rule for sentences comes from counting the words that a card of 320 x 210 px hides at 1280 px, as an average over all links of a page:

| Page                                     | Card beside the link | Below                  | Above             |
| ---------------------------------------- | -------------------- | ---------------------- | ----------------- |
| Walkthrough, words on the same line      | 3.9                  | 0                      | 0                 |
| Walkthrough, words of the same paragraph | 11.1                 | 15.6, still to be read | 9.5, read already |
| Demo guide, words on the same line       | 5.1                  | 0                      | 0                 |
| Gekki's goods, words of the list         | 25                   | 60                     | 50                |
| Gekki's goods, other links               | 3.2                  | 4.7                    | 4.7               |

On Afallon, cards above or below a link covered the next links of a table, so readers had to move away before each one. That is why the card of a row begins where the name ends, so that the names above and below stay free.

**Time.** A mouse that crossed twelve links of the walkthrough at 900, 500, 250 and 120 px per second opened no card at 1280 and at 768 px, because each move starts the 150 ms anew.

## How it is built

**Data.** `/tips/<page>.json` holds the cards of one page by the part of the address: `""` for the page itself, `supreme` for a version, `overburdened` for an effect. The address of a link therefore names its card, and no link needs an attribute. A card holds raw values where the character matters and words otherwise.

One file for each page was chosen over one for everything. The first hover then loads about a kilobyte instead of all cards, also in the full game with its many more items, and the file of a page can't grow with the game. Loading starts when the mouse arrives, so it takes part of the 150 ms. A browser keeps a file for ten minutes and a page keeps what it has loaded. Cards inside the pages would repeat the same item on hundreds of them.

**One source.** `tips.server.ts` makes the cards and calculates nothing itself:

| Part                                                 | Function                                                        | Also used by                    |
| ---------------------------------------------------- | --------------------------------------------------------------- | ------------------------------- |
| Picture                                              | `lookOf`, `photosOf`, `questLook`                               | Lists, search, link pictures    |
| What an item does, its numbers and versions          | `aboutOf`                                                       | The page of the item            |
| Type and slot, what a key opens, what a recipe makes | The plans in `lists.server.ts`                                  | The lists of items              |
| A spell                                              | `spellTipOf` in `spells.server.ts`, `sentenceFor`, `strengthOf` | The page and the list of spells |
| A creature                                           | `glanceOf`                                                      | Its page                        |
| A person                                             | `personAt`                                                      | Their page                      |
| A place                                              | `creatureFacts`, its document                                   | Its page                        |
| Effects, rules, attributes, achievements             | `shownEffects`, `mechanics`, `statViewOf`, `achievements`       | Their pages                     |

**Script.** `Tips.svelte` in the shell of the site listens once for the whole page and holds only the timing. The component of the card, the rules for numbers and the data load at the first hover, so a visit on a phone pays for the listener alone.

**Browser features.** The card is a `popover="manual"`, which stands above the header and no part of the page can cut off. Its place is calculated by a small function with tests. The newer features fail in browsers that players use:

| Feature                                     | Chromium | Firefox | Safari | Steam's overlay (126) |
| ------------------------------------------- | -------- | ------- | ------ | --------------------- |
| `popover="manual"`                          | 114      | 125     | 17     | Yes                   |
| `popover="hint"`                            | 151      | 153     | 27.3   | No                    |
| CSS anchor positioning with `position-area` | 129      | 147     | 26     | No                    |
| `interestfor`                               | 149      | No      | No     | No                    |

`interestfor` would replace most of the listener once Firefox and Safari have it.

**Look.** The dark ground and thin line that the labels of the maps have, 20 rem wide, with the text sizes of a row. It fades in within 0.16 s and doesn't move. No header bar, no coloured frame and no second panel inside.

## What was tried elsewhere

- **Afallon:** cards above and below the link blocked the way through a list, cards stayed open after a click, an open card inside a sentence moved the text in Firefox, and a hover area wider than the text opened cards beside nothing. Cards for guides were empty, because a kind had been forgotten. The build check, the place at the end of the page and the anchor on the text itself answer these.
- **The Bloodline:** loading after the delay instead of during it made cards feel slow. Drops in the card of a creature were removed, because they don't say what it is. Pictures of places were asked for.
- **Erenshor's wiki:** showing all qualities of an item at once was wrong, so a link shows its own version. A card that opened over its link made the link useless.
- **Ancient Kingdoms:** the lists loaded a whole database for their cards. Phones show no cards there, and their pages name everything instead.

## Sources

- [WCAG 2.2, 1.4.13 Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)
- [ARIA Authoring Practices, Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/)
- [Nielsen Norman Group, Timing Guidelines for Exposing Hidden Content](https://www.nngroup.com/articles/timing-exposing-content/)
- Wikipedia: [why it waits](https://wikimediafoundation.org/news/2018/04/18/how-we-designed-page-previews-for-wikipedia/) and [what the tests showed](https://www.mediawiki.org/wiki/Page_Previews/2017-18_A/B_Tests). Readers with previews looked at 20 to 22% more pages, opened 3 to 5% fewer, and switched previews off in about 0.01% of sessions
- Browser versions: [web-features](https://github.com/web-platform-dx/web-features), read on 28 December 2026
- Players on cards that get in the way: [sticky cards in Path of Exile](https://www.reddit.com/r/pathofexile/comments/1ygnwkg/can_we_have_an_option_to_disable_sticky_tooltips/), [cards that don't close on a phone](https://www.icy-veins.com/forums/topic/23387-mobile-tooltips/)

## Risks

- Hoverable cards can cover what the reader wants to point at next. The place beside the link, the short time and Escape limit that.
- The build makes one more file for each page. Cloudflare limits the number of files of a site, so the full game has to be counted.
- A card repeats what a page says, so a change of a page can leave the card behind. Shared functions prevent that for numbers, and a test compares the two.

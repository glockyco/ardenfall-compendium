---
name: site-design
description: Build or change what the Ardenfall website looks like, such as a page, a list, a card, a picture, a map, an icon or an animation. Use before editing its components or styles.
---

# Design of the website

Build pages from the shared parts in [`src/lib/full`](../../../site/src/lib/full). A page has no columns, widths, links, cards, rows or headings of its own. Look at the result at phone and desktop width, beside its siblings.

## Choose the part

| For                                                    | Use                                                      |
| ------------------------------------------------------ | -------------------------------------------------------- |
| Columns and the place of the map                       | `Page`, with `isMapMain` where readers come for the map  |
| The top of an item, person or spell                    | `Banner`                                                 |
| The top of a creature                                  | `CreatureHero`                                           |
| The top of a place, faction or quest                   | `Scene`                                                  |
| A heading with its part                                | `Part`                                                   |
| Things that have a page and a picture                  | `Cards`, with `isLarge` for fewer than four              |
| Any other list                                         | `RowList` with `ListRow`                                 |
| Quests to choose from                                  | `QuestRow`, with `Tick` for what the reader has done     |
| Achievements with what they ask for                    | `AwardRow`                                               |
| Things that differ in numbers                          | `Table`, with what they share once above it              |
| A long list of things with numbers                     | `Table` with `lead`, the one number that a phone shows   |
| Versions of an item or spell with the ways to get them | `Ways`                                                   |
| The rest of a long list                                | `More` with its `count`, which leaves a few rows open    |
| Links to the parts of a page with six or more          | `parts` of `Page`, which draws them with `Jumps`         |
| Long lists one below the other                         | `parts` and `isHeld` of `Page`, with a `Part` for each   |
| A region above what a list holds from it               | `Part` with its `picture`                                |
| A crime or another word that sets a row apart          | `Tag`                                                    |
| A row's place on the map                               | `tieMap` in the page, which gives every row its button   |
| The way back to something far above on a phone         | `AwayLine`                                               |
| The one thing that a page is for a reader to do now    | `MainButton`, once in view and nowhere for a mere choice |

## Arrange a page

- Answer first what a reader comes for: the goods of a merchant, how to fight a creature, where to get an item. What the map doesn't help with follows across the page.
- A card holds the name and one line that the name and picture don't say. Prices, times and conditions stand on the page behind it.
- `Cards` makes photos equally wide, three or four to a line. Only for a number that leaves a place in the last line empty, such as five or seven, the first one or two are wider, and settlements come first for that.
- A place whose name another one shares is shown by `placeTitle`, and compared by its address.
- A row has its value at the right edge, without dots leading there. The number beside a chest is the chance of that one chest.
- An item shows its picture, or else a recipe what it makes, a quest item the sign of a quest and anything else the symbol of the game, as `lookOf` decides. A quest shows who starts it, as `questLook` decides. Figures stand free before their sun, without a box.
- A page with a map calls [`tieMap`](../../../site/src/lib/full/maptie.svelte.ts) with all of its rows. `ListRow`, `QuestRow`, `Cards` and the steps of a walkthrough then light their marks, get lit by them and show the button "Map" by themselves, which a card with a mouse shows only while the reader is at it. Another kind of row takes `on`, `isPointed` and `Show`, and never a state of its own.
- One part has one design on every page of a kind, however much it holds. People, creatures and places to recognize are `Cards`, also beside a map with `isBeside`. Only the list of all people has rows, with faces of 68 px by `isFace`, because a reader goes through 129 people by what they do. Quests, goods and ways to get something are rows. `mixedDesigns` in the comparison of a finished site finds a part that breaks this.
- While a reader is in a part of a long page, its heading stays below the header and opens the list of all parts. Give a heading that a page draws itself no `position: sticky`, because two held lines would lie on each other.
- Only `ListRow` and `Cards` put a mark on a picture. Marks covered texts wherever a page did it itself.
- Every link to a thing shows a card on hover, made by [`tips.server.ts`](../../../site/src/lib/full/tips.server.ts). A card answers what the thing is and whether it matters now, with the values of its page. It names all of something, says that there is more or leaves it out, because a reader takes a card for the whole answer. The name of a row in a long list, the photo of a place and whatever else already says the same stand in `data-no-card`, or the card covers what the reader compares.
- A page of a quest starts without its outcomes. Mark whatever tells how it can end as `secret`, so that it waits for the button. A step opens its own choices, which are named after what a player does, and closes them again. Every other page keeps the same to itself with `behind` from [`links.ts`](../../../site/src/lib/full/links.ts), which puts it behind a press within the sentence. A tick at "Done" opens nothing.
- Keep the strong part of a picture free, such as the village and the lighthouse on home. Text and fades go over its empty part, such as water or sky, or below the picture. Check it in a wide, a short and a narrow window.
- Home shows first what most players look for: search, quests, the map and the kinds of items. Below them stand the groups of the menu with the same names and pictures. Give every page there the same kind of tile, with one picture from the game, because a treatment of its own for each subject made drafts of home look thrown together. Nothing on home is a random example.
- Home and the menu name pages without saying what they contain. A page that few visitors look for belongs in the menu only.

## Style

- Take colours, spaces and times from the custom properties in [`app.css`](../../../site/src/app.css), and the look of a text from its nine roles, as the next part explains. The lint rules `site/roles` and `site/spaces` refuse anything else, and [`look.e2e.ts`](../../../site/tests/look.e2e.ts) measures the finished pages.
- Give each colour one meaning. `--beam` says where a reader is or what they chose, and shows focus and the word under the pointer. `--link` is what one can click, `--ink` what one reads, `--ink-soft` a small text, and `--accent` what a character lacks or a quest decides. Bold numbers and the coloured words of a language stay as accents.
- Choose a space by what it separates: `--space-0` between a sign and its word, `--space-1` between the facts of a row, `--space-2` between two sentences or a picture and its text, `--space-3` below every heading, `--space-5` above a group in a part, and `--space-part` between the parts of a page. `Part`, `More` and `Rows` set these for what stands in them, so a sentence or list there needs no margin. Anything else that holds sentences and lists takes the class `flow`.
- Cut the corners of a box or picture with `--chipped`. Fields, the map with its tabs and the windows over a page keep straight ones. `app.css` gives every field its frame, so a component sets only the width.
- Put a sentence into a `p`, also within a list. `app.css` ends every `p` at the reading width, so a component sets none. One in the letters of the lead sets `--reading: var(--reading-lead)`, and one that is centred over a wide area `max-width: none`.
- Leave the look of links to `app.css`. The header keeps its size and position on every page.
- Meet WCAG 2.2 AA from 320 to 1920 px, also for text over a picture.
- Icons that stand together share one style. Compare a new one with its neighbours enlarged.
- The fonts hold Basic Latin and a few signs, so a name with another letter needs a new subset.
- Use the site's own name and mark, never the logo of the game or studio or key art that contains it. The footer credits the studio for its pictures.
- [`brush.ts`](../../../site/scripts/brush.ts) and [`pictures.ts`](../../../site/scripts/pictures.ts) draw the assets. Change the script instead of its output. Home opens on a phone with less than 600 KB.

## Choose the role of a text

| Text                                                                  | Role           |
| --------------------------------------------------------------------- | -------------- |
| The title of the page                                                 | `--font-title` |
| The heading of a part                                                 | `--font-part`  |
| A heading in a part, a step, a quest in the list, the name on a photo | `--font-group` |
| The name below a figure, the menus                                    | `--font-tile`  |
| What a reader comes for, below the title, and words of the game       | `--font-lead`  |
| A sentence about a whole part, a letter, a book                       | `--font-text`  |
| The name of a row, its value, a fold, a button                        | `--font-name`  |
| A small heading over a few rows or answers, with the class `minor`    | `--font-name`  |
| A sentence about one row, a label, a unit, a caption, a count         | `--font-small` |
| A tag, the chosen one of several small tabs                           | `--font-label` |
| When or for whom the text below holds, with the class `when`          | `--font-label` |

- A page to read, such as a book or a chapter of lore, uses the same roles: the lead for its first sentences, text for the rest, and `Quote` for words of the game. A caption, a credit and a date are small. A page to look at, such as a gallery, needs only the title, the parts and small captions.
- Decide by what the text is about. A condition of one service stands in the row of that service and is small. One that holds for all of them stands below the heading as text.
- Write `font: var(--font-…)`, and `color: var(--ink-soft)` only with the small one. Headings, buttons and body text have their role from `app.css`, so most components set none.
- When no role fits, change the text or its place. A tenth role would look like a mistake beside the others. Letters that belong to a drawing, such as a pin or the title of home, have names of their own at the end of the list in `app.css`.

## Show a state

- Under the pointer, a word turns green and a row, card or step lies on `--panel`, with a dark ground behind its sign "Map" and an outline around its number. A sign that is filled already gets nothing more.
- What the map shows lies on `--lit`, and its sign, number and mark are filled with `--beam`. That stays when the pointer leaves. [`Show`](../../../site/src/lib/full/Show.svelte) and the parts that use it do this.
- Whatever opens in its place has the class `opens`, which draws the arrow.
- A ring of focus lies outside the control, or inside where something would cut it off.

## Motion

- Animate `transform`, `rotate`, `scale` and `opacity`. Only a fold animates its height.
- Put movement behind `prefers-reduced-motion: no-preference`, and keep short fades without it. Look at both modes.
- A map stands still until the reader moves it or asks for something out of sight. Nothing on it fades with time.

## Maps

- [`stage.ts`](../../../site/src/lib/map/stage.ts) carries every map. Give a new one a file beside [`spots.ts`](../../../site/src/lib/map/spots.ts). Draw ground, lines and marks as layers, and only links, buttons and names as HTML.
- Position everything in game units. Never paint over or invent terrain.
- Names, marks and lines never cover each other, and the edge of a map cuts no name. A name at a mark takes its place from `placeAbove`, and one under the mouse from `MapTip`. At rest a map names only the settlements, and on the page of a quest also the places that its steps name.
- On a page with text, one finger or a plain wheel over the map scrolls the page. [`gestures.ts`](../../../site/src/lib/map/gestures.ts) does that, so deck.gl's own controller stays off.
- Keep deck.gl on 9.3. Version 9.4 crashed the graphics process of Steam's overlay browser on Windows, where players read this site. Try a newer one there first.
- A legend says only what the marks and lines mean.

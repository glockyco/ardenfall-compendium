# Show the whole playable game, and only that

## Why

A player wants to look up any item, person, spell, place or quest and see it on a map. A player also has to be able to trust that what a page names can be had. The game's files hold more than the game lets anyone reach: land behind invisible walls, land past the point where the game ends, parts of dungeons that nothing switches on, quests that are never created and, before each update, pieces of what comes next. The Demo shows how much this matters. It ships a map of the whole island, but walls and the end screen at Akaga leave only a small part of the coast to play in. Our old Demo compendium listed things from outside it.

`pipeline/src/publish` already asks whether something can be reached, but its answer isn't good enough. It counts every outdoor cell that ships as reachable. That is wrong, and the pages built so far inherit the mistake.

This change decides what may be shown, how we know it, how the map is drawn and which part can be public before the release. It builds on [the roadmap](../../../ROADMAP.md) and on [items, places and the map](../items-places-map/proposal.md). It takes over that plan's open tasks for the map and the place pages.

## 1. What a player can reach

### Three classes

Every item, person, creature, spell, recipe, place, quest, shop and piece of ground gets one class and the reason for it.

| Class       | Meaning                                                                                                                                                         | Shown                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Reachable   | A chain of facts from the game leads to it from a new character                                                                                                 | Yes                                     |
| Unavailable | It is in the files, but every way to it is cut, such as by a wall, an area that ends the game, a switch that nothing turns on or a quest the game never creates | No                                      |
| Unconfirmed | We found no complete way to it, and nothing that rules one out                                                                                                  | Only on the protected site, with a mark |

The class belongs to the single row, not to the feature it is part of. A sword of an unfinished faction that a chest in the open world holds is reachable.

Unavailable always needs a named cut. An item without a known source is unconfirmed, because the gap may be ours. When Bloodline looked again at the items for which it knew no source, more than a quarter had one.

### Evidence

1. The ground. The game ships the navigation mesh that its people walk on, and it is baked with the invisible walls in place. The mesh doesn't know the areas that act on a player who enters them. In the Demo, entering the area around Akaga opens the end screen, and "Continue" puts the player back, while the walkable ground goes on behind it. So every area that ends the game or sends the player back is cut out first, together with the ground that only leads on from it. Whether such an area acts is read for each build, because its trigger can ask which build is running. A spot is reachable when it stands on ground that still hangs together with the start.

   The mesh proves that a place can be reached, but not that it can't, because swimming, jumping, climbing and lifts aren't in it. Such spots are unconfirmed until something else settles them. A spot inside an area that ends the game is unavailable.

2. The presence. The thing is there from the start, or a named quest, event or condition brings it. Something that is switched off without a known cause is unconfirmed, and no longer "appears later".
3. The chain. One calculation starts with a new character and adds whatever follows: doors and keys, shops, loot, conversations, quest steps, rewards and recipes. It runs until nothing new appears, so a circle that only feeds itself never starts. It runs twice, once with every check we can't read counted as passed and once as failed. What it reaches both times is reachable. What it reaches only when unread checks pass is unconfirmed.
4. The play. For the rest, a scripted character tries it in the running game, or a person does. The record holds what was done, the build, and a fingerprint of the row's place, cell and conditions. When an update changes one of those, the record no longer counts and the row is unconfirmed again.

A spell has the class of the item that casts it. A quest is reachable when it can start and end. A person or creature is reachable when a player can stand in front of it.

### What stops a mistake

- The gate sits before the site. The publication step writes documents only for what may be shown, from a fixed list of fields. The site never receives the rest, so it can't leak through a list, the search or an address.
- Every link names its direction. "Gives", "needs" and "mentions" are different, and an unknown kind of link stops the build. Ancient Kingdoms published a hidden armor set because a link was read the wrong way round.
- The finished site is compared with an allowed list. Every address, name, number, picture and coordinate in the pages, lists, search, map data, tiles, sitemap and preview pictures has to come from a published document. This also catches what nobody thought to look for. A part that wasn't built counts as a failure.
- The check has to prove itself. Each run plants an invented unavailable item and fails when the check doesn't find it.

### After a game update

The same commands run on the new export. The result is compared with the last accepted one, and the release stops for a short list of decisions:

- a new kind of component, check, door or way to travel that the calculation doesn't know
- a new area that ends the game, moves the player or shows a message on entering, or one that changed its shape or condition
- a row that changed its class, in either direction
- ground that wasn't connected before, such as a newly opened region
- a play record that no longer fits

Something added for a future patch has no way to it, so it stays off the public site without anybody naming it. When the patch opens the way, it becomes reachable by itself and appears on the list. No total is typed into a test, because people learn to accept the new number.

## 2. The map

### The picture

- The base is the world map that the game itself draws and ships. Players know it from the game, it covers everything, and it needs neither a save nor a capture.
- It is a few times coarser than our own captures. These take over when a player zooms in, where they exist. The playable part of the Demo has them.
- Each interior has a map of its own and opens from its door.

### The edge

The connected ground without the areas that end the game or send the player back, with a margin and its holes closed, is the playable area. It is computed from the mesh, the walls and these areas for each build, so the Demo and the full game each get their own. A person looks at it once for each build, and a scripted character walks over its edge where a trigger draws it. Tiles, marks, search, counts and links all use this one shape. Beyond it nothing is drawn, and the legend says so in one sentence.

A trial with the Demo's files shows why the areas matter. By the walls alone, 291 of the 476 outdoor items in our old Demo export stand on playable ground. Without the area around Akaga it is 155.

### Use

- It opens with place names, quest starts, shops and travel. Loot, plants and creatures are one tap away. A phone starts with fewer kinds than a desktop.
- Every mark keeps its true position and size. No groups, no shrinking, no spreading. The more important mark lies on top.
- Selecting never moves the map. The panel lies over it and stays low on a phone. If it would cover the mark, an arrow at the edge points to it.
- Searching puts the exact name first and the thing itself before a quest that mentions it. Results are grouped by place. The map dims everything else and draws the hits at full size.
- The map can't be dragged out of sight, and one button shows all of it again.
- Filters, selection and view are in the address. Every page links to its spots, and every mark to its page.
- A list of the marks in view serves keyboards and screen readers. The same places stand as a plain list for a reader without scripts.

The map is drawn with deck.gl, like the maps of the sibling compendiums. Picture, lines and marks share one view and one frame, so they can't drift apart. It replaces Leaflet everywhere, also in the quest guide.

## 3. The pages

The siblings gave ideas, not templates. Many of their pages mirror database rows and bury the answer under everything that is known. Each page here starts with the question it answers.

| Page     | Opens with                                                                 | Then                                                                        | Left out                                     |
| -------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------- |
| Item     | What it does, and the easiest way to get it in one sentence with its place | Versions side by side, all ways, what it is needed for                      | Rows for chances nobody would choose between |
| Person   | Who they are, where they are at which hour                                 | What they sell, teach or ask, and what you lose if they die                 | Internal factions, greetings                 |
| Creature | Picture, level, health                                                     | How it attacks, where it lives, what it drops                               | Rows that say no or unknown                  |
| Spell    | What it does, by strength                                                  | Which scroll, slate or stave casts it, its mana cost and the easiest source | A mana cost without the object that casts it |
| Place    | How to get there and in                                                    | Up to eight things worth the way with the reason, the map, people, quests   | Everything a chest might hold                |
| Quest    | Where it starts and what it needs                                          | Steps, what can end it early, and choices whose outcome opens on demand     | A chart of the whole quest                   |

Lists open with what players compare. Every page names the game version and has a link to report a mistake.

Worth building early, because they cost little: the easiest way in one sentence, links that say why ("sold by", "opens"), filters in the address, and outcomes that open on demand. Comparing two items comes later. Planners, saved progress and reading save files stay out, as decided.

## 4. What is public before the release

Nothing from the closed beta becomes public before Ardenfall is released, planned for 25 January 2027. That hasn't changed, and it rules out taking a beta export and removing what the Demo lacks. The two games share ids, but many names and values differ, so a beta value can hide behind a Demo id.

|                                          | Now, from the released Demo                                         | With the release                  |
| ---------------------------------------- | ------------------------------------------------------------------- | --------------------------------- |
| Guide to the Demo quest                  | Finished                                                            | Checked against the released game |
| Map                                      | The playable part of the Demo, which is a piece of the Suromi Coast | The whole playable world          |
| Items, people, creatures, spells, places | What can be reached in the Demo                                     | Everything reachable              |
| Other quests                             | Only when played in the Demo                                        | As the roadmap orders them        |

How each public fact is proven:

- A public page is built only from an export of a build on the public list. Today that is Demo 0.0.10.91. The released game joins the list on its release day, with an export of its own. The beta never does, and the build refuses it by product, version and assembly.
- The beta version and the public version come from separate folders and are never merged.
- A second check runs only on our own computer and searches the public site for names that only the beta has.

The Demo needs its own small reader, because the exporter for the current game doesn't compile against it. It reads only what these pages need. Its values are checked against the Demo's own tooltips, as in stage 1. The old Demo database can help to find things, but it isn't a source. It held stand-in values.

## Advice that no longer holds

| Advice                                                           | From                                               | What fits now                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------- |
| Every outdoor cell that ships is reachable                       | `world.ts`, 24 December                            | Only ground connected to the start, without the areas that end the game           |
| Capture the world again first, which loads a save                | Task 2.1 of items, places and the map, 24 December | Start with the game's own map. Capture close views later, only where they help    |
| Our own captures are the main map, the game's art a second layer | 11 September                                       | The other way round, because the game's map covers everything and players know it |
| The public site holds a small set of finished Demo pages         | Roadmap, 23 December                               | Everything that can be reached in the Demo, once it is proven                     |
| Leaflet draws the map                                            | Items, places and the map, 24 December             | deck.gl, decided by the owner on 24 December                                      |
| Show disabled content with a mark                                | 15 August                                          | Replaced on 23 December: leave it out until the game enables it                   |
| Publish everything, then take out what is known to be wrong      | All siblings                                       | Publish what is proven. We can ask the running game, which they mostly couldn't   |

## Out of scope

- Planners, saved progress and reading save files.
- Finding a walking route between two spots.
- The deployment of the protected site, which [items, places and the map](../items-places-map/tasks.md) covers.

## Decisions

The owner decided these on 24 December.

- Unconfirmed content appears on the protected site behind a counted link and with a mark, so that it gets checked. The public site leaves it out. This replaces "keep things visible unless we have an explicit reason not to" of 15 August. Each release lists what it left out and why, so that the list shrinks.
- Before the release, the public site gets the quest guide first. The Demo's map with its items, people, creatures, spells and places follows.

## Open questions

1. How much can the running game confirm without a person? A trial with a scripted character on ten unconfirmed spots settles it. It loads a world, so it needs approval first.
2. Are the game's own interior maps good enough? Looking at five of them in the map settles it.

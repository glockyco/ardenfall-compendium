# Tasks

## 1. Know what can be reached

- [ ] 1.1 Export the navigation mesh of each map with its triangles and the links between them, the invisible walls, what switches a scene object on or off, and every area that acts on a player who enters it, with its shape, its condition and what it does. Such an area can be a component in a scene or a step in a quest or dialogue graph. The pipeline works out which ground a position stands on, because cutting an area out can split the ground. The checks of stage 1 pass on the new export
- [x] 1.2 Compute the playable area from the mesh, the walls and the areas that end the game or send the player back in this build. Replace the yes or no in `world.ts` with a class and its reason, starting from the ground of a new character. Tests cover a spot behind a wall, one inside an area that ends the game, one that can only be reached through such an area, the same area in a build where it does nothing, one on separate ground and one that is switched off without a cause
- [x] 1.3 Put doors, loot, shops, conversations, quest steps, rewards and recipes into one calculation with two readings, and give spells, quests, recipes and people their class from it. Tests cover a circle, a key behind its own door, a disabled quest and a check nobody can read
- [x] 1.4 Add play records with their fingerprint. A test shows that a moved row loses its record
- [x] 1.5 Rebuild the item and place documents from the classes and compare them with the last ones. Every page that disappears has a reason

## 2. Keep the rest out

- [x] 2.1 Publish only allowed classes and a fixed list of fields. An undeclared kind of link stops the build
- [ ] 2.2 Compare the finished site with the published documents on every surface, and plant an invented unavailable item that the check has to find
- [x] 2.3 Compare an export with the last accepted one and stop for new kinds, changed classes, newly connected ground and expired records. Rehearse it with two exports of different builds
- [x] 2.4 Refuse a public build from any game build that isn't on the public list

## 3. The map

- [ ] 3.1 Build tiles from the game's own world map, cut to the playable area. A test finds no picture beyond the edge
- [ ] 3.2 Show the owner the map with real marks at phone and desktop width before the rest is built
- [ ] 3.3 Build kinds, selection, search, address, the list of marks in view and the list without scripts. Browser tests pick marks by their state and measure dragging on a slowed-down phone profile
- [ ] 3.4 Link every page to its spots and every mark to its page
- [ ] 3.5 Add interiors with a map of their own, after looking at five of them

## 4. The Demo in public

- [ ] 4.1 Write the small reader for the Demo and check its values against the Demo's own tooltips. Walk a character over the edge of each area that ends the Demo and compare where the end screen opens with the computed edge. Ask before the Demo is started
- [ ] 4.2 Build the Demo's map, lists and pages with the same components
- [ ] 4.3 Check every public fact against the Demo export, and search the site privately for names that only the beta has
- [ ] 4.4 Show the owner the result and ask before publishing

## 5. The pages

- [ ] 5.1 Rework the item page so that it opens with the easiest way, and show it with a place page before the others
- [ ] 5.2 Export daily routines, then build people and creatures
- [ ] 5.3 Build spells from the items that cast them
- [x] 5.4 Build quests with choices whose outcomes open on demand, as the roadmap orders them
- [ ] 5.5 Render items, creatures and people from their models, and show them on their pages and in the lists
- [ ] 5.6 Take a screenshot for each place, person and creature with a page, from positions and hours in the export, and look at every one before it is used
- [ ] 5.7 Compare the pages with what players ask and say in the Steam forum, on Discord and elsewhere, and answer the most frequent questions where players look for them

## 6. Finish

- [ ] 6.1 Remove the old reachability code, the tasks this change took over from items, places and the map, and every guide sentence that no longer holds
- [ ] 6.2 Describe the classes, the evidence and the update in the pipeline guide

# What exists for the Demo alone

The site of the full game builds from its own documents and shows the map, places, people, creatures, items, quests, spells, factions and the character. This list says what the Demo's site has beyond that, and what happens to each part.

| Part of `site/src`                                                                 | What it holds                                                   | What happens                                                                                             |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `lib/guide/mechanics.ts`, `effects.ts`, `weapons.ts`, `replies.ts`                 | Game Mechanics: rules, status effects, weapon kinds, controls   | The page stays. Each rule is checked in the full game and written again                                  |
| `lib/guide/places.ts`, `days.ts`, `items.ts`, `bonuses.ts`                         | Knowledge about single places, days of people and uses of items | Goes. The full game gets such a text only where a page misleads without it                               |
| `lib/guide/demo.ts`, `routes/(public)/demo-guide`                                  | The way through the Demo                                        | Goes. A page for the first hour of the full game takes its place                                         |
| `lib/guide/content.ts`, `islands.ts`                                               | The endings on home and the floating islands                    | The endings come from the documents of the quest. The islands go when the full game shows them as places |
| `lib/full/achievements.server.ts`, `routes/(full)/achievements`                    | The achievements with their guides                              | The page stays. It needs the list of the full game's achievements and their guides                       |
| `lib/full/searchlists.ts`                                                          | Search words for the sections above                             | Follows the pages                                                                                        |
| `isDemo`, `demoPath`, `rulesPath`, `demoPages` in `lib/build.ts` and `lib/site.ts` | The question which game a page describes                        | Goes last, when no page asks any more                                                                    |
| `site/scripts/things.ts`                                                           | Decisions about things that no page tells of                    | Written again with the next export, as `track-interactables` plans                                       |

The build of the full site also reports sentences that repeat on every row of an item page, about plants that grow back and about the chance of a set of armor. They are repaired in the pipeline's wording.

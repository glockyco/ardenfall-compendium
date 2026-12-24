# Sources of the guide

Facts in [content.ts](content.ts) and where they come from. "Played" means that a scripted character did it in the running Demo 0.0.10.91, and "read" that a probe asked the running game for a value. The outputs are quoted in `spikes/demo-scout/evidence.md`, which Git ignores. The character couldn't die, so nothing here says how quickly a monster kills. Coordinates are x, height and z.

The database is `data.sqlite` of the last Demo release, `pipeline/artifacts/releases/0.0.10.91-20260911-1742153217290`. Git ignores it. The Steam topics are under `https://steamcommunity.com/app/1154960/discussions/0/`.

The quest is `named;quest;quest_bisawa_clear-ogobi`. `objective:P:N`, `phase:N`, `journal:N` and `reward:N` are its rows in `quest_objectives`, `quest_phases`, `quest_journal_entries` and `quest_rewards`. `iago`, `yogek`, `mirk`, `chasa`, `creature` and `beam` are the conversations `quest_bisawa_clear-ogobi/questdialog_` plus `makeshift-elder`, `hermit-alchemist`, `mirk`, `widow`, `the-creature` and `support-beam`, with the `node_id` after the name.

"Matched" means that the database doesn't link the two rows, and that their names or texts join them.

## Steps

| Fact                                           | Source                                                                                                         |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Name of the quest                              | `quests.name`                                                                                                  |
| The creature is stuck between Bisawa and Akaga | `iago:55`, `iago:59`                                                                                           |
| Iago starts the quest and names Yogek          | Effects `iago:46`, `iago:101`. The talk ends at `iago:39`, `44`, `49`, `53` or `60`, and each names him        |
| Yogek gives the mixture for free               | `yogek:5`, `yogek:24` and effect `yogek:6`                                                                     |
| He has no time before the quest starts         | `yogek:48`, `yogek:50`                                                                                         |
| Each ending finishes the quest                 | Five endings in `quest_logic_nodes` set the quest to succeeded. Matched                                        |
| Hours of Iago                                  | Played                                                                                                         |
| Way to Yogek, 25 seconds, monsters on the way  | Played, 26 seconds from the northeast corner. Red Ogobi at (-186, 38, -1029), Hollow Horn at (-215, 40, -1001) |
| Yogek won't talk near an enemy, can be hurt    | Played. The Red Ogobi followed into his camp                                                                   |
| Walking on toward Akaga ends the Demo          | Played. "Keep playing" returns to (-103, 43, -1077)                                                            |

## Places

| Fact                             | Source                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Yogek, the creature              | `npc_presentation_rows`                                                                                    |
| Iago in front of his house       | Played, 6:00 to 12:00                                                                                      |
| Blossom of Serenity              | Played, (-167.9, 112.5, -1071.8). The row in `placed_plant_presentation_rows` is its parent, 20 units away |
| Mysterious Flower, Vine of Chaos | Played, and `placed_plant_presentation_rows`                                                               |
| The trapdoor                     | Played, and `portals`, "Underground Preservium"                                                            |
| Colours of the plants            | `yogek:7`                                                                                                  |
| Line to the island               | Vent, landing at (-156, 107, -1052), the Coratiba and the blossom                                          |
| Line to the flower               | From the shore at (-203, -994) to the flower                                                               |
| Line to the vine                 | The points that the scripted character ran through from (-198, 40.8, -976.7)                               |

## Ways

All of them were played unless the last column says otherwise.

| Fact                        | Value                                                                                                                             | Not tried                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Vent                        | (-157.7, 34.6, -1049.4). Strength 4 failed, 5 passed. Intelligence 5 is read                                                      | Potion of Poison, read from the dialogue |
| Bubble                      | Read: every 8 seconds, forms in 2, rises 73 units in 7, waits 2                                                                   |                                          |
| Potions that add 1 point    | For 60 seconds. The stock function gives each to Yogek and Hiamo on about 1 day in 3, and neither Supreme Speed                   | Buying one                               |
| Coratiba on the island      | Level 3, 308 health                                                                                                               | What a hit costs                         |
| Way down                    | In steps about 90 of 150 health                                                                                                   | The straight fall, 133, is calculated    |
| Flower                      | 25 units through the cave, 10 of 65 seconds of breath                                                                             |                                          |
| Vine                        | 22 seconds from the east bank. Kimashi of level 4, 1040 health                                                                    | Potion of Supreme Speed, from Steam      |
| Chances for the two locks   | Read from the game's chance function. Trapdoor Very Easy, front door Easy                                                         | Picking either lock                      |
| Crimes                      | The key in the trapdoor isn't one, played, and neither is picking it, read. Taking the Food Store Key and opening Iago's door are |                                          |
| Food Store Key              | (-224.1, 37.3, -1085.2), left stove. Opens the trapdoor. Taking it triggered Thief                                                |                                          |
| Iago's Key                  | Pickpocketed. The game showed 92% at Thievery 5 and Agility 4                                                                     |                                          |
| Rule Breaker, Island Hopper | Steam's descriptions of the achievements                                                                                          | A way to Akaga around the creature       |

## Endings

All five were played, with the achievement that each one triggers. The pictures of the outcomes show them.

| Ending           | What to do                               | What people say                       | Iago's opinion |
| ---------------- | ---------------------------------------- | ------------------------------------- | -------------- |
| A Serene End     | `creature:4`, `5`, `6`                   | `iago:6`                              | +85            |
| A Mysterious End | `creature:32`, `33`, `34`                | `iago:15`, `chasa:7`, `chasa:8`       | +35            |
| A Chaotic End    | `creature:18`, `19`, `20`                | `iago:3`                              | -65            |
| A Crushing End   | `beam:3`, `beam:6`. No reply has a check | `iago:12`, `mirk:9`, effect `mirk:10` | -95            |
| A Violent End    | Fourth hit. `quest_logic_nodes` node 26  | `yogek:56`, `yogek:57`                |                |

- The reactions are matched by their text.
- The achievements and their icons are in Steam's details of the Demo, app 1837770. Topic 567053482373153582 settles A Violent End and A Chaotic End: the player had killed the creature and still lacked the Chaotic, Serene and Mysterious endings.

## Pictures

The guide's pictures are our own captures of the running Demo. `spikes/demo-scout/pictures/pictures.md` lists the place, hour and content of each, and `spikes/demo-scout/map/mapping.md` the formulas of the maps. [`pictures.ts`](../../../scripts/pictures.ts) names the capture behind each asset.

- The maps hide arches, coral trees, large rocks, treetops and the rock roof over the creature. The floating islands are left out except for the one with the blossom, which `pictures.ts` cuts from `map-cut.png`.
- North of z -900 the Demo has only coarse terrain, so the map fades out there.
- The captures of the store and the flower have a raised exposure, and Yogek was turned toward the camera.
- The dark wooden figure is the Kimashi, as in the studio's [devlog 12](https://ardenfall.com/blog/monsters-and-models-devlog-12). The purple creature shaped like a star is the Coratiba.
- The lighthouse, the slats and the party are from the studio's press kit and Steam page.

## Gold and the dead hermit

| Fact                                                                                  | Source                                                                 |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Speech 5, and what a failure costs                                                    | Played: 4 failed, 5 passed. 25 reputation and the reply                |
| Capitalist, then Aristocrat, Brute or no trait                                        | Played, `iago:97`, `95`, `94`                                          |
| 200 gold, once, for every reply that works                                            | Played. The 250 and 100 in `quest_rewards` are never paid              |
| Gold after A Crushing End, offered after A Serene End, none after Chaotic and Violent | Played                                                                 |
| He may only react in the first talk                                                   | Played after A Crushing End. After A Chaotic End every talk ends there |
| Gold after A Mysterious End                                                           | Read from the dialogue, not tried                                      |
| You don't have to start over, load a save for the plants, monsters can kill him       | The developer in topic 695375393909353778                              |

## Home

The length and content of the Demo, the numbers about the full game and the release date are from the studio's press kit and Steam page.

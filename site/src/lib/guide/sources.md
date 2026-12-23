# Sources of the guide

Facts in [content.ts](content.ts) and where they come from. The database is `data.sqlite` of the last Demo release, `pipeline/artifacts/releases/0.0.10.91-20260911-1742153217290`. Git ignores it. The Steam topics are under `https://steamcommunity.com/app/1154960/discussions/0/`.

The quest is `named;quest;quest_bisawa_clear-ogobi`. `objective:P:N`, `phase:N`, `journal:N` and `reward:N` are its rows in `quest_objectives`, `quest_phases`, `quest_journal_entries` and `quest_rewards`. `iago`, `yogek`, `mirk`, `chasa`, `creature` and `beam` are the conversations `quest_bisawa_clear-ogobi/questdialog_` plus `makeshift-elder`, `hermit-alchemist`, `mirk`, `widow`, `the-creature` and `support-beam`, with the `node_id` after the name.

"Matched" means that the database doesn't link the two rows, and that their names or texts join them.

## Steps

| Fact                                           | Source                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Name of the quest                              | `quests.name`                                                                                           |
| The creature is stuck between Bisawa and Akaga | `iago:55`, `iago:59`                                                                                    |
| Iago starts the quest and names Yogek          | Effects `iago:46`, `iago:101`. The talk ends at `iago:39`, `44`, `49`, `53` or `60`, and each names him |
| Yogek gives the mixture for free               | `yogek:5`, `yogek:24` and effect `yogek:6`                                                              |
| He has no time before the quest starts         | `yogek:48`, `yogek:50`                                                                                  |
| Objectives                                     | `objective:0:0`, `objective:1:0`, `objective:2:3`                                                       |
| Journal after Iago                             | `phase:0`, `journal:10`. Matched                                                                        |
| Journal after Yogek and after a plant          | `phase:2`, `journal:7`. Matched                                                                         |
| Each ending finishes the quest                 | Five endings in `quest_logic_nodes` set the quest to succeeded. Matched                                 |
| Last journal line                              | `quests.journal_on_succeed`                                                                             |

## Places

| Pin                          | Source                                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Iago, Yogek, the creature    | `npc_presentation_rows`                                                                                    |
| The three plants             | `placed_plant_presentation_rows`, one row each                                                             |
| The trapdoor                 | `portals`, "Underground Preservium", which leads to "Food Preserve". Matched with topic 758430465206197747 |
| Blossom on a floating island | `location_volumes` "Bisawa Island 1", heights 91 to 121. `yogek:17`                                        |
| Flower under water           | `phase:2`, `location_volumes` "Sinang Hollow"                                                              |
| Vine in red grass, a Kimashi | `journal:3`. `world_spawn_presentation_rows` has one 8 units away                                          |
| Colours of the plants        | `yogek:7`                                                                                                  |
| Food Store Key and its owner | `placed_items` row `2da5e589...` at -224.05, -1085.23                                                      |

## Endings

| Ending           | What to do                                          | Outcome      | What people say                       |
| ---------------- | --------------------------------------------------- | ------------ | ------------------------------------- |
| A Serene End     | `creature:4`, `5`, `6`                              | `journal:8`  | `iago:6`                              |
| A Mysterious End | `creature:32`, `33`, `34`                           | `journal:12` | `iago:15`, `chasa:7`, `chasa:8`       |
| A Chaotic End    | `creature:18`, `19`, `20`                           | `journal:13` | `iago:3`                              |
| A Crushing End   | `beam:3`, `beam:6`. No reply has a check            | `journal:6`  | `iago:12`, `mirk:9`, effect `mirk:10` |
| A Violent End    | `quest_logic_nodes` node 26, damage to the creature | `journal:9`  | `yogek:56`, `yogek:57`                |

- The journal lines are matched by `object_name`, such as "Ending FlyAway", and the reactions by their text.
- The achievements and their icons are in Steam's details of the Demo, app 1837770. Topic 567053482373153582 settles A Violent End and A Chaotic End: the player had killed the creature and still lacked the Chaotic, Serene and Mysterious endings.
- Topic 758430465206197747 has the player who picked the lock.

## Gold and the dead hermit

| Fact                                                                            | Source                                                                   |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 200 with enough Speech, otherwise he refuses                                    | `iago:96` to `91` and `93`, or to `78`. `reward:0`, matched by name      |
| 250 for two of the replies, each with a trait                                   | `iago:97`, `95`, `94` options 0 and 1, `86`. `reward:1`, matched by name |
| 100 for the third reply, without a check                                        | `iago:94` option 3, `81`. `reward:2`, matched by name                    |
| You don't have to start over, load a save for the plants, monsters can kill him | The developer in topic 695375393909353778                                |
| New objective                                                                   | `objective:3:0`, after `quest_logic_nodes` node 12. Matched              |

## Open

The guide says that these are unknown: the way up to the floating island, the traits and the Speech that Iago's replies need, whether the key opens the trapdoor, and whether Iago survives A Violent End.

# Sources of the guide

Facts in [content.ts](content.ts), [mechanics.ts](mechanics.ts) and [the text about the quest](../../../../pipeline/guides/between-a-rock-and-a-hard-place.md), and where they come from. "Played" means that a scripted character did it in the running Demo 0.0.10.91, and "read" that a probe asked the running game for a value. The outputs are quoted in `spikes/demo-scout/evidence.md`, which Git ignores. For the fights and falls it was level 1 with 150 health and could die. Coordinates are x, height and z.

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
| Each ending completes the quest                | Five endings in `quest_logic_nodes` set the quest to succeeded. Matched                                        |
| Hours of Iago                                  | Played                                                                                                         |
| Way to Yogek, 25 seconds, monsters on the way  | Played, 26 seconds from the northeast corner. Red Ogobi at (-186, 38, -1029), Hollow Horn at (-215, 40, -1001) |
| Yogek won't talk near an enemy, can be hurt    | Played. The Red Ogobi followed into his camp                                                                   |
| Walking on toward Akaga ends the Demo          | Played. "Keep playing" returns to (-103, 43, -1077). Swimming there ends it too                                |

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

| Fact                      | Value                                                                                                                             | Not tried  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Vent                      | (-157.7, 34.6, -1049.4). Strength and Intelligence 4 failed, 5 passed. A Throwing Potion of Poison opened it and was used up      |            |
| Bubble                    | Read: every 8 seconds, forms in 2, rises 73 units in 7, waits 2                                                                   |            |
| Potions that add 1 point  | For 60 seconds. The stock function gives each to Yogek and Hiamo on about 1 day in 3, and neither Supreme Speed                   | Buying one |
| Coratiba on the island    | Level 3, 308 health, about 51 per hit. Taking the blossom and jumping off worked twice                                            |            |
| Way down                  | In steps about 90 of 150 health. Straight down 127 and 138, nothing with Lesser Slowfall                                          |            |
| Flower                    | 25 units through the cave, 10 of 65 seconds of breath, no enemy inside. The Hollow Horn at the shore hits for up to 44            |            |
| Vine                      | 22 to 25 seconds from the east bank. Kimashi of level 4, 1040 health, 56 or 112 per hit. 3 of 4 sprints without a potion survived |            |
| Chances for the two locks | The game's chance function. Trapdoor Very Easy, front door Easy. Both picked. Below Thievery 10 the front door shows 0%           |            |
| Crimes                    | Neither the key in the trapdoor nor picking it. Taking the Food Store Key and opening Iago's door are. A witness costs 50 bounty  |            |
| Food Store Key            | (-224.1, 37.3, -1085.2), left stove. Opens the trapdoor. Taking it triggered Thief                                                |            |
| Iago's Key                | Pickpocketed. The game showed 92% at Thievery 5 and Agility 4                                                                     |            |
| Rule Breaker              | Swum in 43 seconds along the route described, without a hit. The achievement came on all swims with the creature in the pass      |            |
| Island Hopper             | Steam's description of the achievement                                                                                            |            |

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

## Shops and lockpicks

| Fact                                                                                                                                   | Source                                            |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Gekki sells lockpicks at his camp at (-181, 41, -985), 5 to 10 of them for 6 each. He is there only after a talk on the start beach    | Played, one bought. Number and price: Demo export |
| Yogek and Hiamo sometimes sell the Enhance potions and Throwing Potion of Lesser Poison, and Lesser Slowfall on about half of the days | The same, and seven days of Hiamo's shop, played  |
| Poison I is known from the start                                                                                                       | Demo export                                       |
| Each failed try breaks a lockpick                                                                                                      | Played                                            |

## Tests of 24 December

| Fact                                                                                          | Source                                                                                                                |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| The reply to mix is there after saving and loading, in four cases                             | Played                                                                                                                |
| The vent and the blossom work before Iago and Yogek, and the mixing works afterwards          | Played. For the other two plants the dialogue has the same condition                                                  |
| The Kimashi chases a player and is gone at the east bank of the pond, 70 units from its place | Played, three times                                                                                                   |
| Pickpocketing Iago, then walking away                                                         | Played, in five cases without getting stuck, one of them a failed try. A player got stuck in topic 809096929241861052 |

## Pictures

The guide's pictures are our own captures of the running Demo. `spikes/demo-scout/pictures/pictures.md` lists the place, hour and content of each, and `spikes/demo-scout/map/mapping.md` the formulas of the maps. [`pictures.ts`](../../../scripts/pictures.ts) names the capture behind each asset.

- The maps hide arches, coral trees, large rocks, treetops and the rock roof over the creature. The floating islands are left out except for the one with the blossom, which `pictures.ts` cuts from `map-cut.png`.
- North of z -900 the Demo has only coarse terrain, so the map fades out there.
- The captures of the store and the flower have a raised exposure, and Yogek was turned toward the camera.
- The dark wooden figure is the Kimashi, as in the studio's [devlog 12](https://ardenfall.com/blog/monsters-and-models-devlog-12). The purple creature shaped like a star is the Coratiba.
- The lighthouse in the rain and the fight on "Game Mechanics" are from the studio's press kit.

## Gold and the dead hermit

| Fact                                                                                | Source                                                                 |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Speech 5, and what a failure costs                                                  | Played: 4 failed, 5 passed. 25 reputation and the reply                |
| Capitalist, then Aristocrat, Brute or no trait                                      | Played, `iago:97`, `95`, `94`                                          |
| 200 gold, once, for every reply that works                                          | Played. The 250 and 100 in `quest_rewards` are never paid              |
| Gold after A Crushing End, A Serene End and A Mysterious End, none after the others | Played                                                                 |
| He may only react in the first talk                                                 | Played after A Crushing End. After A Chaotic End every talk ends there |
| You don't have to start over, load a save for the plants, monsters can kill him     | The developer in topic 695375393909353778                              |

## Game Mechanics

[mechanics.ts](mechanics.ts) holds the text, and [effects.ts](effects.ts) that of the status effects. The numbers come from `basics.json`, from the documents of single things and, for the reader's character, from `character.json`, through [mechanics.server.ts](../full/mechanics.server.ts). `basics.json` is written by [basics.ts](../../../../pipeline/src/demo/basics.ts), which names the method of the game behind each formula. "Code" means that a sentence rests on the decompiled Demo and nobody has played it.

| Fact                                                                                  | Source                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 107 health from the potion at Alchemy 3, a slate at half its strength below its skill | Played                                                                                                                                                                                                                                                      |
| Red sparks, about 50 health each time                                                 | Played in two of three places                                                                                                                                                                                                                               |
| A new character starts on the beach by Gekki, not in the first cave                   | `startPosition` in the export                                                                                                                                                                                                                               |
| Zoa and Chasa for free                                                                | Played after "Between a rock and a hard place". After "A Lantern for the Sea" from the conversation                                                                                                                                                         |
| Headshots                                                                             | A shot of a Kimashi did 56 and 112. Bows and throwing weapons: code                                                                                                                                                                                         |
| Creatures that the first cave weakens                                                 | Played on 28 December without armor: Javak 5.78, Dunokuno 11.55 and 23.1, Red Ogobi 17.82 for a strike, 19.8 and 39.6 for its two shots and 79.2 on the head, Treasured Ogobi 15.56, 17.29 and 69.16. The Lyken didn't hit in two tries of about 30 seconds |
| Damage of a Rusted Greataxe and a Rusted Katana for a new character                   | Played on 28 December with Strength and Agility 5 and both skills at 3: 53.7 and 23.1. The game's tooltips say 79 and 35                                                                                                                                    |
| No strengthening attack of the Alpha Lyken in the Bubbledew Cavern                    | Played on 28 December: 22 hits of 28.3 or 28.6 in 30 seconds, and no attack that affects an area                                                                                                                                                            |
| Stunning and bleeding only with heavy attacks                                         | Code, `MeleeItem.DamageCharacter`                                                                                                                                                                                                                           |
| Armor                                                                                 | Played: hits of 10, 30 and 60 against 20                                                                                                                                                                                                                    |
| Bounties for theft, a lock, a hit and a kill                                          | Played                                                                                                                                                                                                                                                      |
| A stolen key, a failed pickpocket, a bounty that ends with its last witness           | Code, `Door.OnKeyUnlock`, `PickpocketController`, `FactionInstance.OnDeathOfCharacter`                                                                                                                                                                      |
| Higher Agility lowers the chance to pickpocket in the Demo                            | Code, `CharacterStatsController.GetPickpocketChance`. The game showed 92% at Thievery 5 and Agility 4                                                                                                                                                       |
| Guards at 500, paying, and the stolen things that are gone                            | Played. Jail: code, `SendToPrisonNode`                                                                                                                                                                                                                      |
| No bounty for Gekki and Hermit Yogek                                                  | Their factions have none, `crimes.ts` in the pipeline                                                                                                                                                                                                       |
| Who buys stolen things, the shares, and a merchant with too little money              | Played                                                                                                                                                                                                                                                      |
| Money after 6 days                                                                    | Code, `MerchantController.TryRefill`                                                                                                                                                                                                                        |
| Skill adds at most 1 damage to a bow                                                  | Code, `StatCalculations.CalculateBowDamage`                                                                                                                                                                                                                 |
| Two potions or two dishes at once                                                     | The kind of stacking in the export                                                                                                                                                                                                                          |
| Things wear out after 1,000 uses, and what is left of them then                       | Export: the durability of the items, and `basics.json`. Nobody in the documents offers repairs                                                                                                                                                              |
| Slates wear with each cast, staves don't                                              | Code, `SlateSpellItem`                                                                                                                                                                                                                                      |
| A blocked hit does half the damage                                                    | Played: a hit of 20 did 10                                                                                                                                                                                                                                  |
| A parry takes all damage and stuns the attacker                                       | Code, `MeleeItem.ModifyDamageIn`, `parryDamageMult` 0. The time is `parryWindowTime` in the four `MeleeHandStateHandler` of the installed Demo, 0.3 seconds for each kind of weapon                                                                         |
| The keys                                                                              | The asset `input-actions` of the installed Demo, with the names that `PlayerCharacterInput` asks for                                                                                                                                                        |
| Saving by itself                                                                      | `AutoSaver` in the installed Demo, 300 seconds, and `LoadscreenAutoSave`. Both follow the option, which is on at first                                                                                                                                      |
| Third person with a weapon                                                            | Code, `PlayerCharacterInput` and the option `enableThirdPersonCombat`, which is off at first                                                                                                                                                                |
| No fast travel                                                                        | Nobody in the documents of the Demo offers a ride                                                                                                                                                                                                           |
| Dodging costs 20 Stamina and makes nobody immune                                      | Code, `DodgeAction` and `staminaDodgeCostBase`                                                                                                                                                                                                              |
| Most shots and charges can't be blocked                                               | The attacks in the documents of the creatures. Played: a shot that needs a perk did its full 20                                                                                                                                                             |
| Weaker melee attacks with little Stamina, below a fifth of it                         | Code, `MeleeItem.CalculateDamage`, `meleeDamageStaminaMinMult` and `meleeDamageStaminaMinStart`                                                                                                                                                             |
| More damage to someone who hasn't noticed you                                         | Code, `NonPlayerCharacter.IsStealthAttack`. The factor is that of the weapon                                                                                                                                                                                |
| Staves, slates and scrolls cost Mana                                                  | Code, `SlateSpellItem.TriggerQuickUse`                                                                                                                                                                                                                      |
| The chance of a lock                                                                  | The game's chance function, which adds 8 points to what the lock shows                                                                                                                                                                                      |
| Only Very Easy and Easy locks                                                         | The conditions of all sources in the documents                                                                                                                                                                                                              |
| Light of a torch, that it burns on, what fits into the other hand, and R as its key   | Played, `TORCH` and `CANCEL` in `spikes/audit/player-answers-1227`                                                                                                                                                                                          |
| Amulet of The Delver: where it is, the dive to it and what it does                    | Played, `ROUTE` and `DARK`                                                                                                                                                                                                                                  |
| The Heavy Board and Strength 5                                                        | Played, `BOARD` and `UNDER`                                                                                                                                                                                                                                 |
| When it is dark, and the slider for the brightness                                    | Played, `HOURS` and `DARK`                                                                                                                                                                                                                                  |
| Resting with T, where it works and what it leaves alone                               | Played, `RESTING`. In the air, while swimming and the 15 m: code                                                                                                                                                                                            |
| What comes back: creatures, containers, plants and goods                              | Played, `BACK` and `SMALL`. The plants that grow back: export                                                                                                                                                                                               |
| R cancels a drawn arrow, which isn't lost                                             | Played, `CANCEL`                                                                                                                                                                                                                                            |
| How far a Hollow Horn hears and sees                                                  | Crouched from behind and from the front: played, `HIDDEN` and `SNEAK`. Upright: code with the values of the running game, `SENSES`                                                                                                                          |
| Hits from hiding                                                                      | Played, `HIDDEN`. Only crouched and unnoticed                                                                                                                                                                                                               |
| Mana comes back by itself, but not while attacking or aiming                          | Code of the Demo, `CharacterStatsController.UpdateManaGrowth`, and several players of the Demo on Steam and Discord                                                                                                                                         |
| Demo saves in Early Access and the reward                                             | The project lead on the Ardenfall Discord, 22 October and 10 December 2026                                                                                                                                                                                  |
| The folder of the saves                                                               | Code, `GlobalSaveManager.GetSavePath`, and the Demo's folder on this computer                                                                                                                                                                               |
| +10 to a skill for a wish at the boat, and +5 Stealth from Storm Cloak                | The wish for wealth: played. The other two: code and data. Storm Cloak: export, [bonuses.ts](bonuses.ts) holds both                                                                                                                                         |
| XP for replies that need something                                                    | Code, `ChoiceCheck.TryGiveXP`                                                                                                                                                                                                                               |
| XP for plants, and the days until they are back                                       | Export, `plants.json`. A player saw the 5 XP of an Isani Mushroom                                                                                                                                                                                           |
| Hours of Moon Kissed and Sun Kissed things                                            | Export, the conditions in the documents                                                                                                                                                                                                                     |
| 10 points for skills on each level                                                    | Export, `levelPoints`                                                                                                                                                                                                                                       |
| Which effects show an icon, the name and time in the inventory, the icons of an enemy | Code, `StatusEffectListUI`, `StatusEffectIconPrefabUI`, `EnemyHealthbarUI`. Without an end, only Overburdened shows on the screen, so Dirty doesn't                                                                                                         |
| Half speed of Overburdened and Exhausted, 2 seconds of Exhausted                      | Export: the effects. Code, `PlayerCharacter`, `CharacterExhaustion`                                                                                                                                                                                         |
| Dirty: 10% of the physical hits, gone when wet                                        | Export: the quest `getdirty`, and what Wet ends in `effects.json`                                                                                                                                                                                           |
| Bubble Dew                                                                            | Export: a weather of the southern coast with a weight of 10 in 46, and its effect with 1% physical protection. It was on the player in three plays on 28 December, always outdoors                                                                          |
| What makes the player wet                                                             | Export: `element_water`, the attacks of the Ogobis. Code, `SkyElementComponent` for rain and thunderstorms, not drizzle                                                                                                                                     |
| 1.5 seconds of a parry, the stun of greataxes                                         | Export: `rpgbalance-legacy`                                                                                                                                                                                                                                 |
| Half speed of Frost, the sight of Blind                                               | Export: the effects                                                                                                                                                                                                                                         |
| Water puts out the fire on an enemy                                                   | Export: what Wet ends. A player's video shows it                                                                                                                                                                                                            |
| A campfire on the player                                                              | Played on 28 December: 0.083 damage in each of 333 frames at 60 per second, for 2 seconds in it and the time after it. Export: level 20, 4 seconds                                                                                                          |
| A hanging frost sack                                                                  | Played on 28 December in the first cave: Frost for 6 seconds at 1.5 m from the spot below it, nothing at 4 and 10 m. Its radius is 3 m. Export: half speed                                                                                                  |
| Speed and Jump from sparks                                                            | Played on 28 December at one place each: Speed for 12 seconds, Jump for 10                                                                                                                                                                                  |
| More damage of Shock on a wet enemy                                                   | Played on 28 December at 60 frames per second: a Shock Bolt did 71 to a dry Hollow Horn and 192 to a wet one. The game adds 0.5 to each piece of the damage, one per frame, so the sum depends on the frame rate and no page names it                       |

An illegal spell isn't on the page, because no code tells a witness of a cast.

## Demo guide

[demo.ts](demo.ts) holds the text. Numbers of things that lie somewhere come from the documents of the items, through [demoguide.server.ts](../full/demoguide.server.ts), which stops the build when one isn't there.

| Fact                                                              | Source                                                                                                                                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A new character starts on the beach, near Gekki                   | `startPosition` in the export                                                                                                                                                                     |
| Gekki moves to the camp only after a talk                         | Played: nobody at the camp before it                                                                                                                                                              |
| The cave behind the vines and the katana there                    | Gekki says so, and both lie there in the export. Played: one hit with the katana cuts the vines, and only then the door behind them offers Travel. Eight swings with bare hands registered no hit |
| Frost Shot and Ice Spike from one stave                           | Export: primary and secondary spell                                                                                                                                                               |
| Red sparks, about 50 health each time                             | Played in two of three places                                                                                                                                                                     |
| The Wounded Looter drops what he wears                            | Export                                                                                                                                                                                            |
| The chest on the way to the exit is the Treasured Ogobi           | Export and our capture of it                                                                                                                                                                      |
| The stave between the torches, and that it breaks the frost vines | Played. Bare hands and Lesser Fireballs don't break them                                                                                                                                          |
| Casting a slate by its number                                     | Played. Assigning the number: the game's own tutorial                                                                                                                                             |
| Prices, the money on the islands, Zoa's price                     | The documents                                                                                                                                                                                     |
| What Gekki and Hiamo pay more for                                 | Export. The build stops when it changes                                                                                                                                                           |
| Hiamo's hours, Iago's hours                                       | Played                                                                                                                                                                                            |
| The Public Storage Chest keeps what is in it                      | Played for three days and after loading                                                                                                                                                           |
| Chasa's free bed, and that nobody can pay for it before           | Export: free after her quest with a wish, or after the other quest. Without them she likes a player 35 at most and asks for 50 (`most-liked.ts`)                                                  |
| Well Rested after a night in Chasa's bed                          | Played on 28 December: 2,160 seconds. A Hollow Horn gave 10 XP before and 1 after, and a gain of 50 XP added 1. Export: the effect multiplies XP by 0.01, and the game rounds up                  |
| Chasa's bed after A Salty Snack                                   | Played on 28 December: free once "Between a rock and a hard place" is complete                                                                                                                    |
| Iago from 6:00 to midnight                                        | Played on 28 December: he starts the quest at 14:00 and at 20:00. Asleep he can't be talked to, `disableDialog` of the package for sleep                                                          |
| Intelligence 0 and 1 more Charisma from a koji                    | Played on 28 December with Rasaki Koji: Intelligence 8 to 0, Charisma 5 to 6, for 20 seconds                                                                                                      |
| The chest beside the Mysterious Flower                            | Export: 6 m from the flower, in the same flooded cave                                                                                                                                             |
| The flight from the beach over all four islands                   | Played with one Potion of Supreme Speed and four of Standard Levitation, about 20 seconds in the air                                                                                              |
| Iago's 200 Diyuul                                                 | Played for "Between a rock and a hard place"                                                                                                                                                      |
| The twelve achievements and what they ask for                     | Steam's own list, read through the running Demo                                                                                                                                                   |
| Eating the jellyfish at the boat                                  | Players, and the achievement in the quest of the export                                                                                                                                           |
| "Keep playing" leads back to the pass                             | Played                                                                                                                                                                                            |

## Items

[items.ts](items.ts) says what no document does.

| Fact                                   | Source                                                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Nobody can brew in the Demo            | Only `AlchemyInteractive` opens the window for recipes, and the export finds none in any scene (`craftingStations`)          |
| The Demo has no anchor points for rope | No class of the Demo takes a rope, and no door, conversation or quest of the export names the item. `Rope` only draws a line |

## Places of the Demo

[places.ts](places.ts) holds the texts. What lies, lives and is sold in a place comes from its document, through [placeviews.server.ts](../full/placeviews.server.ts), which stops the build when a spot that a text names holds nothing.

| Fact                                                                           | Source                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where a thing lies, such as "East of the torches"                              | Its position in the export beside that of what the text names                                                                                                                                                                           |
| Where people are at 6:00, 12:00, 18:00 and 0:00                                | `day` of each person in the export. Played once at 8:00, 14:00, 20:00 and 2:00, with the same spots except for Hiamo and Zoa                                                                                                            |
| Hiamo and Zoa at the campfire in the evening                                   | Export. Played before: Hiamo from 18:00 at the campfire. At 20:00 of the later test both stood within 3 m of the player, who was in their way on the deck. Our capture of the evening shows six people there, one of them playing music |
| Things in Hiamo's house                                                        | A player's video: the house opened with her key, and the lenses, the backpack, the slate and the stave inside. `pipeline/plays` has them                                                                                                |
| Below Thievery 10 no lock marked Easy                                          | Played at the front door of Iago's house: 0% below 10                                                                                                                                                                                   |
| The poison of the Treasured Ogobi                                              | The guide to "Between a rock and a hard place" in `pipeline/guides`                                                                                                                                                                     |
| The Small Gap leads to a ledge with a chest                                    | Files of the game. The gap in Sinang Hollow joins (-247, 53, -931) and (-256, 53, -925), the one in the cavern (-3229, 26, 3790) and (-3231, 26, 3790)                                                                                  |
| The chests high up, under water and behind the vines                           | Played on 28 December, `pipeline/plays`                                                                                                                                                                                                 |
| The way out of the water at the Raider's Cache                                 | The ground in the export goes down to 29.0 m there, and the surface is at 29.2 m                                                                                                                                                        |
| "Lean Against Support Beam", then "Break the Beam"                             | Played, `beam:3` and `beam:6`                                                                                                                                                                                                           |
| The way up to the northeast island, the way down, and what flies to the others | As in "Ways" and in the guide to the Demo                                                                                                                                                                                               |

## Home

The content of the Demo, the numbers about the full game and the release date are from the studio's press kit and Steam page.

# Where the Wind Blows

Free two wizards from Ishgana who are held captive by a cult. <!-- quest: bringing home the missing Wind Wizards of Ishgana --> <!-- page: Rescue the hostage Wind Wizards from the Blood Mages -->

## At a glance

- Quest giver: Shrinemaiden Tama in Ishgana, 6:00 to 18:00 <!-- person Shrinemaiden Tama: 6:00 to 18:00 -->

## Endings

- **The village makes peace**
  - Needs: kill at most 2 cultists <!-- talk 8906 #67: questVariable Where the Wind Blows BloodCultistsKilled below 3 -->
- **The village goes into hiding**
- **The village uses forbidden magic**
  - Needs: kill 4 or more cultists <!-- talk 8906 #84: questVariable Where the Wind Blows BloodCultistsKilled above 3 -->

Every ending gives 400 Diyuul and 250 XP. <!-- G: all three endings in 0.8.3.22 --> <!-- page: 400 Diyuul --> <!-- page: 250 XP --> You also get +30 reputation with the Ishgana Wind Wizards, or +50 if you killed at least one cultist. <!-- page: +50 reputation with Ishgana Wind Wizards --> <!-- rule #131: changeFactionStanding player Ishgana Wind Wizards High 50 --> <!-- page: +30 reputation with Ishgana Wind Wizards --> <!-- page: You get +50 reputation with Ishgana Wind Wizards instead of +30 if you've killed at least one Crimson Serpent. -->

## Way

1. **Talk to Shrinemaiden Tama, then to Chief Renhai.** From 6:00 to 18:00 Tama is by the big tree in Ishgana. <!-- person Shrinemaiden Tama: 6:00 to 18:00 --> She sends you to Renhai, who is in her yurt north of the tree from 12:00 to midnight. <!-- talk 32cb #11: Though it is not my place to offer such a task to you. --> <!-- person Chief Renhai: 12:00 to midnight --> Tell Renhai that Tama asked you to come, and she gives you the job. <!-- talk 3385 #176: Wait - Tama asked me to speak with you. --> <!-- at: people/shrinemaiden-tama --> <!-- picture: people/shrinemaiden-tama -->
2. **Ask Trader Shono for supplies.** <!-- optional --> She gives you Antidote of Poison (3), Potion of Standard Restore Health (3), Ganura (10) and Lockpick (5) for free. <!-- page: Trader Shono gives you Antidote of Poison (3), Potion of Standard Restore Health (3), Ganura (10) and Lockpick (5). --> With Marksman 10 you can also ask for Arohari Feather (30), and with Elemental Magic 10 for Potion of Standard Restore Mana (3). <!-- talk 5573 #35: Marksman 10 --> <!-- talk 5573 #35: Elemental Magic 10 --> <!-- page: You can also ask for Arohari Feather (30) and Potion of Standard Restore Mana (3). -->
3. **Free the two wizards.** <!-- gets: cell-key --> The cult holds them under the Sharabyu Ruins, northeast of Ishgana. <!-- page: Sharabyu Ruins --> <!-- D: the hostages at 142, 67, -231 --> You can pick the lock of their cell (Hard) or open it with one of the two keys that you find down there. <!-- G: opened with the key at 137, 67, -225 in 0.8.3.22 --> <!-- near 143, 67, -230: Cell Door, FullyLocked Hard, Cell Key --> <!-- near 114, 67, -227: Cell Key, owned by nobody --> <!-- near 137, 67, -225: Cell Key, owned by nobody --> Untie both wizards, and they walk home on their own. <!-- G: played in 0.8.3.22 --> <!-- rule #194: showMessage Wizards Freed --> The number of cultists you kill decides which endings you can choose from: <!-- rule #17: setQuestVariable Where the Wind Blows BloodCultistsKilled Add 1 -->
   - **0 to 2 killed:** <!-- talk 8906 #67: questVariable Where the Wind Blows BloodCultistsKilled below 3 --> <!-- for: The village makes peace | The village goes into hiding -->
   - **3 killed:** <!-- talk 8906 #67: questVariable Where the Wind Blows BloodCultistsKilled below 3 --> <!-- talk 8906 #84: questVariable Where the Wind Blows BloodCultistsKilled above 3 --> <!-- for: The village goes into hiding -->
   - **4 or more killed:** <!-- talk 8906 #84: questVariable Where the Wind Blows BloodCultistsKilled above 3 --> <!-- for: The village goes into hiding | The village uses forbidden magic -->
4. **Tell Renhai what to do.** Go back to her in Ishgana. She takes you to a spot with a view of the Ori Tree and speaks to you there. <!-- G: played in 0.8.3.22 --> <!-- D: her quest object RenhaiSetup at -258, 49, -395 --> <!-- talk 8906 #41: You and Tama acted without me - and you have not returned empty-handed. --> Give her one of three pieces of advice, and choose the replies in this order: <!-- D: the order of the conversation 8906 --> <!-- picture: people/chief-renhai -->
   - **Make peace** <!-- G: played in 0.8.3.22 --> <!-- for: The village makes peace -->
     1. "There is hope for peace." <!-- talk 8906 #144: There is hope for peace. -->
     2. "Perhaps a new law must be written, to ensure peace can occur." <!-- talk 8906 #131: Perhaps a new law must be written, to ensure peace can occur. -->
     3. "You make a fine point. But a change." <!-- talk 8906 #87: You make a fine point. But a change. -->
     4. "There are outsiders who can work with you, not against you." <!-- talk 8906 #70: There are outsiders who can work with you, not against you. -->
     5. Any of the three peoples she could work with <!-- D: the last question of 8906 on this way, any reply -->
   - **Go into hiding** <!-- G: played in 0.8.3.22 --> <!-- for: The village goes into hiding -->
     1. "What do you wish to do?" <!-- talk 8906 #144: What do you wish to do? -->
     2. "He didn't fight, he didn't kill. He ran away." <!-- talk 8906 #139: He didn't fight, he didn't kill. He ran away. -->
     3. "You must ensure laws do not change frivolously." <!-- talk 8906 #87: You must ensure laws do not change frivolously. -->
     4. "Fade from this world, to ensure no one can ever hurt your people." <!-- talk 8906 #70: Fade from this world, to ensure no one can ever hurt your people. -->
   - **Use forbidden magic** <!-- G: played in 0.8.3.22 --> <!-- for: The village uses forbidden magic -->
     1. "You'll need to make sure no one can ever find you again." <!-- talk 8906 #144: you'll need to make sure no one can ever find you again. -->
     2. "It was a necessary sacrifice, begotten by good, not ill desires." <!-- talk 8906 #129: It was a necessary sacrifice, begotten by good, not ill desires. -->
     3. "Sacrifices must be made, or your wizards will be picked off, one by one." <!-- talk 8906 #53: Sacrifices must be made, or your wizards will be picked off, one by one. -->
     4. "Only you can keep these powers at bay." <!-- talk 8906 #55: Only you can keep these powers at bay. -->

## If something goes wrong

- **Renhai turns you away:** walk away from her. Tama then comes after you and gives you the job herself. <!-- talk 4597 #0: Wait, viasha. Word has reached me that Renhai, set in her proud ways, turned you aside. -->
- **You freed the wizards before you had the quest:** go to Renhai, who asks you the same question and gives you the same reward. <!-- talk 8906 #47: I have heard that a viasha has saved my wizards. -->
- **A wizard dies:** if you kill one of them, the quest fails, and you lose 302 reputation with the Ishgana Wind Wizards. If others kill both, the quest fails too, but you only lose 2. <!-- D: rules #20 and #24 only count the player as the killer, and rule #12 needs both to be dead --> <!-- page: -302 reputation with Ishgana Wind Wizards --> If you killed Enchanter Kinji, Hunter Ninsei attacks you when you talk to him. <!-- page: If you kill Enchanter Kinji, Hunter Ninsei attacks you when you talk to him. --> A wrong reply to Renhai then also starts a fight, and you lose another 300 reputation. <!-- page: When you talk to Chief Renhai, the wrong reply leads to a fight. --> <!-- rule #23: changeFactionStanding player Ishgana Wind Wizards Custom -300 --> <!-- rule #31: changeFactionStanding player Ishgana Wind Wizards Custom -2 --> <!-- rule #120: setQuestState Where the Wind Blows failed -->
- **Renhai is dead:** you can't start or complete the quest anymore. <!-- quest: needs Chief Renhai BeforeQuest, DuringQuest -->

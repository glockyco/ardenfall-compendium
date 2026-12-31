# Dying Light

<!-- name: crystal = items/raw-moon-crystal -->

Metalsmith Sagyo wants to blow up the Beacon of Akaga and needs your help. <!-- quest: He has a plan to destroy the Beacon. -->

## At a glance

- Quest giver: Metalsmith Sagyo in Akaga, during "Beneath the Beacon's Glow" <!-- page: Only during the quest "Beneath the Beacon's Glow", from the step "Go to the general store and inquire about the Beacon parts" on. -->
- Needs: a lockpick, or the key from Khosh <!-- near 103, 41, -1114: Cellar Door, FullyLocked Very Easy --> <!-- talk 8955 #56: Lighthouse Cellar Key -->
- Locks you out of: "Beneath the Beacon's Glow", from step 5 on <!-- talk 2183 #21: setQuestState Beneath the Beacon's Glow failed -->

## Endings

- **Khosh lives**
  - Khosh: moves to Akaga for good and no longer speaks to you <!-- talk 8955 #47: Then I'll go --> <!-- page: Khosh qul Zesh stays in Akaga from then on. --> <!-- G: warned him, and after 48 hours in Akaga he only said "Do not speak to me.", because the warning costs 200 of his opinion (0.8.3.22) -->
- **Khosh dies**
  - Khosh: dies in the explosion <!-- G: played in 0.8.3.22 --> <!-- rule #56: kill Khosh qul Zesh -->

You get 250 Diyuul, 250 XP, +100 reputation with Arakasha Otsoboro, -30 with the Empire and -5 with Akaga. <!-- G: played in 0.8.3.22 --> <!-- page: -30 reputation with Sazziad Empire --> <!-- page: -5 reputation with Akaga --> <!-- rule #18: changeFactionStanding player Arakasha Otsoboro Custom 100 --> <!-- page: 250 Diyuul --> <!-- page: 250 XP --> <!-- page: +100 reputation -->

**After the quest**

- Sadegh, the Bookseller and the Sazziad Merchant raise their prices by up to 6%, and Fujimaru by up to 10%. <!-- G: the Bookseller by 3.4 to 3.6% and Fujimaru by 8.3% with Charisma 8 in 0.8.3.22, the others not measured --> <!-- page: The prices of Sadegh qul Abaza, the Bookseller and the Sazziad Merchant rise by up to 6%. --> <!-- page: The prices of Yoichi Shuncho and Fujimaru Moramoa rise by up to 10%. -->
- You can't enter the Beacon Room anymore. <!-- page: You can't get into the Beacon Room at the Sazziad Lighthouse anymore. -->
- Sagyo now also sells weapons with Gunozabyu's Blessings, and his prices fall by 20% once you have talked to him again after the quest. <!-- G: played in 0.8.3.22 --> <!-- page: Metalsmith Sagyo's prices fall by 20% once you've talked to him again. --> <!-- page: From then on Metalsmith Sagyo also sells Dagger of Gunozabyu's Blessings -->
- Yoichi's prices rise by up to 10%, and by another 20% once you've talked to him. <!-- G: played in 0.8.3.22 --> <!-- page: The prices of Yoichi Shuncho and Fujimaru Moramoa rise by up to 10%. --> <!-- page: Yoichi Shuncho's prices rise by another 20% once you've talked to him. -->
- You can start "Between The Lines", and as a Nayyar Elf (Sand Elf) also "Plates Left Bare". <!-- page: Between The Lines --> <!-- page: After this quest, if you are a Nayyar Elf (Sand Elf) -->

## Way

1. **Tell Sagyo that you'll hear his plan.** You first have to start "Beneath the Beacon's Glow" with Khosh. <!-- talk 7629 #115: What other way is there? --> <!-- page: Only during the quest "Beneath the Beacon's Glow", from the step "Go to the general store and inquire about the Beacon parts" on. --> Sagyo then stops you on your way down to the general store. <!-- G: played in 0.8.3.22 --> <!-- rule #38: triggerQuestEvent Dying Light event 4 --> <!-- rule #36: questObjective Beneath the Beacon's Glow phase 1 objective 3 --> If you ask him for time to think, you can find him in the Akagashi Workshop from 6:00 to midnight. <!-- talk 7629 #190: seek me out at my forge --> <!-- person Metalsmith Sagyo: Working 6:00 to midnight -->
2. **Meet him at Sari Outlook.** The outlook is across the bay from the Beacon. <!-- talk 7629 #124: Meet me up on Sari Outlook, just across the bay --> **Last chance to refuse:** if you say no here, he attacks you and the quest fails. <!-- G: played in 0.8.3.22 --> <!-- page: Metalsmith Sagyo attacks you. --> <!-- talk 7629 #56: startFight speaker player --> <!-- rule #103: setQuestState Dying Light failed -->
3. **Get the Raw Moon Crystal.** <!-- gets: raw-moon-crystal | sanai-arohari-tower-key --> It is in the Asagyashu Arohari Ruins, on a hill far north of Akaga and almost at Ishgana. The way up begins in a gully at the northeast corner of the hill, below the larger building. <!-- G: climbed from 52, 41, -516 to 47, 54, -518 without a potion, after a walk from Sari Outlook to there (0.8.3.22) --> <!-- near -17, 93, -578: Raw Moon Crystal, owned by nobody --> <!-- talk 7629 #60: You'll want to head far north, almost to Ishgana. --> The door of the tower is sealed and can't be picked, so you need the key, which is upstairs in the building east of the tower. Take the stairs outside on its north side, go through the door at the top and jump over the gap to the next door. The key lies on a crate in the room behind it. <!-- G: taken by hand after the jump (0.8.3.22) --> <!-- G: stairs from 23, 58, -534 to 31, 62, -532, then a jump from 35, 63, -537 to 35, 63, -542 (0.8.3.22) --> <!-- near -17, 67, -568: can't be picked --> <!-- near 32, 63, -549: Sanai Arohari Tower Key, owned by nobody --> The crystal is at the top of the tower. You get Levitation in the middle of the ground floor. Float up along the wall with the door, because the only gap in the floor above is there. In the middle of the upper floor you get Levitation again, which carries you up to the crystal. <!-- near -17, 93, -578: Raw Moon Crystal --> <!-- D: two areas at y 72 and 89 that give Levitation --> <!-- G: floated from -16, 67, -574 through the gap at -13, 82, -572, and took the crystal from the air above -16, 82, -577 (0.8.3.22) -->
4. **Show the crystal to Sagyo.** He is still at Sari Outlook. <!-- G: played in 0.8.3.22 --> <!-- talk 7629 #151: I found the Moon Crystal. What now? --> <!-- picture: none --> <!-- at: places/sari-outlook -->
5. **Put the crystal into the fuel pump by day.** <!-- gets: lighthouse-cellar-key --> The pump is in the cellar of the Beacon. <!-- talk 2183 #7: [Overload fuel pump] --> <!-- quest: I have to find a way into the Beacon's cellar during the day so I can place the Moon Crystal in its fuel pump. --> The lock of the cellar door is Very Easy to pick. <!-- near 103, 41, -1114: Cellar Door, FullyLocked Very Easy, Lighthouse Cellar Key --> You can also get the key from Khosh if you tell him that something down there will help you repair the Beacon. <!-- G: played in 0.8.3.22 --> <!-- talk 8955 #52: [Lie] Is there a key to the cellar? --> <!-- talk 8955 #56: Lighthouse Cellar Key --> **Only from 6:00 to 20:00:** at night the crystal explodes at once and kills you. <!-- talk 2183 #9: time 20:00 to 6:00 --> <!-- rule #197: kill player --> <!-- G: at 22:00 it exploded at once and killed the player (0.8.3.22) --> **Point of no return:** after this you can't complete "Beneath the Beacon's Glow" anymore. <!-- talk 2183 #21: setQuestState Beneath the Beacon's Glow failed -->
6. **Visit Khosh in the Beacon.** He works there from 6:00 to midnight. <!-- person Khosh qul Zesh: 6:00 to midnight -->
   - **Warn him:** tell him that the Beacon is going to explode, and repeat it until he leaves. <!-- G: played in 0.8.3.22 --> <!-- for: Khosh lives --> <!-- talk 8955 #26: This thing is going to explode! --> <!-- talk 8955 #43: I'm serious! --> <!-- talk 8955 #47: Then I'll go -->
   - **Say nothing:** leave him at work and go on with step 7. <!-- G: played in 0.8.3.22 --> <!-- for: Khosh dies --> <!-- rule #54: not (questObjective Dying Light phase 2 objective 2 is succeeded --> <!-- rule #56: kill Khosh qul Zesh -->
7. **Go back to Sagyo at night.** Talk to him at Sari Outlook between 20:00 and 6:00. <!-- talk 7629 #9: time 20:00 to 6:00 --> <!-- talk 7629 #13: triggerQuestEvent Dying Light event 9 --> Then talk to him once more for your reward. <!-- G: played in 0.8.3.22 --> <!-- talk 7629 #25: giveRewards Dying Light --> <!-- picture: none --> <!-- at: places/sari-outlook -->

## If something goes wrong

- **You refused Sagyo's plan:** <!-- lost --> if you say no at Sari Outlook, he attacks you and the quest fails. <!-- talk 7629 #56: startFight speaker player --> <!-- rule #103: setQuestState Dying Light failed -->
- **You already have the crystal:** show it to Sagyo when he tells you the plan, and skip steps 3 and 4. <!-- G: played in 0.8.3.22 --> <!-- talk 7629 #37: This simplifies things greatly -->
- **You already repaired the Beacon for Khosh:** you can't start this quest anymore. <!-- talk 7629 #0: not questState Beneath the Beacon's Glow is succeeded -->
- **Sagyo is dead:** you can't start or complete the quest anymore. <!-- quest: needs Metalsmith Sagyo BeforeQuest, DuringQuest -->

## Roles

- **people/metalsmith-sagyo:** Once you've agreed to help him, he waits at Sari Outlook by day and by night until the quest is over. <!-- talk 7629 #122: triggerQuestEvent Dying Light event 0 --> <!-- talk 7629 #126: triggerQuestEvent Dying Light event 6 --> <!-- D: rules of the quest, both events bring him to -17, 51, -1094, and events 5 and 7 take him from there -->

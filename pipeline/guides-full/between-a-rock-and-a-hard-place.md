# Between a rock and a hard place

A giant creature is stuck in the pass and blocks the only road out of Bisawa. Each of the five endings unlocks an achievement. <!-- T: the achievements on Steam --> <!-- quest: A bizarre and massive creature blocks my path out of this coastal valley. --> <!-- talk 2309 #28: a cave that blocks our trade road --> <!-- rule #110: changeFactionStanding player Bisawa Custom -10000 --> <!-- rule #114: changeFactionStanding player Bisawa Custom 100 -->

## At a glance

- Starts with: Iago the Old in Bisawa, 6:00 to 12:00 <!-- person Iago the Old: 6:00 to 12:00 -->
- Helps: Speech 5 or the Capitalist trait, for the coins at the end <!-- page: Speech 5 --> <!-- talk 2309 #118: the Capitalist trait -->

## Endings

- **A Serene End** <!-- id: serene-end --> <!-- T: the name of the Steam achievement, as in site/src/lib/guide/content.ts -->
  - Creature: flies away <!-- page: The serene potion has allowed the beast to break free from its position, and it has gracefully glided away. -->
  - You get: +100 reputation, and Hiamo's prices fall by about 5% <!-- page: +100 reputation with Bisawa --> <!-- page: Hiamo's prices fall by about 5%. --> <!-- rule #114: changeFactionStanding player Bisawa Custom 100 -->
  - Bisawa: free healing and a free bed <!-- page: Zoa heals you for free. --> <!-- page: Chasa lets you sleep for free. -->
- **A Mysterious End** <!-- id: mysterious-end --> <!-- T: the name of the Steam achievement, as in site/src/lib/guide/content.ts -->
  - Creature: shrinks <!-- page: it has shrunken down into a small version of itself! -->
  - You get: +50 reputation <!-- page: +50 reputation with Bisawa --> <!-- rule #124: changeFactionStanding player Bisawa High 50 -->
  - Bisawa: a free bed <!-- page: Chasa lets you sleep for free. -->
- **A Chaotic End** <!-- id: chaotic-end --> <!-- T: the name of the Steam achievement, as in site/src/lib/guide/content.ts -->
  - Creature: explodes <!-- page: Viscera and bone fragments litter the beach, all that remains of the poor beast. -->
  - You get: -50 reputation, and Hiamo's prices rise by about 10% <!-- page: -50 reputation with Bisawa --> <!-- page: Hiamo's prices rise by about 10%. --> <!-- rule #119: changeFactionStanding player Bisawa High -50 -->
  - Bisawa: no healing and no bed <!-- page: Zoa no longer heals you. --> <!-- page: Chasa no longer has a bed for you. -->
- **A Crushing End** <!-- id: crushing-end --> <!-- T: the name of the Steam achievement, as in site/src/lib/guide/content.ts -->
  - Creature: crashes into the food store <!-- page: I have successfully moved the beast by collapsing the food store underneath it. -->
  - You get: -50 reputation, and Hiamo's prices rise by about 10% <!-- page: -50 reputation with Bisawa --> <!-- page: Hiamo's prices rise by about 10%. --> <!-- rule #134: changeFactionStanding player Bisawa High -50 -->
  - Bisawa: no healing, no bed, and Mirk attacks you <!-- page: Zoa no longer heals you. --> <!-- page: Chasa no longer has a bed for you. --> <!-- page: Mirk attacks you when you talk to him. -->
- **A Violent End** <!-- id: violent-end --> <!-- T: the name of the Steam achievement, as in site/src/lib/guide/content.ts -->
  - Creature: destroys Bisawa <!-- page: The village of Bisawa was in its destructive path. -->
  - You get: -10,000 reputation <!-- page: -10,000 reputation with Bisawa --> <!-- rule #110: changeFactionStanding player Bisawa Custom -10000 -->
  - Bisawa: almost everyone is dead <!-- page: Zoa, Mirk, Chasa, Hiamo, Iago the Old, Bisawa Villager and Delver Nisa die. -->

Every ending opens the road and gives 100 XP. <!-- page: 100 XP -->

To see all five endings, bring the mixture, all three plants and a few lockpicks to the creature and save there. You can load that save after each ending. Play the ending that you want to keep last. <!-- T: played -->

## Way

1. **Talk to Iago in Bisawa.** He is in front of his house from 6:00 to 12:00. <!-- person Iago the Old: 6:00 to 12:00 --> <!-- T: played --> Ask him about the creature. <!-- talk 2309 #27: I meant only to pass your village, but a great beast has wedged itself in the pass. --> <!-- picture: quests/between-a-rock-and-a-hard-place/iago -->
   - **A Crushing End:** open the trapdoor next to the creature with a lockpick (Very Easy) or the Food Store Key. <!-- near -96, 43, -1065: Underground Preservium, FullyLocked Very Easy, Food Store Key --> Mirk gives you the key if you lie to him (Speech 10). <!-- talk 2024 #18: Speech 10 --> In the store below, lean against the rotten support beam and break it. <!-- talk 2606 #9: You press your whole weight against the rotten support beam --> <!-- talk 2606 #6: [Break the Beam] --> <!-- picture: quests/between-a-rock-and-a-hard-place/beam -->
   - **A Violent End:** hit the creature four times. <!-- rule #28: graphVariable hitsOnOgobi is 4 --> <!-- T: played --> <!-- picture: quests/between-a-rock-and-a-hard-place/creature --> <!-- at: creatures/giant-creature -->
2. **Get the mixture from Hermit Yogek.** His camp is on the west side of the forest in Sinang Hollow, and you come to it from the north. <!-- near -237, 47, -1018: Hermit Yogek --> <!-- T: played --> Tell him about the beast, and he gives you the mixture. <!-- talk 2328 #6: giveItem player Incomplete Mixture 1 --> <!-- for: A Serene End | A Mysterious End | A Chaotic End --> <!-- picture: quests/between-a-rock-and-a-hard-place/yogek -->
3. **Get one of three plants.** The plant that you use decides the ending. <!-- talk 4656 #4: Blossom of Serenity --> <!-- talk 4656 #18: Vine of Chaos --> <!-- talk 4656 #32: Mysterious Flower -->
   - **A Serene End:** take the Blossom of Serenity, which grows on the island above Bisawa. <!-- near -155, 108, -1057: Blossom of Serenity --> To get up there, open the blocked vent next to the small house by the cliff at the northeast edge of the village. You can blast it with mana (Intellect 10), smash it (Strength 10) or throw in a Throwing Potion of Poison. <!-- near -158, 35, -1049: Vent --> <!-- talk 9e64 #19: Intellect 10 --> <!-- talk 9e64 #19: Strength 10 --> <!-- talk 9e64 #2: Throwing Potion of Lesser Poison or Throwing Potion of Standard Poison or Throwing Potion of Greater Poison --> <!-- T: the place --> The vent then releases a bubble that carries you up. Jump south as soon as the bubble stops. <!-- T: played --> <!-- picture: quests/between-a-rock-and-a-hard-place/blossom --> <!-- at: -167.9,112.5,-1071.8 -->
   - **A Mysterious End:** take the Mysterious Flower, which grows at the far end of a flooded cave under the pond in the middle of Sinang Hollow. To get there, swim north under the rock. <!-- near -209, 33, -967: Mysterious Flower --> <!-- T: the way --> <!-- picture: quests/between-a-rock-and-a-hard-place/flower -->
   - **A Chaotic End:** take the Vine of Chaos, which grows in the red grass at the north end of Sinang Hollow. A Kimashi guards it. <!-- near -245, 52, -932: Vine of Chaos --> <!-- T: played --> You don't have to fight the Kimashi: grab the vine and run. <!-- T: played --> <!-- picture: quests/between-a-rock-and-a-hard-place/vine -->
4. **Mix the plant in at the creature.** The creature is in the pass at the east end of the beach. <!-- near -92, 42, -1074: area, runsStep, runsStep --> <!-- T: played --> Talk to it when you have the plant and the mixture. <!-- talk 4656 #4: [Mix the Blossom of Serenity with the incomplete mixture] --> <!-- picture: quests/between-a-rock-and-a-hard-place/pass -->
5. **Ask Iago for coins.** With Speech 5 you get 200 Diyuul. <!-- page: Speech 5 --> <!-- page: 200 Diyuul --> With the Capitalist trait you get 100, or 250 if you also have the Aristocrat or the Brute trait. <!-- talk 2309 #118: the Capitalist trait --> <!-- talk 2309 #111: the Aristocrat trait --> <!-- talk 2309 #111: the Brute trait --> <!-- page: 100 Diyuul --> <!-- page: 250 Diyuul --> Iago only pays you once. <!-- talk 2309 #118: not graphVariable gotReward is True --> <!-- for: A Serene End | A Mysterious End --> <!-- picture: people/iago-the-old -->

## If something goes wrong

- **Yogek says he has no time:** talk to Iago or go to the creature first. <!-- talk 2328 #48: Oh! A guest - no, sorry, no - you'll have to excuse me, I - I'm on the edge of something, -->
- **Yogek is dead:** the mixture is on his body. <!-- rule #85: giveItem Hermit Yogek Incomplete Mixture 1 -->
- **You are stuck on the island above Bisawa:** the unlocked chest on its west side has four Potions of Standard Slowfall. <!-- near -174, 112, -1066: Chest, Unlocked Very Easy, Potion of Standard Slowfall (4) -->
- **You broke the beam before you had the quest:** this completes the quest. You lose the same 50 reputation, but nobody attacks you, and Zoa and Chasa still help you. <!-- page: Unlike during the quest, Mirk doesn't attack you, Chasa still has a bed for you and Zoa still heals you. -->

# Between a rock and a hard place

<!-- name: mixture = items/incomplete-mixture -->

A giant creature is stuck in the pass and blocks the only road out of Bisawa. <!-- quest: A bizarre and massive creature blocks my path out of this coastal valley. --> <!-- talk 2309 #28: a cave that blocks our trade road -->

## At a glance

- Quest giver: Iago the Old in Bisawa, 6:00 to midnight <!-- person Iago the Old: 6:00 to 12:00 --> <!-- person Iago the Old: 18:00 to midnight -->
- Good to have: Speech 5 or the Capitalist trait, for the coins at the end <!-- page: Speech 5 --> <!-- talk 2309 #118: the Capitalist trait -->

## Endings

- **A Serene End** <!-- id: serene-end --> <!-- T: the name of its achievement in the Demo, as in site/src/lib/guide/content.ts -->
  - Creature: flies away <!-- page: The serene potion has allowed the beast to break free from its position, and it has gracefully glided away. -->
  - Reputation: +100, and Hiamo lowers her prices by about 5% <!-- G: played in 0.8.3.22 --> <!-- page: +100 reputation with Bisawa --> <!-- page: Hiamo's prices fall by about 5%. --> <!-- rule #114: changeFactionStanding player Bisawa Custom 100 -->
  - Bisawa: free healing and a free bed <!-- page: Zoa heals you for free. --> <!-- page: Chasa lets you sleep for free. -->
- **A Mysterious End** <!-- id: mysterious-end --> <!-- T: the name of its achievement in the Demo, as in site/src/lib/guide/content.ts -->
  - Creature: shrinks <!-- page: it has shrunken down into a small version of itself! -->
  - Reputation: +50 <!-- G: played in 0.8.3.22 --> <!-- page: +50 reputation with Bisawa --> <!-- rule #124: changeFactionStanding player Bisawa High 50 -->
  - Bisawa: a free bed <!-- page: Chasa lets you sleep for free. -->
- **A Chaotic End** <!-- id: chaotic-end --> <!-- T: the name of its achievement in the Demo, as in site/src/lib/guide/content.ts -->
  - Creature: explodes <!-- page: Viscera and bone fragments litter the beach, all that remains of the poor beast. -->
  - Reputation: -50, and Hiamo raises her prices by up to 10% <!-- G: played in 0.8.3.22 --> <!-- page: -50 reputation with Bisawa --> <!-- page: Hiamo's prices rise by up to 10%. --> <!-- rule #119: changeFactionStanding player Bisawa High -50 -->
  - Bisawa: no healing and no bed <!-- page: Zoa no longer heals you. --> <!-- page: Chasa no longer has a bed for you. -->
- **A Crushing End** <!-- id: crushing-end --> <!-- T: the name of its achievement in the Demo, as in site/src/lib/guide/content.ts -->
  - Creature: crashes into the food store <!-- page: I have successfully moved the beast by collapsing the food store underneath it. -->
  - Reputation: -50, and Hiamo raises her prices by up to 10% <!-- G: the reputation in 0.8.3.22, the prices not measured --> <!-- page: -50 reputation with Bisawa --> <!-- page: Hiamo's prices rise by up to 10%. --> <!-- rule #134: changeFactionStanding player Bisawa High -50 -->
  - Bisawa: no healing, no bed, and Mirk attacks you <!-- G: Mirk attacks in 0.8.3.22 --> <!-- page: Zoa no longer heals you. --> <!-- page: Chasa no longer has a bed for you. --> <!-- page: Mirk attacks you when you talk to him. -->
- **A Violent End** <!-- id: violent-end --> <!-- T: the name of its achievement in the Demo, as in site/src/lib/guide/content.ts -->
  - Creature: destroys Bisawa <!-- page: The village of Bisawa was in its destructive path. -->
  - Reputation: down to Despised <!-- page: Reputation with Bisawa down to Despised --> <!-- rule #110: changeFactionStanding player Bisawa Custom -10000 -->
  - Bisawa: almost everyone is dead <!-- page: Zoa, Mirk, Chasa, Hiamo, Iago the Old, Bisawa Villager and Delver Nisa die. -->

Every ending opens the road and gives 100 XP. <!-- page: 100 XP -->

To see all five endings, bring the mixture, all three plants and a few lockpicks to the creature and save there. You can load that save after each ending. Play the ending that you want to keep last. <!-- T: played -->

## Way

1. **Talk to Iago in Bisawa.** He stands in front of his house from 6:00 to 12:00 and sits at the campfire on the beach from 18:00 to midnight. <!-- person Iago the Old: 6:00 to 12:00 --> <!-- person Iago the Old: 18:00 to midnight --> <!-- T: played --> Ask him about the creature. <!-- talk 2309 #27: I meant only to pass your village, but a great beast has wedged itself in the pass. --> You don't need Iago or the mixture from step 2 for two of the endings. <!-- T: played --> <!-- picture: quests/between-a-rock-and-a-hard-place/iago -->
   - **Break the beam in the food store:** use a lockpick (Very Easy) or the Food Store Key to open the trapdoor next to the creature. <!-- for: A Crushing End --> <!-- near -96, 43, -1065: Underground Preservium, FullyLocked Very Easy, Food Store Key --> Mirk gives you the key if you lie to him (Speech 10). <!-- talk 2024 #18: Speech 10 --> In the room below, go to the rotten support beam, choose "Lean Against Support Beam" and then "Break the Beam". <!-- talk 2606 #3: [Lean Against Support Beam] --> <!-- G: played in 0.8.3.22 --> <!-- talk 2606 #9: You press your whole weight against the rotten support beam --> <!-- talk 2606 #6: [Break the Beam] --> <!-- picture: quests/between-a-rock-and-a-hard-place/beam -->
     - **Before you talk to Iago** <!-- folded --> If you break the beam before you ask Iago about the creature, you still lose 50 reputation, but nobody attacks you. Zoa and Chasa still help you. <!-- page: Unlike during the quest, Mirk doesn't attack you, Chasa still has a bed for you and Zoa still heals you. -->
   - **Attack the creature:** hit it four times. <!-- for: A Violent End --> <!-- rule #28: graphVariable hitsOnOgobi is 4 --> <!-- G: played in 0.8.3.22 --> <!-- picture: quests/between-a-rock-and-a-hard-place/creature --> <!-- at: creatures/giant-creature -->
2. **Get the mixture from Hermit Yogek.** <!-- gets: incomplete-mixture --> His camp is on the west side of the forest in Sinang Hollow. Walk in from the north. <!-- near -237, 47, -1018: Hermit Yogek --> <!-- T: played --> Tell him about the beast, and he gives you the mixture. <!-- G: played in 0.8.3.22 --> <!-- talk 2328 #6: giveItem player Incomplete Mixture 1 --> <!-- for: A Serene End | A Mysterious End | A Chaotic End --> <!-- picture: quests/between-a-rock-and-a-hard-place/yogek -->
3. **Get one of three plants.** You can take all three and choose at the creature. <!-- G: played in 0.8.3.22 --> <!-- T: played --> <!-- talk 4656 #4: Blossom of Serenity --> <!-- talk 4656 #18: Vine of Chaos --> <!-- talk 4656 #32: Mysterious Flower -->
   - **Blossom of Serenity:** <!-- gets: blossom-of-serenity --> it grows on the floating island northeast of Bisawa. <!-- for: A Serene End --> <!-- near -155, 108, -1057: Blossom of Serenity --> To get up there, unblock the vent at the northeast edge of the village, next to the small house by the cliff. Blast it open with mana (Intellect 10), smash it (Strength 10) or throw a Throwing Potion of Poison into it. <!-- near -158, 35, -1049: Vent --> <!-- talk 9e64 #19: Intellect 10 --> <!-- talk 9e64 #19: Strength 10 --> <!-- talk 9e64 #2: Throwing Potion of Lesser Poison or Throwing Potion of Standard Poison or Throwing Potion of Greater Poison --> <!-- G: smashed with Strength 10 in 0.8.3.22 --> A bubble then carries you up. Jump south as soon as it stops. <!-- G: played in 0.8.3.22 --> <!-- picture: quests/between-a-rock-and-a-hard-place/blossom --> <!-- at: -167.9,112.5,-1071.8 -->
   - **Mysterious Flower:** <!-- gets: mysterious-flower --> it grows in a flooded cave under the pond in the middle of Sinang Hollow. <!-- for: A Mysterious End --> From the pond, swim north under the rock to the far end of the cave. <!-- G: swum in 0.8.3.22 --> <!-- near -209, 33, -967: Mysterious Flower --> <!-- T: the way --> <!-- picture: quests/between-a-rock-and-a-hard-place/flower -->
   - **Vine of Chaos:** <!-- gets: vine-of-chaos --> it grows in the red grass at the north end of Sinang Hollow. A Kimashi guards it. <!-- for: A Chaotic End --> <!-- near -245, 52, -932: Vine of Chaos --> <!-- T: played --> You don't have to fight the Kimashi: grab the vine and run. <!-- G: played in 0.8.3.22 --> <!-- picture: quests/between-a-rock-and-a-hard-place/vine -->
4. **Add the plant to the mixture at the creature.** The creature is in the pass at the east end of the beach. <!-- near -92, 42, -1074: area, runsStep, runsStep --> <!-- T: played --> Talk to it when you have the plant and the mixture. <!-- G: played in 0.8.3.22 --> <!-- talk 4656 #4: [Mix the Blossom of Serenity with the incomplete mixture] --> You mix them right there and don't need an Alchemy Bench. <!-- G: played in 0.8.3.22 --> <!-- picture: quests/between-a-rock-and-a-hard-place/pass -->
5. **Ask Iago for coins.** With Speech 5 you get 200 Diyuul. <!-- G: played in 0.8.3.22 --> <!-- page: Speech 5 --> <!-- page: 200 Diyuul --> With the Capitalist trait you get 100, or 250 if you also have the Aristocrat or the Brute trait. <!-- G: played in 0.8.3.22 --> <!-- talk 2309 #118: the Capitalist trait --> <!-- talk 2309 #111: the Aristocrat trait --> <!-- talk 2309 #111: the Brute trait --> <!-- page: 100 Diyuul --> <!-- page: 250 Diyuul --> Iago only pays you once. <!-- talk 2309 #118: not graphVariable gotReward is True --> <!-- for: A Serene End | A Mysterious End --> <!-- picture: people/iago-the-old -->

## If something goes wrong

- **Yogek says he has no time:** talk to Iago or go to the creature first. <!-- G: played in 0.8.3.22 --> <!-- talk 2328 #48: Oh! A guest - no, sorry, no - you'll have to excuse me, I - I'm on the edge of something, -->
- **Yogek is dead:** the mixture is on his body. <!-- rule #85: giveItem Hermit Yogek Incomplete Mixture 1 -->
- **You are stuck on the island above Bisawa:** the unlocked chest on its west side has four Potions of Standard Slowfall. <!-- near -174, 112, -1066: Chest, Unlocked Very Easy, Potion of Standard Slowfall (4) -->

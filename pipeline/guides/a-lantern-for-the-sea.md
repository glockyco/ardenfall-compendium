# A Lantern for the Sea

Chasa from Bisawa needs a glowing jellyfish as an offering to the sea spirits. <!-- talk 4876 #3: I seek a cave jellyfish to give to the sea-spirits. -->

## At a glance

- Starts with: Chasa in Bisawa, 6:00 to midnight <!-- person Chasa: 6:00 to 0:00 -->

## Endings

- **A Gift to the Sea** <!-- id: a-gift-to-the-sea -->
  - How: make a wish at the boat <!-- talk 7294 #6: [...wish for wealth] -->
  - Afterwards: +10 Thievery, Athletics or Alteration Magic, 50 XP, +30 reputation with Bisawa and with Chasa, and a free bed at Chasa's place <!-- T: wealth measured on 27 December, Thievery 5 to 15, in a run that also picked the food. Power and wisdom come from the data and the code. Repeat all three in a clean run --> <!-- page: 50 XP --> <!-- page: +30 reputation with Bisawa --> <!-- page: +30 reputation with Chasa --> <!-- page: Chasa lets you sleep for free. -->
- **A Salty Snack** <!-- id: a-salty-snack -->
  - How: grab the food and put it in your mouth <!-- talk 7294 #6: [...grab the food and put it in your mouth] -->
  - Afterwards: 20 XP, and no bed at Chasa's place anymore <!-- page: 20 XP --> <!-- page: Chasa no longer has a bed for you. -->

## Way

1. **Talk to Chasa in Bisawa.** She is looking for a glowing jellyfish, and you can offer to bring her one. <!-- talk 4876 #4: If I find one, I'll make sure to bring it back to you. --> You can talk to her from 6:00 to midnight. <!-- person Chasa: 6:00 to 0:00 --> If you already have the jellyfish, you can hand it over right away. <!-- talk 4876 #4: What a coincidence - I found exactly the kind you describe in a nearby cave! -->
2. **Go to the Bubbledew Cavern.** <!-- at: -274.4,42.3,-974.2 --> <!-- picture: none --> The entrance is at the western edge of Sinang Hollow, the forest north of Bisawa. <!-- quest: This cavern is within the northern coral forest at the western edge. --> <!-- page: Bubbledew Cavern --> The creatures inside are level 4, so save before you go in. <!-- D: the creatures on the page of the cavern -->
   - **Short way in** <!-- folded --> With Agility 5 or the Survivalist trait, you can squeeze through the Small Gap at the north end of Sinang Hollow, right next to the Vine of Chaos and the Kimashi that guards it. It brings you out about 40 m from the jellyfish. <!-- D: the four spots of the Small Gap in the export, and creation.json for Agility 5 and Survivalist -->
3. **Grab a jellyfish.** <!-- at: step Find the Glowing Jellyfish in the coral forest cavern --> <!-- picture: quests/a-lantern-for-the-sea/stop-jellyfish = A blue jellyfish with bright white arms floats at the surface of the water in the cave --> The jellyfish floats on the water in the southwest, at the lowest point of the cave. To get there from the entrance, go west, follow the tunnel down to the south and turn west again at its end. <!-- D: the walkable ground of the cavern --> You will run into Nikos along the tunnel, and into an Alpha Lyken with two Lykens shortly before the water. <!-- D: their spots on the page of the cavern --> Swim to the jellyfish and choose "Grab a jellyfish". <!-- talk 2060 #6: [Grab a jellyfish] -->
4. **Bring it to Chasa.** When you give her the jellyfish, she takes you to the beach. <!-- talk 4876 #17: Come with me to the shore. --> She sends her own boat out to sea there and leaves the second one to you. <!-- talk 4876 #43: The second boat is yours. -->
5. **Go to the second boat.** <!-- at: step Push the boat to the sea --> If you want both achievements, save before you use the boat. Choose "Push it out to sea", then decide what happens to the offering. <!-- talk 7294 #21: [Push it out to sea] -->
   - **A Gift to the Sea:** make a wish. It raises one of your skills by 10: Thievery if you wish for wealth, Athletics for power, or Alteration Magic for wisdom. <!-- T: wealth measured on 27 December, Thievery 5 to 15, in a run that also picked the food. Power and wisdom come from the data and the code. Repeat all three in a clean run --> <!-- talk 7294 #6: [...wish for wealth] --> <!-- talk 7294 #6: [...wish for power] --> <!-- talk 7294 #6: [...wish for wisdom] -->
     - **Outcome** <!-- folded --> <!-- page: I gave an offering to the sea-spirits and asked for their blessing. --> You get 50 XP and +30 reputation with Bisawa and with Chasa, and you can sleep in Chasa's house for free. <!-- page: 50 XP --> <!-- page: +30 reputation with Bisawa --> <!-- page: +30 reputation with Chasa --> <!-- page: Chasa lets you sleep for free. -->
   - **A Salty Snack:** choose "Grab the food and put it in your mouth" instead of a wish. <!-- talk 7294 #6: [...grab the food and put it in your mouth] -->
     - **Outcome** <!-- folded --> <!-- page: The jellyfish was too appetizing not to eat. --> The quest fails, but you get 20 XP and the achievement. Chasa no longer lets you sleep in her house. <!-- talk 7294 #4: setQuestState A Lantern for the Sea failed --> <!-- page: 20 XP --> <!-- page: You get a Steam achievement. --> <!-- page: Chasa no longer has a bed for you. -->

## If something goes wrong

- **Chasa is dead:** you can't start or complete the quest anymore. <!-- quest: needs Chasa BeforeQuest, DuringQuest -->
- **You told her that the task is beneath you, or kept the jellyfish for yourself:** the quest fails, and you can't start it again. Chasa won't let you sleep in her house either. <!-- D: Chasa's talk, spikes/guides/evidence.md line 78 --> <!-- page: You can't start it anymore after the reply "Such mundane tasks are beneath me. --> <!-- talk 4876 #12: I'll keep it for myself. -->

## Roles

- **people/chasa:** She starts the quest. If you send the offering out to sea, you can sleep in her house for free. <!-- page: Chasa lets you sleep for free. -->
- **places/bubbledew-cavern:** You get the glowing jellyfish here. <!-- talk 2060 #6: [Grab a jellyfish] -->
- **creatures/niko:** Several of them live along the tunnel to the jellyfish in Bubbledew Cavern. <!-- D: their spots on the page of the cavern -->
- **creatures/alpha-lyken:** One of them guards the way to the jellyfish, together with two Lykens. <!-- D: their spots on the page of the cavern -->
- **creatures/lyken:** Two of them guard the way to the jellyfish in Bubbledew Cavern, together with an Alpha Lyken. <!-- D: their spots on the page of the cavern -->

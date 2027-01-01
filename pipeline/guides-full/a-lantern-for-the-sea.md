# A Lantern for the Sea

Chasa from Bisawa needs a glowing jellyfish as an offering to the sea spirits. <!-- talk 4876 #3: I seek a cave jellyfish to give to the sea-spirits. --> <!-- talk 7294 #6: [...grab the food and put it in your mouth] --> <!-- talk 7294 #21: [Push it out to sea] -->

## At a glance

- Quest giver: Chasa in Bisawa, 6:00 to midnight <!-- person Chasa: 6:00 to midnight -->

## Endings

- **A Gift to the Sea** <!-- id: a-gift-to-the-sea -->
  - You get: 100 XP and +30 reputation with Bisawa and with Chasa <!-- G: the XP and the reputation with Bisawa in 0.8.3.22 --> <!-- page: +30 reputation with Chasa --> <!-- page: 100 XP --> <!-- page: +30 reputation with Bisawa -->
  - Chasa: lets you sleep in her house for free <!-- page: Chasa lets you sleep for free. -->
- **A Salty Snack** <!-- id: a-salty-snack -->
  - You get: 50 XP, and the quest fails <!-- G: played in 0.8.3.22 --> <!-- talk 7294 #4: setQuestState A Lantern for the Sea failed --> <!-- page: 50 XP -->
  - Chasa: no longer lets you sleep in her house <!-- page: Chasa no longer has a bed for you. -->

## Way

1. **Talk to Chasa in Bisawa.** She is looking for a glowing jellyfish, and you can offer to bring her one. <!-- talk 4876 #4: If I find one, I'll make sure to bring it back to you. --> You can talk to her from 6:00 to midnight. <!-- person Chasa: 6:00 to midnight --> If you already have the jellyfish, you can hand it over right away. <!-- G: played in 0.8.3.22 --> <!-- talk 4876 #4: What a coincidence - I found exactly the kind you describe in a nearby cave! -->
2. **Grab a jellyfish in the Bubbledew Cavern.** <!-- gets: glowing-cave-jellyfish --> <!-- at: step Find the Glowing Jellyfish in the coral forest cavern --> <!-- picture: quests/a-lantern-for-the-sea/stop-jellyfish = A blue jellyfish with bright white arms floats at the surface of the water in the cave --> The cave is at the western edge of the forest north of Bisawa. <!-- quest: This cavern is within the northern coral forest at the western edge. --> <!-- page: Bubbledew Cavern --> Expect a fight with a Laiken and an Alpha Laiken in the last room before the pool. <!-- near -3194.2, 21.3, 3733.1: Laiken --> <!-- near -3201.4, 21.3, 3747.2: Alpha Laiken --> <!-- D: on the map of the cave, both ways to the pool lead through their room --> The jellyfish floats on the water. Swim to it and choose "Grab a jellyfish". <!-- G: played in 0.8.3.22 --> <!-- talk 2060 #6: [Grab a jellyfish] --> <!-- D: the marker of the quest and the picture of the cave -->
3. **Bring it to Chasa.** When you give her the jellyfish, she takes you to the beach. <!-- talk 4876 #26: Come with me to the shore. --> She sends her own boat out to sea there and leaves the second one to you. <!-- talk 4876 #42: The second boat is yours. -->
4. **Go to the second boat.** <!-- at: step Push the boat to the sea --> Save your game first, because you can only choose once. <!-- talk 7294 #26: YourBoatGone --> Choose "Push it out to sea", then decide what happens to the offering. <!-- talk 7294 #21: [Push it out to sea] -->
   - **Make a wish:** you can make one wish: for wealth, power or wisdom. <!-- G: the wish for wealth in 0.8.3.22 --> <!-- for: A Gift to the Sea --> <!-- talk 7294 #6: [...wish for wealth] --> <!-- talk 7294 #6: [...wish for power] --> <!-- talk 7294 #6: [...wish for wisdom] --> It raises one skill by 10 for good. Wealth raises Thievery, power raises Athletics and wisdom raises Alteration Magic. <!-- talk 7294 #18: applyEffect player --> <!-- talk 7294 #15: applyEffect player --> <!-- talk 7294 #9: applyEffect player --> <!-- D: lasting in creation.json: wealth gives 10 Thievery, power 10 Athletics, wisdom 10 Alteration Magic -->
   - **Eat the offering:** choose "Grab the food and put it in your mouth" instead of a wish. <!-- G: played in 0.8.3.22 --> <!-- for: A Salty Snack --> <!-- talk 7294 #6: [...grab the food and put it in your mouth] -->

## If something goes wrong

- **You didn't make a wish:** <!-- lost --> the quest fails if you choose "Grab the food and put it in your mouth" at the second boat. <!-- talk 7294 #6: [...grab the food and put it in your mouth] --> <!-- talk 7294 #4: setQuestState A Lantern for the Sea failed -->
- **Chasa is dead:** you can't start or complete the quest anymore. <!-- quest: needs Chasa BeforeQuest, DuringQuest -->

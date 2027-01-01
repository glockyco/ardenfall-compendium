# Cure the Wazumo

<!-- name: sick Wazumo = creatures/sick-wazumo -->

<!-- name: Hakiya = people/worm-warden-hakiya -->

One of Warden Hakiya's giant worms is sick. Find a cure for it. <!-- quest: The owner of the Wazumo Plantation has a sick Wazumo -->

## At a glance

- Quest giver: Worm Warden Hakiya at the Hakiya Wazumo Plantation, 6:00 to midnight <!-- person Worm Warden Hakiya: midnight to 6:00 -->
- Good to have: the Apothecary trait, because you then know the cure from the start <!-- talk 4127 #10: Apothecary trait -->

## Endings

- **The worshippers live**
  - You get: 300 Diyuul, 100 XP and +50 reputation with Worm Warden Hakiya <!-- G: the Diyuul and the XP in 0.8.3.22 --> <!-- page: +50 reputation with Worm Warden Hakiya --> <!-- page: 300 Diyuul --> <!-- page: 100 XP -->
- **The worshippers die**
  - You get: 600 Diyuul, 100 XP and +50 reputation with Worm Warden Hakiya <!-- G: the Diyuul and the XP in 0.8.3.22 --> <!-- page: +50 reputation with Worm Warden Hakiya --> <!-- talk 4127 #33: I have taken care of those worshippers for you. --> <!-- page: 600 Diyuul --> <!-- page: 300 or 600 Diyuul --> <!-- page: 100 XP -->

## Way

1. **Ask Hakiya about the sick Wazumo.** He is at the Hakiya Wazumo Plantation. Offer to talk to the worshippers. <!-- talk 4127 #10: I can try to talk them into helping your Wazumo. --> <!-- talk 4127 #5: What's wrong with the sick Wazumo? --> With the Apothecary trait, you already know the cure and can go straight to step 3. <!-- talk 4127 #10: Apothecary trait --> <!-- talk 4127 #18: Feeding it something acidic, you say? -->
2. **Go to the worshippers' camp.** The camp is up the hill northwest of the plantation. <!-- talk 4127 #15: The camp is up the hill west of here. --> <!-- picture: people/keeper-of-wazishi --> <!-- at: people/keeper-of-wazishi -->
   - **Ask for a cure:** ask them how to heal a Wazumo, but don't mention the plantation. If you say that it refuses to eat, they tell you the cure. <!-- G: played in 0.8.3.22 --> <!-- for: The worshippers live --> <!-- talk 6778 #20: I am merely here to ask about healing a Wazumo. --> <!-- talk 6778 #17: It refuses to eat, and has chosen solitude. --> You can also find the cure in the book "The Worm of the World" in their camp. Read the book without picking it up, because taking it is theft. <!-- near -593, 63, -44: The Worm of the World, owned by Wazumo Worshippers -->
   - **Kill the worshippers:** kill the Keeper of Wazishi and the other 4 worshippers. <!-- for: The worshippers die --> <!-- rule #11: dead Keeper of Wazishi, Wazumo Worshipper at least 5 --> Then go back to Hakiya to complete the quest. You don't have to cure the Wazumo. <!-- G: played in 0.8.3.22 --> <!-- talk 4127 #33: I have taken care of those worshippers for you. --> <!-- talk 4127 #35: setQuestState Cure the Wazumo succeeded -->
3. **Pick an Acidic Wisp in the Wisp Field.** <!-- gets: acidic-wisp --> <!-- for: The worshippers live --> The field is northeast of the plantation, although the journal says northwest. <!-- near -370, 39, 95: Acidic Wisp --> <!-- quest: The Acidic Wisp may be found in a Wisp field northwest of the Wazumo plantation. -->
4. **Feed it to the sick Wazumo.** The Wazumo is in the southernmost pit. Hakiya says that a red lantern marks it, but the lanterns at the footbridge over it are white. <!-- G: seen by day and at 22:00 in 0.8.3.22, two lanterns at -538, 47, -94 and -529, 47, -99 --> Choose "Feed the creature the Acidic Wisp". <!-- G: played in 0.8.3.22 --> <!-- talk 1263 #4: [Feed the creature the Acidic Wisp] --> <!-- talk 4127 #15: It's the southernmost one, marked with a red lantern -->
5. **Go back to Hakiya.** Tell him that the Wazumo eats again. <!-- talk 4127 #42: Your beast nearly bit my head off. -->

## If something goes wrong

- **The worshippers sent you away:** you can still find the cure in the book in their camp. <!-- talk 6778 #5: setObjective Cure the Wazumo phase 0 objective 1 failed --> <!-- quest: objective 0.2 Find another way to find the cure (optional) -->
- **You told Hakiya that the creature is better off dead:** <!-- lost --> he never gives you the quest again. <!-- talk 4127 #12: setQuestState Cure the Wazumo failed -->
- **Hakiya or the sick Wazumo is dead:** you can't start or complete the quest anymore. <!-- quest: needs Worm Warden Hakiya BeforeQuest, DuringQuest --> <!-- quest: needs Sick Wazumo BeforeQuest, DuringQuest -->

# The Caravan's New Clothes

<!-- name: Ogobi = creatures/red-ogobi -->

Yugen the Silk, a merchant in Akaga, wants a cloth that only the Nasuke family weaves. <!-- quest: a rare weave grown and spun only by the Nasuke family -->

## At a glance

- Quest giver: Yugen the Silk in Akaga <!-- page: Yugen the Silk -->
- Needs: Speech 10 or a reputation of Accepted or better with Akaga <!-- talk 2857 #10: Speech 10 --> <!-- talk 2857 #10: a reputation of Accepted with Akaga --> <!-- talk 2857 #10: a reputation of Loved or better with Akaga -->

## Endings

- **Yugen gets the cloth**
  - You get: 200 Diyuul and 100 XP, with or without a signed contract <!-- G: played in 0.8.3.22 --> <!-- page: 200 Diyuul --> <!-- page: 100 XP -->
- **You sell him the cloth on the spot**
  - Needs: the cloth before you first talk to him <!-- talk 2857 #12: (Akagian Cotton) I do believe I have already obtained a sample of such a cotton. -->
  - You get: 100 XP and 200, 250 or 700 Diyuul <!-- page: 100 XP --> <!-- page: 200 Diyuul --> <!-- page: 250 Diyuul --> <!-- page: 700 Diyuul -->
- **You give up**
  - You get: 30 Diyuul and 50 XP, and the quest fails <!-- G: played in 0.8.3.22 --> <!-- talk 2857 #63: setQuestState The Caravan's New Clothes failed --> <!-- page: 30 Diyuul --> <!-- page: 50 XP -->
- **You keep the cloth**
  - You get: no reward, and the quest fails <!-- G: played in 0.8.3.22 --> <!-- talk 2857 #75: setQuestState The Caravan's New Clothes failed -->
  - Kioko: thanks you once Yugen has left Akaga, if you still have the cloth <!-- G: played in 0.8.3.22 --> <!-- talk 3047 #59: questVariable The Caravan's New Clothes KeptKiokosGift is True --> <!-- talk 3047 #59: questVariable The Caravan's New Clothes CaravanDeparted is True --> <!-- talk 3047 #60: I was right to trust you. -->

**After the quest**

- Yugen and Toyoshi, who works for him, leave Akaga for good after you kill the Beast Breakers north of the town and go away from Akaga. <!-- G: played in 0.8.3.22 --> <!-- talk 745950f2 #6: I help weave and spin fabrics for Yugen the Silk. --> <!-- rule #76: questVariable Unmarked Interactions of Akaga CragBandits_Dead is True --> <!-- rule #79: despawn Yugen the Silk --> <!-- rule #80: despawn Toyoshi Seiesnsui --> <!-- D: rules #74 and #75, 142 m around Akaga and 88 m around the caravan -->

## Way

1. **Talk to Yugen in Akaga.** <!-- gets: yugens-contract --> He only wants your help if you have Speech 10 or a reputation of Accepted or better with Akaga. <!-- G: refused with Speech 9 and a reputation of 0, accepted with either in 0.8.3.22 --> <!-- talk 2857 #10: Speech 10 --> <!-- talk 2857 #10: a reputation of Accepted with Akaga --> <!-- talk 2857 #10: a reputation of Loved or better with Akaga --> He gives you a contract for the Nasuke family to sign. <!-- G: played in 0.8.3.22 --> <!-- page: Shojiro Nasuke gives it to you at the Nasuke Homestead for Yugen's Contract. -->
   - **Bring the cloth along:** steal the cloth before you talk to Yugen for the first time. Step 2 says where it is. Then tell him that you already have it. <!-- for: You sell him the cloth on the spot --> <!-- talk 2857 #12: (Akagian Cotton) I do believe I have already obtained a sample of such a cotton. --> You get 200 Diyuul if you give it away and 250 if you ask for a little. With the Capitalist or the Aristocrat trait, you can ask for 400 and get 700. <!-- page: [Give fabric] I trust you'll put it to better use than I ever could. --> <!-- page: I don't know, let's say ... 50 Diyuul? --> <!-- page: This rare and precious commodity is yours for just 400 Diyuul. --> <!-- page: 700 Diyuul -->
2. **Get the cloth from the Nasuke Homestead.** <!-- gets: akagian-fabric --> <!-- for: Yugen gets the cloth | You give up | You keep the cloth --> The farm is northwest of Akaga. <!-- quest: Their homestead lies just beyond the outskirts of Akaga. --> You can get the cloth in any of these ways: <!-- quest: Talk to Kioko Nasuke about Yugen's offer (optional) --> <!-- quest: Talk to Kioko's husband about Yugen's proposal (optional) --> <!-- quest: Steal a sample of Akagian Cotton for Yugen (optional) -->
   - **Steal it:** take the blue cloth from the line above the loom, on the ground floor of the farmhouse. <!-- near 3, 50, -918: Akagian Fabric, owned by Kioko Nasuke, Shojiro Nasuke --> <!-- G: taken from the ground floor in 0.8.3.22, and the upper floor lies above it --> Kioko and Shojiro are outside from 6:00 to midnight, and the door is only locked at night. <!-- person Kioko Nasuke: midnight to 6:00 --> <!-- near 1, 47, -912: Nasuke Farmhouse --> <!-- near 1, 47, -912: locked midnight to 6:00 --> <!-- picture: none -->
   - **Ask Kioko:** <!-- gets: signed-contract --> she only listens to you after you have killed the 7 Snappers in her paddies. <!-- talk 3047 #0: The Ganura paddies are crawling with Snappers. --> <!-- D: the group has 7 --> Offer to do that when you first talk to her. Don't offer her money, or she never talks to you about the cloth again. <!-- G: played in 0.8.3.22 --> <!-- talk 3047 #3: Surely the promise of gold will sway you? --> <!-- D: talk 3047 #16 ends it for good --> Before you go back to her, repair the loom in the house, which takes Agility 8 or Strength 10. <!-- G: repaired with Agility 8 in 0.8.3.22, not tried with Strength --> <!-- talk 2870 #19: Agility 8 --> <!-- talk 2870 #19: Strength 10 --> When you tell her about the repair, she gives you some cloth. <!-- G: played in 0.8.3.22 --> <!-- talk 3047 #38: setQuestVariable The Caravan's New Clothes GaveFabricFreely Set True --> With Speech 10 or the Apothecary trait, you can also get her to sign the contract. <!-- G: played in 0.8.3.22 --> <!-- talk 3047 #36: Speech 10 --> <!-- talk 3047 #36: Apothecary trait --> If you haven't repaired the loom, you need Speech 20 to convince her. <!-- G: played in 0.8.3.22 --> <!-- talk 3047 #19: Speech 20 --> <!-- picture: people/kioko-nasuke -->
   - **Ask her husband Shojiro:** <!-- gets: signed-contract --> he listens to you once Kioko has turned you down. <!-- G: played in 0.8.3.22 --> <!-- talk 5424 #0: but she's not cooperating. --> Agree to clear the bridge where he fishes, kill the 5 Ogobi there and go back to him. <!-- talk 5424 #8: Very well. I'll clear out your fishing spot --> <!-- D: the group has 5 --> To get to the bridge, leave the farm to the east, turn left there and follow the road north. <!-- G: walked from the opening in the east at 28, -902 to the bridge, and the farm has no gate (0.8.3.22) --> <!-- talk 5424 #51: Take a left out the farm gate and follow the road up --> <!-- quest: at -59, 38, -773 --> When the Ogobi are dead, Shojiro signs the contract and gives you the cloth. <!-- G: played in 0.8.3.22 --> <!-- talk 5424 #58: giveItem player Signed Contract 1 --> <!-- page: Akagian Fabric --> With the Capitalist trait, you don't have to kill them. <!-- G: played in 0.8.3.22 --> <!-- talk 5424 #3: Capitalist trait --> <!-- picture: people/shojiro-nasuke -->
3. **Go back to Yugen.** He pays you the same with or without the signed contract. <!-- G: played in 0.8.3.22 --> <!-- talk 2857 #5: setQuestState The Caravan's New Clothes succeeded --> <!-- talk 2857 #42: setQuestState The Caravan's New Clothes succeeded -->
   - **Give him the cloth** <!-- for: Yugen gets the cloth --> <!-- talk 2857 #40: Here's the Akagian Cotton. --> <!-- talk 2857 #69: Very well. Here you are. -->
   - **Keep the cloth:** if Kioko gave you the cloth because you repaired her loom, you can tell Yugen that you will keep it. <!-- G: played in 0.8.3.22 --> <!-- for: You keep the cloth --> <!-- talk 2857 #67: She gave me this for mending her loom. --> <!-- talk 2857 #69: No. I'll keep it, as I promised. -->
   - **Give up:** if Kioko and Shojiro have both turned you down, you can tell Yugen that you've come back empty-handed. <!-- G: played in 0.8.3.22 --> <!-- talk 2857 #61: I've come back empty-handed. --> If you don't want to give up, steal the cloth instead. <!-- for: You give up --> <!-- quest: Steal a sample of Akagian Cotton for Yugen (optional) -->

## If something goes wrong

- **You told Yugen that you came back empty-handed:** <!-- lost --> the quest fails, and you can't bring him the cloth anymore. <!-- talk 2857 #61: I've come back empty-handed. --> <!-- page: The quest fails. -->
- **You broke the loom:** you can't repair it anymore. <!-- G: played in 0.8.3.22 --> <!-- talk 2870 #12: *A loom stands silently in the corner. It seems to be completely broken now.* --> You then need Speech 20 to convince Kioko, or you can ask Shojiro instead. <!-- talk 3047 #19: Speech 20 -->
- **Shojiro won't deal with you:** he doesn't do business with a Nayyar Elf (Sand Elf). <!-- talk 5424 #1: not race player Sand Elf one of -->
- **Yugen has no use for you at the start:** come back once your reputation with Akaga is Accepted or better. <!-- talk 2857 #53: (questState The Caravan's New Clothes is unstarted and a reputation of Accepted or better -->
- **Kioko is dead:** you can't start or complete the quest anymore. <!-- quest: needs Kioko Nasuke BeforeQuest, DuringQuest, AfterQuest -->

## Roles

- **people/yugen-the-silk:** After the quest, he leaves Akaga for good once you have killed the Beast Breakers north of the town and are far enough away from Akaga. You can't buy from him anymore then. <!-- rule #76: questVariable Unmarked Interactions of Akaga CragBandits_Dead is True --> <!-- rule #79: despawn Yugen the Silk --> <!-- D: rules #74 and #75, 142 m around Akaga and 88 m around the caravan -->
- **people/toyoshi-seiesnsui:** He makes fabrics for Yugen. After the quest, both of them leave Akaga for good once you have killed the Beast Breakers north of the town and are far enough away from Akaga. <!-- talk 745950f2 #6: I help weave and spin fabrics for Yugen the Silk. --> <!-- rule #76: questVariable Unmarked Interactions of Akaga CragBandits_Dead is True --> <!-- rule #80: despawn Toyoshi Seiesnsui --> <!-- D: rules #74 and #75, 142 m around Akaga and 88 m around the caravan -->

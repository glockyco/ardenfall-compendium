# The Caravan's New Clothes

<!-- name: Ogobi = creatures/red-ogobi -->

Yugen the Silk, a merchant in Akaga, wants a cloth that only the Nasuke family weaves. <!-- quest: a rare weave grown and spun only by the Nasuke family -->

## At a glance

- Quest giver: Yugen the Silk in Akaga <!-- page: Yugen the Silk -->
- Needs: Speech 10 or a reputation of Accepted with Akaga <!-- talk 2857 #10: Speech 10 --> <!-- talk 2857 #10: a reputation of Accepted or better with Akaga -->

## Endings

- **Yugen gets the cloth**
  - You get: 200 Diyuul and 100 XP, with or without a signed contract <!-- page: 200 Diyuul --> <!-- page: 100 XP -->
- **You sell him the cloth on the spot**
  - Needs: the cloth before you first talk to him, and a reputation of Accepted with Akaga <!-- talk 2857 #12: (Akagian Cotton) I do believe I have already obtained a sample of such a cotton. --> <!-- talk 2857 #10: a reputation of Accepted with Akaga -->
  - You get: 100 XP and 200, 250 or 700 Diyuul <!-- page: 100 XP --> <!-- page: 200 Diyuul --> <!-- page: 250 Diyuul --> <!-- page: 700 Diyuul -->
- **You give up**
  - You get: 30 Diyuul and 50 XP, and the quest fails <!-- talk 2857 #63: setQuestState The Caravan's New Clothes failed --> <!-- page: 30 Diyuul --> <!-- page: 50 XP -->

## Way

1. **Talk to Yugen in Akaga.** He only wants your help if you have Speech 10 or a reputation of Accepted with Akaga. <!-- talk 2857 #10: Speech 10 --> <!-- talk 2857 #10: a reputation of Accepted or better with Akaga --> He gives you a contract for the Nasuke family to sign. <!-- page: Shojiro Nasuke gives it to you in Nasuke Homestead for Yugen's Contract. -->
   - **Bring the cloth along:** get the cloth before you talk to Yugen for the first time. Step 2 explains how. Then tell him that you already have it. <!-- for: You sell him the cloth on the spot --> <!-- talk 2857 #12: (Akagian Cotton) I do believe I have already obtained a sample of such a cotton. --> You get 200 Diyuul if you give it away and 250 if you ask for a little. With the Capitalist or the Aristocrat trait, you can ask for 400 and get 700. <!-- page: [Give fabric] I trust you'll put it to better use than I ever could. --> <!-- page: I don't know, let's say ... 50 Diyuul? --> <!-- page: This rare and precious commodity is yours for just 400 Diyuul. --> <!-- page: 700 Diyuul -->
2. **Get the cloth from Nasuke Homestead.** <!-- for: Yugen gets the cloth | You give up --> The farm is northwest of Akaga. <!-- quest: Their homestead lies just beyond the outskirts of Akaga. --> You can get the cloth in any of these ways: <!-- quest: Talk to Kioko Nasuke about Yugen's offer (optional) --> <!-- quest: Talk to Kioko's husband about Yugen's proposal (optional) --> <!-- quest: Steal a sample of Akagian Cotton for Yugen (optional) -->
   - **Steal it:** there is a piece upstairs in the farmhouse. <!-- near 3, 50, -918: Akagian Fabric, owned by Kioko Nasuke, Shojiro Nasuke --> Kioko and Shojiro are outside from 6:00 to midnight, and the door is only locked at night. <!-- person Kioko Nasuke: midnight to 6:00 --> <!-- near 1, 47, -912: Nasuke Farmhouse --> <!-- near 1, 47, -912: locked midnight to 6:00 --> <!-- picture: none -->
   - **Ask Kioko:** she only listens to you after you have killed the 7 Snappers in her paddies. <!-- talk 3047 #0: The Ganura paddies are crawling with Snappers. --> <!-- D: the group has 7 --> Offer to do that when you first talk to her. Don't offer her money, or she never talks to you about the cloth again. <!-- talk 3047 #3: Surely the promise of gold will sway you? --> <!-- D: talk 3047 #16 ends it for good --> Before you go back to her, repair the loom in the house, which takes Agility 8, Strength 10 or the Tinkerer trait. <!-- talk 2870 #19: Agility 8 --> <!-- talk 2870 #19: Strength 10 --> <!-- talk 2870 #19: Tinkerer --> When you tell her about the repair, she gives you some cloth. <!-- talk 3047 #38: setQuestVariable The Caravan's New Clothes GaveFabricFreely Set True --> With Speech 10 or the Apothecary trait, you can also get her to sign the contract. <!-- talk 3047 #36: Speech 10 --> <!-- talk 3047 #36: Apothecary trait --> If you haven't repaired the loom, you need Speech 20 to convince her. <!-- talk 3047 #19: Speech 20 --> <!-- picture: people/kioko-nasuke -->
   - **Ask her husband Shojiro:** he listens to you once Kioko has turned you down. <!-- talk 5424 #0: but she's not cooperating. --> Agree to clear the bridge where he fishes, kill the 5 Ogobi there and go back to him. <!-- talk 5424 #8: Ogobi? I've killed more of those than I can count. --> <!-- D: the group has 5 --> To get to the bridge, turn left at the farm gate and follow the road up. <!-- talk 5424 #51: Take a left out the farm gate and follow the road up --> <!-- quest: at -59, 38, -773 --> When the Ogobi are dead, Shojiro signs the contract and gives you the cloth. <!-- talk 5424 #58: giveItem player Signed Contract 1 --> <!-- page: Akagian Fabric --> With the Capitalist trait, you don't have to kill them. <!-- talk 5424 #3: Capitalist trait --> <!-- picture: people/shojiro-nasuke -->
3. **Go back to Yugen.** He pays you the same with or without the signed contract. <!-- talk 2857 #5: setQuestState The Caravan's New Clothes succeeded --> <!-- talk 2857 #42: setQuestState The Caravan's New Clothes succeeded -->
   - **Give him the cloth** <!-- for: Yugen gets the cloth --> <!-- talk 2857 #40: Here's the Akagian Cotton. -->
   - **Give up:** if Kioko and Shojiro have both turned you down, you can tell Yugen that the family is unhappy with you. <!-- talk 2857 #61: It seems the Nasukes are quite unhappy with me now. --> If you don't want to give up, steal the cloth instead. <!-- for: You give up --> <!-- quest: I will have to take a sample for myself -->

## If something goes wrong

- **You told Yugen that the family is unhappy:** <!-- lost --> the quest fails, and you can't bring him the cloth anymore. <!-- talk 2857 #61: It seems the Nasukes are quite unhappy with me now. --> <!-- page: The quest fails. -->
- **You broke the loom:** you can't repair it anymore. <!-- talk 2870 #12: *A loom stands silently in the corner. It seems to be completely broken now.* --> You then need Speech 20 to convince Kioko, or you can ask Shojiro instead. <!-- talk 3047 #19: Speech 20 -->
- **Shojiro won't deal with you:** he doesn't do business with a Nayyar Elf (Sand Elf). <!-- talk 5424 #1: not race player Sand Elf one of -->
- **Yugen has no use for you at the start:** come back once your reputation with Akaga is Accepted. <!-- talk 2857 #53: (questState The Caravan's New Clothes is unstarted and a reputation of Accepted or better -->
- **Kioko is dead:** you can't start or complete the quest anymore. <!-- quest: needs Kioko Nasuke BeforeQuest, DuringQuest, AfterQuest -->

# A Bone to Pick

Collect unpaid taxes from two Bone Charmer camps for the clerk Aratsa. <!-- talk 7869 #1: We're aware of two camps of bone charm traders in the area who seem to have established a -->

## At a glance

- Quest giver: Tsubaki Clerk Aratsa in the Tsubaki Hold of Administrative Enforcement, 6:00 to midnight <!-- person Tsubaki Clerk Aratsa: 6:00 to midnight --> <!-- page: Tsubaki Hold of Administrative Enforcement -->
- Unlocked by: "Cart before the Yanaki" <!-- page: Complete the quest "Cart before the Yanaki" first. -->

**You get:** 400 Diyuul, 100 XP and +30 reputation with Tsubaki Otsoboro. <!-- G: the Diyuul and the XP in 0.8.3.22 --> <!-- page: 400 Diyuul --> <!-- page: 100 XP --> <!-- page: +30 reputation -->

## Way

1. **Ask Aratsa for more work.** He is in the Tsubaki Hold of Administrative Enforcement from 6:00 to midnight. <!-- talk 7869 #0: I'm looking for more work. ((questState A Bone to Pick is unstarted and questState Cart --> <!-- person Tsubaki Clerk Aratsa: 6:00 to midnight --> He only gives you this job after you have completed "Cart before the Yanaki" for him. <!-- page: Complete the quest "Cart before the Yanaki" first. -->
2. **Talk to Dirisa in the Bone Charmer Cave.** The cave is north of the Hold. <!-- quest: There is one camp north of the Tsubaki Hold within a cavern --> <!-- page: Bone Charmer Cave --> When you ask her for the tax, she pays whether you threaten her or calm her down. <!-- talk 3850 #7: Alright. We pay what you ask. --> <!-- talk 3850 #3: No blood, please! We pay, whatever you ask. -->
3. **Talk to the Bone Charmer northeast of Adventurer's Camp.** He draws a blade, but he pays if you tell him that others will follow if he kills you. <!-- G: played in 0.8.3.22 --> <!-- talk 8370 #1: *He swiftly unsheathes his bone blade and points it at you with a threatening glare.* --> <!-- talk 8370 #7: But we can't take war. --> <!-- talk 8370 #8: setObjective A Bone to Pick phase 0 objective 1 succeeded --> If you threaten him instead, he attacks, and all Wahazi Bone Charmers become hostile to you. <!-- talk 8370 #5: startFight speaker player --> <!-- talk 8370 #4: changeFactionEnemy player Wahazi Bone Charmers True -->
4. **Go back to Aratsa.** Tell him that both camps agreed to pay. <!-- G: played in 0.8.3.22 --> If people died at both camps, he fires you, and the quest fails. <!-- G: played in 0.8.3.22 --> <!-- talk 7869 #8: They are dead as well. --> <!-- talk 7869 #12: setQuestState A Bone to Pick failed --> <!-- talk 7869 #4: I visited both Bone Charmer camps and delivered your demands. -->

## If something goes wrong

- **One of the two is dead:** if Dirisa or the Bone Charmer died during the quest, tell Aratsa, and he still pays you. <!-- G: with the Bone Charmer dead, in 0.8.3.22 --> <!-- rule #7: setObjective A Bone to Pick phase 0 objective 0 failed --> <!-- rule #10: setObjective A Bone to Pick phase 0 objective 1 failed --> <!-- talk 7869 #16: setObjective A Bone to Pick phase 1 objective 0 succeeded --> If one of them died before the quest, you can't start it anymore. <!-- quest: needs Dirisa of Bawasi-Maro BeforeQuest --> <!-- quest: needs Bone Charmer BeforeQuest -->
- **Both are dead:** Aratsa fires you, and the quest fails. <!-- talk 7869 #10: You're fired! --> <!-- talk 7869 #12: setQuestState A Bone to Pick failed -->
- **Aratsa is dead:** you can't start or complete the quest anymore. <!-- quest: needs Tsubaki Clerk Aratsa BeforeQuest, DuringQuest -->

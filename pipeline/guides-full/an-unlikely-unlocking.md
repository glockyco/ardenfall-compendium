# An Unlikely Unlocking

Three would-be adventurers have locked up a Black Moth agent because he won't teach them how to pick locks. They ask you to settle it. <!-- talk 8721 #3: Captured a Black Moth agent and locked him up to force him to teach us how to pick locks! -->

## At a glance

- Quest giver: Marihisha in Adventurer's Camp <!-- page: Marihisha --> <!-- page: Adventurer's Camp -->
- Good to have: Charisma 10, Thievery 20 or Strength 10 <!-- talk 9009 #32: Charisma 10 --> <!-- talk 8721 #50: Thievery 20 --> <!-- talk 9009 #32: Strength 10 -->

## Endings

- **The adventurers learn to pick locks**
  - Needs: Charisma 10 or Thievery 20 <!-- talk 9009 #32: Charisma 10 --> <!-- talk 8721 #50: Thievery 20 -->
  - You get: 550 Diyuul and 100 XP <!-- page: 550 Diyuul --> <!-- page: 100 XP -->
- **You break the agent out**
  - Needs: Strength 10 <!-- talk 9009 #32: Strength 10 -->
  - You get: 300 Diyuul and 50 XP, and the quest fails <!-- page: 300 Diyuul --> <!-- page: 50 XP -->
- **You let him out in secret**
  - You get: no reward, and the quest fails <!-- talk 9009 #65: questVariable An Unlikely Unlocking lockpickedDoor is True --> <!-- D: talk 9009 after #65 fails the quest -->
- **You kill him**
  - You get: no reward, and the quest fails <!-- talk 9009 #45: kill Cowled Elf player --> <!-- page: Cowled Elf dies. --> <!-- page: The quest fails. -->

After the quest, the agent is gone for good, no matter how it ends. <!-- page: Cowled Elf is gone for good. -->

## Way

1. **Talk to Marihisha in Adventurer's Camp.** He asks you to change the agent's mind. <!-- talk 8721 #51: please go speak with the Black Moth agent --> The camp is about 17 m above the nearest path. <!-- D: he stands 17 m above the closest ground to which a proven way leads -->
   - **Offer to teach them yourself:** with Thievery 20, you can teach the adventurers to pick locks, which completes the quest at once. <!-- talk 8721 #50: Thievery 20 --> <!-- talk 8721 #62: triggerQuestEvent An Unlikely Unlocking event 0 --> <!-- for: The adventurers learn to pick locks -->
   - **Go to the agent:** tell Marihisha that you will help. <!-- talk 8721 #50: Sure, I'll help. --> <!-- for: The adventurers learn to pick locks | You break the agent out | You let him out in secret | You kill him -->
     1. **Talk to the agent in the cage.** Start by asking him how he got there. <!-- talk 9009 #30: How did someone like you get thrown in here? --> <!-- picture: quests/an-unlikely-unlocking/cage = An elf in a black hood sits in an iron cage on the grass --> <!-- at: people/cowled-elf -->
        - **Persuade him to teach the adventurers:** this takes Charisma 10. Tell Marihisha about it afterwards. <!-- for: The adventurers learn to pick locks --> <!-- talk 9009 #32: Charisma 10 --> <!-- talk 8721 #54: you did it! -->
        - **Break him out:** you need Strength 10 to force the bars open. <!-- for: You break the agent out --> <!-- talk 9009 #32: Strength 10 -->
        - **Let him out in secret:** pick the lock of the cage and talk to him. <!-- for: You let him out in secret --> <!-- D: talk 9009 #62 to #65, the way with the picked lock -->
        - **Kill him:** choose "Deliver a killing blow to the Black Moth agent". <!-- for: You kill him --> <!-- talk 9009 #32: [Deliver a killing blow to the Black Moth agent.] -->
2. **Talk to Marihisha once more.** He only pays you the last 250 Diyuul when you talk to him again. <!-- talk 8721 #46: Take this payment with my heartfelt thanks! --> <!-- page: 250 Diyuul --> <!-- for: The adventurers learn to pick locks --> <!-- picture: none -->

## If something goes wrong

- **The quest failed at the cage:** <!-- lost --> the quest fails if you force the bars open, let the agent out in secret or kill him. <!-- page: The quest fails. --> You only complete it if the adventurers learn to pick locks. <!-- talk 8721 #62: triggerQuestEvent An Unlikely Unlocking event 0 -->
- **Marihisha, the agent or one of the other two is dead:** you can't start the quest anymore, and it fails if you are already on it. <!-- quest: needs Marihisha BeforeQuest, DuringQuest --> <!-- quest: needs Cowled Elf BeforeQuest, DuringQuest --> <!-- quest: needs Bahkini BeforeQuest, DuringQuest --> <!-- quest: needs Utashgu BeforeQuest, DuringQuest -->

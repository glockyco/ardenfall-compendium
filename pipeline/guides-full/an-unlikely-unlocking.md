# An Unlikely Unlocking

Three would-be adventurers have locked up a Black Moth agent because he won't teach them how to pick locks. They ask you to settle it. <!-- talk 8721 #3: Captured a Black Moth agent and locked him up to force him to teach us how to pick locks! -->

## At a glance

- Quest giver: Marihisha in Adventurer's Camp <!-- page: Marihisha --> <!-- page: Adventurer's Camp -->
- Good to have: Charisma 10, Thievery 20 or Strength 10 <!-- talk 9009 #32: Charisma 10 --> <!-- talk 8721 #50: Thievery 20 --> <!-- talk 9009 #32: Strength 10 -->

## Endings

- **The adventurers learn to pick locks**
  - Needs: Charisma 10 or Thievery 20 <!-- talk 9009 #32: Charisma 10 --> <!-- talk 8721 #50: Thievery 20 -->
  - You get: 550 Diyuul and 100 XP, then another 250 Diyuul and 50 XP when you talk to Marihisha again <!-- G: played in 0.8.3.22 --> <!-- page: 550 Diyuul --> <!-- page: 100 XP --> <!-- page: 250 Diyuul --> <!-- page: 50 XP -->
- **You break the agent out**
  - Needs: Strength 10 <!-- talk 9009 #32: Strength 10 -->
  - You get: 300 Diyuul and 50 XP, and the quest fails <!-- G: played in 0.8.3.22 --> <!-- page: 300 Diyuul --> <!-- page: 50 XP -->
- **You kill him**
  - You get: 10 XP for the kill, and the quest fails <!-- G: played in 0.8.3.22 --> <!-- talk 9009 #45: kill Cowled Elf player --> <!-- page: Cowled Elf dies. --> <!-- page: The quest fails. -->

After the quest, the agent is gone for good, no matter how it ends. <!-- page: Cowled Elf is gone for good. -->

## Way

1. **Talk to Marihisha in Adventurer's Camp.** He asks you to change the agent's mind. <!-- talk 8721 #51: please go speak with the Black Moth agent -->
   - **Offer to teach them yourself:** with Thievery 20, you can teach the adventurers to pick locks, which completes the quest at once. <!-- G: played in 0.8.3.22 --> <!-- talk 8721 #50: Thievery 20 --> <!-- talk 8721 #62: triggerQuestEvent An Unlikely Unlocking event 0 --> <!-- for: The adventurers learn to pick locks -->
   - **Go to the agent:** tell Marihisha that you will help. <!-- talk 8721 #50: Sure, I'll help. --> <!-- for: The adventurers learn to pick locks | You break the agent out | You kill him -->
     1. **Talk to the agent in the cage.** Start by asking him how he got there. <!-- talk 9009 #30: How did someone like you get thrown in here? --> <!-- picture: quests/an-unlikely-unlocking/cage = An elf in a black hood sits in an iron cage on the grass --> <!-- at: people/cowled-elf -->
        - **Persuade him to teach the adventurers:** this takes Charisma 10. Tell Marihisha about it afterwards. <!-- G: played in 0.8.3.22 --> <!-- for: The adventurers learn to pick locks --> <!-- talk 9009 #32: Charisma 10 --> <!-- talk 8721 #54: you did it! -->
        - **Break him out:** you need Strength 10 to force the bars open. <!-- G: played in 0.8.3.22 --> <!-- for: You break the agent out --> <!-- talk 9009 #32: Strength 10 -->
        - **Kill him:** choose "Deliver a killing blow to the Black Moth agent". <!-- for: You kill him --> <!-- talk 9009 #32: [Deliver a killing blow to the Black Moth agent.] -->
2. **Talk to Marihisha once more.** He thanks you and pays you another 250 Diyuul. <!-- G: played in 0.8.3.22 --> <!-- talk 8721 #46: Take this payment with my heartfelt thanks! --> <!-- page: 250 Diyuul --> <!-- for: The adventurers learn to pick locks --> <!-- picture: none -->

## If something goes wrong

- **The quest failed at the cage:** <!-- lost --> the quest fails if you force the bars open or kill the agent. <!-- page: The quest fails. --> You only complete it if the adventurers learn to pick locks. <!-- talk 8721 #62: triggerQuestEvent An Unlikely Unlocking event 0 -->
- **You opened the cage with a lockpick, and nothing happened:** <!-- bug --> the agent stays in the open cage, and the quest goes on as before. Talk to him and choose what happens to him. <!-- G: played in 0.8.3.22 --> <!-- C: the quest looks for the door BlackMothDoor through a link that the game reports as deleted, so OnUnlockNode never hears of the lock -->
- **Marihisha, the agent or one of the other two is dead:** you can't start the quest anymore, and it fails if you are already on it. <!-- quest: needs Marihisha BeforeQuest, DuringQuest --> <!-- quest: needs Cowled Elf BeforeQuest, DuringQuest --> <!-- quest: needs Bahkini BeforeQuest, DuringQuest --> <!-- quest: needs Utashgu BeforeQuest, DuringQuest -->

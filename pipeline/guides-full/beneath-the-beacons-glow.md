# Beneath the Beacon's Glow

<!-- name: Ogobi = creatures/red-ogobi -->

Khosh, the keeper of the Beacon in Akaga, needs you to find two parts and repair it. Metalsmith Sagyo wants you to destroy the Beacon instead, and you can only do one of the two. <!-- quest: objective 1.2 Find replacement Lantern Mechanism --> <!-- quest: objective 1.8 Find replacement Lens --> <!-- page: You can start "Dying Light" during this quest, but you can only complete one of the two. -->

## At a glance

- Starts with: Khosh qul Zesh at the Beacon in Akaga, 6:00 to midnight <!-- person Khosh qul Zesh: 6:00 to 0:00 -->
- Rules out: "Dying Light", "Between The Lines" and "Plates Left Bare" <!-- rule #92: setQuestState Dying Light failed --> <!-- page: After this you can't start "Between The Lines" anymore. --> <!-- page: After this you can't start "Plates Left Bare" anymore. -->

**You get:** 400 Diyuul, 250 XP, +30 reputation with the Empire and +50 reputation with Khosh qul Zesh. <!-- page: 400 Diyuul --> <!-- page: 250 XP --> <!-- page: +30 reputation --> <!-- page: +50 reputation with Khosh qul Zesh -->

**Permanent changes**

- Yoichi's prices fall by 20% once you have talked to him again after the quest. <!-- page: Yoichi Shuncho's prices fall by 20% once you've talked to him again. -->
- The prices of Sagyo, both fishmongers and the fisherman rise by about 6%. <!-- page: The prices of Metalsmith Sagyo, Fishmonger Yungi, the Fisherman and Fishmonger Payana rise by about 6%. -->
- Artisan Ayarva no longer sells to you, but she still repairs your things. <!-- page: Artisan Ayarva no longer trades with you. --> <!-- talk 6c83 #25: questState Beneath the Beacon's Glow is succeeded --> <!-- talk 6c83 #26: My wares are not given lightly. --> <!-- talk 6c83 #4: repair speaker -->
- On the roads you can meet a Sazziad Nobleman who trades with you. <!-- page: On the roads you can meet a Sazziad Nobleman who trades with you. -->

## Way

1. **Talk to Khosh.** He is at the Beacon from 6:00 to midnight. Tell him that the Beacon seems dim. <!-- talk 4569 #0: The Beacon seems a bit dim. (((questState Beneath the Beacon's Glow is unstarted and --> <!-- person Khosh qul Zesh: 6:00 to 0:00 --> He sends you to Yoichi in the general store to ask about the parts, but you can skip this and get the parts right away. <!-- quest: objective 1.3 Go to the general store and inquire about the Beacon parts (optional) --> If you do go to the store, Sagyo stops you on the way and offers you "Dying Light". <!-- rule of "Dying Light" #37: questObjective Beneath the Beacon's Glow phase 1 objective 3 --> <!-- rule of "Dying Light" #39: triggerQuestEvent Dying Light event 4 -->
2. **Get the Beacon Lantern Mechanism.** It is in a crate next to a dead courier, under the bridge southeast of the Tsubaki Hold of Administrative Enforcement. <!-- near -71, 35, -766: Crate, Unlocked Very Easy, Beacon Lantern Mechanism (1) --> <!-- near -68, 36, -768: Sazziad Courier, no lock, Courier's Journal (1) --> You will run into Ogobi there. <!-- D: spawners of Red Ogobi under the bridge -->
3. **Get the Beacon Lens.** You find the lens in the Beast Breaker Camp, north of Akaga. <!-- near 40, 41, -681: Beacon Lens, owned by nobody --> <!-- talk 4569 #82: [Show Lens] I found this at a Beast Breaker camp north of here. -->
4. **Put both parts into the Beacon.** **No way back:** after this you can't complete "Dying Light" anymore. <!-- rule #92: setQuestState Dying Light failed --> Both parts have to be installed at the top of the tower. <!-- page: Repair the Beacon's Lantern Mechanism --> <!-- page: Repair the Beacon's Lens --> <!-- D: the lantern at 97, 75, -1121 --> <!-- at: step Repair the Beacon's Lens -->
5. **Go back to Khosh.** Tell him that you've repaired the Beacon, and he pays you. <!-- talk 4569 #9: I've repaired the Lantern Mechanism. -->

## If something goes wrong

- **You found the parts before you met Khosh:** show them to him, and he sends you up the tower right away. <!-- D: talk 4569, first offer with both parts -->
- **You don't want to give up "Plates Left Bare":** complete it before you install the lens in the Beacon. <!-- rule #4: setQuestVariable Beneath the Beacon's Glow Global_BeaconFixed Set True -->
- **Khosh is dead:** you can't start or complete the quest anymore. <!-- quest: needs Khosh qul Zesh BeforeQuest, DuringQuest -->

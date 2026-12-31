# Beneath the Beacon's Glow

<!-- name: Ogobi = creatures/red-ogobi -->

The Beacon of Akaga is broken. Find two parts for its keeper Khosh and repair it. <!-- quest: objective 1.2 Find replacement Lantern Mechanism --> <!-- quest: objective 1.8 Find replacement Lens -->

## At a glance

- Quest giver: Khosh qul Zesh at the Beacon in Akaga, 6:00 to midnight <!-- person Khosh qul Zesh: 6:00 to midnight -->
- Locks you out of: "Dying Light", "Between The Lines" and "Plates Left Bare" <!-- rule #9: setQuestState Dying Light failed --> <!-- page: After this you can't start "Between The Lines" anymore. --> <!-- page: After this you can't start "Plates Left Bare" anymore. -->

**You get:** 400 Diyuul, 250 XP, +30 reputation with the Empire, +5 with Akaga and +50 reputation with Khosh qul Zesh. <!-- G: played in 0.8.3.22 --> <!-- page: 400 Diyuul --> <!-- page: 250 XP --> <!-- page: +30 reputation --> <!-- page: +5 reputation with Akaga --> <!-- page: +50 reputation with Khosh qul Zesh -->

**After the quest**

- Yoichi's prices fall by 20% once you have talked to him again after the quest. <!-- G: played in 0.8.3.22 --> <!-- page: Yoichi Shuncho's prices fall by 20% once you've talked to him again. -->
- Sagyo, both fishmongers and the fisherman raise their prices by up to 5%. <!-- G: Sagyo by 2.1 to 2.7% with Charisma 8 in 0.8.3.22, the others not measured --> <!-- page: The prices of Metalsmith Sagyo, Fishmonger Yungi, the Fisherman and Fishmonger Payana rise by up to 5%. -->
- Artisan Ayarva no longer sells to you, but she still repairs your things. <!-- G: she refused to sell and offered to repair in 0.8.3.22 --> <!-- page: Artisan Ayarva no longer trades with you. --> <!-- talk 6c83 #25: questState Beneath the Beacon's Glow is succeeded --> <!-- talk 6c83 #26: My wares are not given lightly. --> <!-- talk 6c83 #4: repair speaker -->
- Kiyasodan Osoga sells you the house near Akaga for 8,000 Diyuul, even if your reputation with Akaga is low. <!-- G: played in 0.8.3.22 --> <!-- talk e6a8 #40: questVariable Beneath the Beacon's Glow Global_BeaconFixed is True --> <!-- talk e6a8 #45: changeMoney player -8000 -->
- The green fog near Akaga's pier disappears. <!-- D: the fog sheet off the pier in the files, off when Global_BeaconFixed is True -->
- On the roads you can meet a Sazziad Nobleman who trades with you. <!-- page: On the roads you can meet a Sazziad Nobleman who trades with you. -->

## Way

1. **Talk to Khosh.** He is at the Beacon from 6:00 to midnight. Tell him that the Beacon seems dim. <!-- talk 4569 #0: The Beacon seems a bit dim. (((questState Beneath the Beacon's Glow is unstarted and --> <!-- person Khosh qul Zesh: 6:00 to midnight --> He sends you to Yoichi in the general store to ask about the parts, but you can skip this and get the parts right away. <!-- G: played in 0.8.3.22 --> <!-- quest: objective 1.3 Go to the general store and inquire about the Beacon parts (optional) --> If you do go to the store, Sagyo stops you on the way and offers you "Dying Light". <!-- G: played in 0.8.3.22 --> <!-- rule of "Dying Light" #36: questObjective Beneath the Beacon's Glow phase 1 objective 3 --> <!-- rule of "Dying Light" #38: triggerQuestEvent Dying Light event 4 -->
2. **Get the Beacon Lantern Mechanism.** <!-- gets: beacon-lantern-mechanism | couriers-journal --> It is in a crate next to a dead courier, by the water below the bridge southeast of the Tsubaki Hold of Administrative Enforcement. <!-- G: both lie on the shore beside the bridge in 0.8.3.22 --> <!-- near -71, 35, -766: Crate, Unlocked Very Easy, Beacon Lantern Mechanism (1) --> <!-- near -68, 36, -768: Sazziad Courier, no lock, Courier's Journal (1) --> You will run into Ogobi there. <!-- D: spawners of Red Ogobi under the bridge -->
3. **Get the Beacon Lens.** <!-- gets: beacon-lens --> You find the lens in the Beast Breaker Camp, north of Akaga. <!-- G: played in 0.8.3.22 --> <!-- near 40, 41, -681: Beacon Lens, owned by nobody --> <!-- talk 4569 #82: [Show Lens] I found this at a Beast Breaker camp north of here. -->
4. **Put both parts into the Beacon.** Install them at the top of the tower. <!-- G: played in 0.8.3.22 --> <!-- page: Repair the Beacon's Lantern Mechanism --> <!-- page: Repair the Beacon's Lens --> <!-- D: the lantern at 97, 75, -1121 --> **Point of no return:** after this you can't complete "Dying Light" anymore, and you can't start "Between The Lines" or "Plates Left Bare". <!-- rule #9: setQuestState Dying Light failed --> <!-- page: After this you can't start "Between The Lines" anymore. --> <!-- page: After this you can't start "Plates Left Bare" anymore. --> <!-- at: step Repair the Beacon's Lens -->
5. **Go back to Khosh.** Tell him that you've repaired the Beacon, and he pays you. <!-- G: played in 0.8.3.22 --> <!-- talk 4569 #9: I've repaired the Lantern Mechanism. -->

## If something goes wrong

- **You found the parts before you met Khosh:** show them to him, and he sends you up the tower right away. <!-- G: played in 0.8.3.22 --> <!-- D: talk 4569, first offer with both parts -->
- **You don't want to give up "Plates Left Bare":** start it before you install the lens in the Beacon. You can complete it afterwards. <!-- rule #5: setQuestVariable Beneath the Beacon's Glow Global_BeaconFixed Set True --> <!-- talk 6385 #1: questVariable Beneath the Beacon's Glow Global_BeaconFixed is True --> As a Nayyar Elf (Sand Elf) you can only complete one of the two, because you first have to destroy the Beacon in "Dying Light". <!-- talk 6385 #5: a Nayyar Elf (Sand Elf) character --> <!-- talk 6385 #7: questVariable Beneath the Beacon's Glow Global_BeaconExploded is True -->
- **Khosh is dead:** you can't start or complete the quest anymore. <!-- quest: needs Khosh qul Zesh BeforeQuest, DuringQuest -->

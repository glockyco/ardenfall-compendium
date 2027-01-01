# Festival of the Wandering Wind

<!-- name: holy water = items/ishgana-holy-water -->

<!-- name: Water = none -->

Water the Ori Tree for the ceremony at the festival in Ishgana. <!-- talk 422e.9170 #1: the Ori Tree must drink of blessed water -->

## At a glance

- Quest giver: Chief Renhai, at the end of "A Breath of Fresh Air" <!-- page: Get to the step "When you are ready, return to Renhai to begin the events" of the quest "A Breath of Fresh Air" first. -->

**You get:** 50 XP, and food, drinks and a charm from the guests. <!-- page: 50 XP --> <!-- page: Rasaki Koji (3) -->

## Way

1. **Talk to Tama at the Ori Tree.** <!-- gets: ishgana-holy-water --> She gives you holy water. <!-- G: played in 0.8.3.22 --> <!-- talk 422e.9170 #2: giveItem player Ishgana Holy Water 1 --> The quest starts automatically when you tell Renhai that you are ready at the end of "A Breath of Fresh Air". <!-- rule #33: setQuestState Festival of the Wandering Wind started --> <!-- at: people/shrinemaiden-tama -->
2. **Water the tree.** Pour the water the way Tama tells you to. If you just pour it on the roots, she gets angry with you. <!-- G: played in 0.8.3.22 --> <!-- talk 6267 #2: *Just pour the water on the roots.* --> <!-- D: talk 6267 #12, her anger --> <!-- at: people/shrinemaiden-tama -->
3. **Tell Renhai to begin.** <!-- G: played in 0.8.3.22 --> <!-- talk 422e.4203 #19: triggerQuestEvent Festival of the Wandering Wind -->
4. **Collect your gifts before you go.** <!-- D: State_Festival is only on until the end -->
   - Hunter Ninsei: Prepared Itsaru Meat (3) and Tsanma (3) <!-- G: played in 0.8.3.22 --> <!-- page: Hunter Ninsei gives you Prepared Itsaru Meat (3) and Tsanma (3). -->
   - one of the guests: Rasaki Koji (3) <!-- page: Yurtkeeper Nori, Mechanist Shunisa, Watcher Tetsuya, Flyer Mochihiro or Tillmaster Motoshi can give you Rasaki Koji (3). -->
   - Weaver Ume: Wish Charm, if you asked her for banners <!-- G: played in 0.8.3.22 --> <!-- page: Weaver Ume gives you Wish Charm if you've done the step "Enlist the help of Ume to weave some banners" of the quest "A Breath of Fresh Air". -->
5. **Tell Renhai that you are done.** This ends the festival. <!-- G: played in 0.8.3.22 --> If you try to leave the area before that, the game asks whether you want to end it. <!-- talk 422e.4203 #29: triggerQuestEvent Festival of the Wandering Wind event 0 --> <!-- rule #10: Are you sure you want to end the festival? -->

## If something goes wrong

- **The festival is suddenly over:** it ends early if someone gets hurt there. <!-- rule #101: setGraphVariable endedEarly Set True --> <!-- I: that any injured guest is enough -->
- **Renhai is dead:** you can't complete the quest anymore. <!-- quest: needs Chief Renhai DuringQuest -->

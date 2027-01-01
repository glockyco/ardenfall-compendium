# The game hangs when your fourth hit kills the Giant Creature

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-creature-fourth -->
<!-- picture: creatures/giant-creature -->
<!-- search: giant creature ogobi cutscene scene stuck freeze frozen hang hangs softlock menu bisawa pass beam -->

Your fourth hit on the Giant Creature starts a scene. <!-- rule of "Between a rock and a hard place" #28: graphVariable hitsOnOgobi is 4 --> If that hit also kills it, the scene never ends. You can't move or open the menu anymore. <!-- G: played in 0.8.3.22, still the same 80 s after the hit -->

## What to do

Save before you attack it, and use a weak weapon, so that it survives four hits. It has 300 health. <!-- G: played in 0.8.3.22, four hits with a mace took 65 health and the scene ended --> If the game already hangs, close it with Alt+F4 and load your save. <!-- I: players closed the Demo like this, and no key that I tried opened the menu -->

## How to see it

Hit the Giant Creature three times, and kill it with the fourth hit. In my test, I had lowered its health before that hit. <!-- G: played in 0.8.3.22, a script set its health to 1 after the third hit --> If the first hit kills it, no scene starts and you can walk on. <!-- G: played in 0.8.3.22 -->

## Cause

The game counts the hits, but doesn't ask whether the creature is still alive before it starts the scene. <!-- D: the rules of the quest "Between a rock and a hard place", hitsOnOgobi --> The scene probably waits for the creature to move. <!-- I: the creature lies dead in the picture -->

## On other pages

- quests/between-a-rock-and-a-hard-place: If your fourth hit kills the Giant Creature, the game hangs. Save before, and attack it with a weak weapon. <!-- G: played in 0.8.3.22 -->

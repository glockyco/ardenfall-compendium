# You get an extra rope at the Anchor Point

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-rope -->
<!-- picture: items/yanaki-hair-rope -->
<!-- search: rope ropes anchor climb duplicate double -->

The game has one Anchor Point, on a cliff south of the Wazumo Ruin. <!-- D: things, the only pre_puzzle_rope-teleporter is at -468, 60, -484, and the ruin at -492, -413 --> When you tie your Yanaki Hair Rope to it, you keep the rope and get another one. <!-- G: played in 0.8.3.22, one rope before and two after --> This works only once. <!-- C: the conversation sets hasUnlocked and then only offers to climb -->

## What to do

You don't have to do anything. Climbing works as usual. <!-- G: played in 0.8.3.22, from y 60 to 44 -->

## How to see it

Look at the number of ropes in your inventory before and after you tie one to the Anchor Point. <!-- G: played in 0.8.3.22 -->

## Cause

The Anchor Point gives you a rope where it should take one. <!-- D: talk 93225b07 #14, AddItemListNode with an amount of 1 and no step that takes the rope -->

## On other pages

- items/yanaki-hair-rope: When you tie a rope to the Anchor Point south of the Wazumo Ruin, you keep it and get another one. Climbing works as usual. <!-- G: played in 0.8.3.22 -->

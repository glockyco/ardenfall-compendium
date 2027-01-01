# Attack speed does nothing for bows

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-bow-speed -->
<!-- picture: items/wind-carved-shortbow -->
<!-- search: bow bows shortbow longbow attack speed quickblade quickdraw fleetstring potion faster -->
<!-- name: Quickdraw Wind Carved Shortbow = items/wind-carved-shortbow -->
<!-- name: Fleetstring Kumiho Shortbow = items/kumiho-shortbow -->

The Quickdraw Wind Carved Shortbow and the Fleetstring Kumiho Shortbow promise a higher attack speed, but they don't shoot faster than any other bow. <!-- G: played in 0.8.3.22, 1.37 s for each shot with every bow --> The Potion of Attack Speed doesn't help with a bow either. <!-- G: played in 0.8.3.22 with the Old Shortbow and the Potion of Standard Attack Speed -->

## What to do

Choose a bow for its damage or another enchantment, and keep the potion for melee weapons. <!-- G: played in 0.8.3.22, the Rusted Dagger attacked 44 instead of 34 times in 15 s with the potion -->

## How to see it

Hold the attack button until the bow is ready, shoot, and repeat this for 15 seconds. You get one shot each 1.37 seconds, with or without more attack speed. <!-- G: played in 0.8.3.22 at 60 frames per second with four shortbows, one of them also with the potion -->

## Cause

The game can ignore the speed of a weapon while you aim. That is switched on for shortbows and longbows. <!-- D: files, enableItemSpeedMultiplier is 0 for hsh_shortbow and hsh_longbow --> <!-- C: AimingHandStateHandler then uses a speed of 1 -->

## On other pages

- items/wind-carved-shortbow: The Quickdraw Wind Carved Shortbow shoots no faster than the others. Choose a bow for its damage or another enchantment. <!-- G: played in 0.8.3.22 -->
- items/kumiho-shortbow: The Fleetstring Kumiho Shortbow shoots no faster than the others. Choose a bow for its damage or another enchantment. <!-- G: played in 0.8.3.22 -->
- items/potion-of-attack-speed: The potion doesn't make you shoot faster with a bow. Use it with melee weapons. <!-- G: played in 0.8.3.22 -->
- game-mechanics#bows: More attack speed doesn't make you shoot faster with a bow. Choose a bow for its damage or another enchantment. <!-- G: played in 0.8.3.22 -->

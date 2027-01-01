# Daggers don't stun unaware enemies

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-dagger -->
<!-- picture: items/rusted-dagger -->
<!-- search: dagger daggers stun stealth sneak unaware assassinate backstab hidden -->

The tutorial about daggers says that they stun unaware enemies. <!-- D: tutorial_dagger, "they stun unaware enemies, giving the chance to do additional damage" --> They don't, neither with quick nor with heavy attacks. <!-- G: played in 0.8.3.22, no stun in 20 quick and 10 heavy attacks from hiding --> You still deal more damage to an enemy who hasn't noticed you. <!-- G: played in 0.8.3.22, about 8 instead of 4.5 damage -->

## What to do

Parry an attack to stun an enemy. <!-- D: the text of Game Mechanics about blocking -->

## How to see it

Crouch behind an enemy who hasn't noticed you and hit it with a dagger. In 30 attacks with the Rusted Dagger, the enemy was never stunned. <!-- G: played in 0.8.3.22 -->

## Cause

The chance to stun an unaware enemy is set to 0% for every dagger. <!-- D: files, stealthStunChance is 0 for all melee weapons --> <!-- C: MeleeItem.DamageCharacter reads it after a sneak attack -->

## On other pages

- game-mechanics#daggers-stun: The tutorial says that daggers stun unaware enemies, but they don't. Parry an attack to stun an enemy. <!-- G: played in 0.8.3.22 -->

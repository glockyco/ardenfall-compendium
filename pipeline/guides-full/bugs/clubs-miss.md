# Clubs miss with almost every quick attack

<!-- seen: 0.8.3.22 -->
<!-- again: play club-close-quick, club-close-heavy, club-far -->
<!-- picture: items/yan-herder-club -->
<!-- search: club clubs mace hammer miss misses hit -->

Quick attacks with the Yan Herder Club and the Club of Yanaki's Brawn almost never hit, not even when the enemy is right in front of you. <!-- G: played in 0.8.3.22, 4 hits in 88 quick attacks from 0.5 m --> Enemies with a club have the same problem. <!-- G: played in 0.8.3.22, a Yan Herder and a Master of the Herd hit with 2 of 53 quick attacks -->

## What to do

Use heavy attacks, and stand as close to the enemy as you can. <!-- G: played in 0.8.3.22, 40 hits in 40 heavy attacks from 0.5 m -->

## How to see it

Hit an enemy who stands still. From half a meter away, only 4 of 88 quick attacks hit, but all 40 heavy attacks did. <!-- G: played in 0.8.3.22 with both clubs against an Outlaw who stood still --> From 1.7 m away, the Yan Herder Club missed with all 40 quick and all 20 heavy attacks. <!-- G: played in 0.8.3.22 -->

## Cause

The game checks for hits along a line on the weapon. The line of both clubs has no length and lies in your hand. <!-- D: files, damagePositioning of both clubs --> In a test with the line of a greatsword, the Yan Herder Club hit with 38 of 39 quick attacks. <!-- G: played in 0.8.3.22 with the line changed -->

## On other pages

- items/yan-herder-club: Quick attacks with this club almost never hit. Use heavy attacks, and stand as close to the enemy as you can. <!-- G: played in 0.8.3.22 -->
- items/club-of-yanakis-brawn: Quick attacks with this club almost never hit. Use heavy attacks, and stand as close to the enemy as you can. <!-- G: played in 0.8.3.22 -->
- game-mechanics#clubs-miss: Quick attacks with a club almost never hit, not even when the enemy is right in front of you. Use heavy attacks, and stand as close as you can. <!-- G: played in 0.8.3.22 -->

# Stolen items disappear after most jails

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-jail -->
<!-- picture: people/war-hand -->
<!-- search: stolen stealing theft jail prison guard bounty lockbox confiscated confiscation lost gone -->

When you go to jail, the guards take your stolen items. <!-- talk 22c6 #14: We will be taking your {Stolen Goods} as well. --> In Akaga, you can steal them back from the Confiscation Lockbox next to the jail. <!-- G: played in 0.8.3.22, a stolen cup was in the box --> After the jails of Bisawa, Ishgana and the Tsubaki Hold, that box is empty and your stolen items are gone for good. <!-- G: played in 0.8.3.22 in all three. In Ishgana, the play only handed over the cup as the game does after an arrest -->

## What to do

Before you go to jail or pay your bounty, put your stolen items into a chest, such as the Public Storage Chest in Bisawa, Akaga or Ishgana. <!-- D: the text of Game Mechanics about the three chests --> What you put into a chest stays in it. <!-- D: the text of Game Mechanics, containers don't refill -->

## How to see it

Steal an item, get a bounty and go to jail. Then open the Confiscation Lockbox next to the jail. <!-- G: played in 0.8.3.22 -->

## Cause

Each region names the box for its stolen items. <!-- C: CrimeRegionPrisonLocation.containerReference --> The jails of Bisawa, Ishgana and the Tsubaki Hold have no box that exists, so the game has nowhere to put them. <!-- D: crimeRegions, stolenGoods is set for Akaga only -->

## On other pages

- game-mechanics#stolen: Everywhere but in Akaga, the lockbox stays empty and your stolen items are gone for good. Put them into a chest before you go to jail or pay your bounty. <!-- G: played in 0.8.3.22 -->

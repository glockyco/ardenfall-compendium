# Magic Fence Kai-eja doesn't keep her word about prices

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-kai-eja -->
<!-- picture: people/magic-fence-kai-eja -->
<!-- search: kai-eja fence price prices discount sell disenchanted -->

One choice in "Disenchanted" changes the prices of Magic Fence Kai-eja, but not in the way that she says. <!-- G: played in 0.8.3.22 -->

- **Show what happens** <!-- folded --> If you warn her about Eman, she says: "From now on, you'll find my prices kinder than most." <!-- talk 9011 #27: From now on, you'll find my prices kinder than most. --> She then asks the same as before for her goods and pays you 20% less for yours. <!-- G: played in 0.8.3.22, 7 goods at the same price, and 42 instead of 52 Diyuul for the Crimson Marrow Greataxe -->

## What to do

After that choice, sell your items to somebody else. Gekki buys stolen ones too. <!-- I: no other merchant has this discount -->

## How to see it

Compare what Kai-eja asks and pays for the same items before and after that choice. <!-- G: played in 0.8.3.22 --> How much she likes you changes her prices too. <!-- D: the text of Game Mechanics about prices -->

## Cause

Her discount should lower what you pay, but the trade window takes it off what she pays you. <!-- C: InventoryTradeUI.CalculateItemValue passes the opposite direction to ShopInstance.CalculateDiscountedPrice, and "Outlaw's Gratitude" has the type Sale -->

## On other pages

none

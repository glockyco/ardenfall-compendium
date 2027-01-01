# Two merchants promise discounts that never come

<!-- seen: 0.8.3.22 -->
<!-- again: play bug-shono, bug-takiji -->
<!-- picture: people/trader-shono -->
<!-- search: shono takiji discount price prices merchant cheaper -->

In "Where the Wind Blows" and "Cart before the Yanaki", a merchant can promise you lower prices, but the prices stay the same. <!-- G: played in 0.8.3.22 -->

- **Show who** <!-- folded --> Trader Shono promises them after you bring Ninsei home: "From this day on, you will find my prices kinder than most." <!-- talk 8963db17.5573 #85: From this day on, you will find my prices kinder than most. --> Takiji promises you "a few good discounts" if you waive his fee. <!-- talk 6959 #15: A few good discounts on my wares -->

## What to do

none

## How to see it

Compare the prices of the merchant before and after the promise. <!-- G: played in 0.8.3.22, 13 goods of Shono and 26 of Takiji cost the same --> The merchant also likes you more or less after a quest, which changes the prices a little. <!-- D: the text of Game Mechanics about prices -->

## Cause

A shop only gives the discounts that stand in its own list. The lists of these two shops don't have the promised ones. <!-- C: ShopInstance.IsDiscountValid --> <!-- D: shops shop_ishgana_general and shop_crags_magic-shop -->

## On other pages

none

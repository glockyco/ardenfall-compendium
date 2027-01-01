---
name: site-text
description: Write or revise text on the Ardenfall website, such as a guide, a page of a place, a heading, a description or a sentence that the pipeline words. Use before drafting it.
---

# Text on the website

Write like a player who knows the game and keeps a good fan wiki, such as UESP: whole, connected sentences that name who does what and what follows from it. Rows, table cells and descriptions can be phrases. Read `skill://user-text` too where it is available.

## Leave out

- What a reader already sees in a picture, a pin or a heading, and lists of what a page contains.
- How the page works, how it was made, and how a fact was found or tested. Evidence goes into `rules-sources.md` or a source comment.
- Advice about strength, such as "at level 1 it kills you in two hits" or "come back when you are stronger". Players find that out for themselves, and nobody here can judge how a fight feels. The level, health and damage of a creature stand on its page as numbers.
- Verdicts such as "easiest", "best" or "toughest", and advice that nobody can act on. "Gekki pays twice as much as Hiamo for armor" stays, "buy little and sell what you find" goes.
- Hearsay, such as "some players report". Test it or drop it.
- Jokes, drama and selling.

## Sound like a person

Say each sentence aloud as if to someone who plays beside you. If you wouldn't say it that way, write it again. These patterns give a text away as generated:

| Pattern                                | Instead of                                                                            | Write                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A thing acts like a person             | Your inventory names them.                                                            | Hover over an icon in your inventory to see its name.                          |
| It tells how the game calculates       | Every person adds up four numbers. The result decides what they ask for their goods.  | Merchants charge less if they like you.                                        |
| A heading needs the text above it      | The result, Clothes that change it                                                    | Clothes                                                                        |
| An introduction repeats the rows below | If you're suddenly slow, you either carry too much or your Stamina ran out.           | What the rows don't say, such as where the game shows the effects.             |
| Nobody does anything                   | Walking toward Akaga brings up the end screen.                                        | Walk toward Akaga to see the end screen.                                       |
| A neat contrast                        | It helps most against enemies that hit often but not hard.                            | It helps most against many weak hits.                                          |
| A word explains itself                 | Heavy Armor makes heavy armor protect you better.                                     | Heavy Armor increases the protection of heavy armor.                           |
| A grand frame                          | However much you wear, at least 25% of the damage always gets through.                | You always take at least 25% of the damage, no matter how much armor you wear. |
| A label says the logic                 | Rules out, Comes after, Starts with                                                   | What a player can do or get: Locks you out of, Unlocked by, Quest giver.       |
| A statistic                            | In stock on 12% of days                                                               | 12% chance to be in stock                                                      |
| What isn't comes first                 | Not there until you've done "Light the Lamp".                                         | Appears once you have lit the lamp.                                            |
| A name fills a gap in a sentence       | Show Near the start of the game on the map                                            | Map: near the start of the game                                                |
| Words point at what comes later        | 5% chance in all of them together                                                     | 5% chance to find one here                                                     |
| The journal's words for a step         | once you complete "Talk to Renhai to begin the festivities"                           | once the festival has started                                                  |
| Half a sentence as a fact              | Light Armor 15 with less, it gives half the armor                                     | Light Armor 15. Below that, it gives half its armor.                           |
| Several words for one thing            | Needs skill, Skill, No requirement, No skill needed                                   | One label and one value everywhere: Needs, No skill.                           |
| A sentence announces the next one      | The book tells of two fogs. The fog of the battle cleared. One morning, it came back. | The fog cleared after the battle, but one morning it came back.                |
| Scraps of a quotation as decoration    | The fog came back, "slow and delicate".                                               | The whole sentence as a quotation, or your own words.                          |
| A vague rest                           | You can restore it with potions, food and a few other things.                         | Nothing, when the ways to heal stand right below.                              |

An introduction earns its place with something a player can use and doesn't find below it. Otherwise leave it out.

## Word it plainly

| Instead of                                                      | Write                                                            |
| --------------------------------------------------------------- | ---------------------------------------------------------------- |
| This ending works without Yogek.                                | You don't need Yogek for this ending.                            |
| Once you have unblocked it                                      | After you unblock it                                             |
| It lies in the first cave. The whole set takes 3 off every hit. | The set is in the first cave and reduces every hit by 3 damage.  |
| It gives up.                                                    | It stops chasing you once you are more than 20 m away.           |
| How to get 200 Diyuul from Iago (heading)                       | Iago's reward                                                    |
| What raises it (heading)                                        | Reputation gains                                                 |
| Healing, armor, crime and trade (below "Game Mechanics")        | Nothing. A description for search engines gives the first facts. |

- Only the steps of a walkthrough are commands in a heading.
- Only "About" says "I", because its reader wants to know who makes the site. Elsewhere, write "This may be on purpose" instead of "I don't know whether this is on purpose".
- Don't begin every page with the same frame, such as "X wants Y".

## Use one word for one thing

Call a thing what the game shows on the screen, or else what most players say. When players say another word, add it to `meant` in [`search.ts`](../../../site/src/lib/full/search.ts).

- A merchant sells, and a shop is the place. Merchants ask for Diyuul, and only quotes say "gold".
- Reputation is with a faction. You steal what is lying around and pickpocket a person.
- You say a reply and get an answer. You complete a quest.
- A dungeon is an interior with a fight. Any other is an interior.
- Things are at places, never at "spots". `atPlace` gives a place its article and its "in", "at" or "on".
- A lock is "Locked (Hard)", and a second sentence says what else opens it: "The Mill Key opens it too."
- "Stealing" is taking, and opening the lock of someone is "a crime". Only the red tag says "Theft".
- "Midnight" is never "0:00". Someone who stays in one place needs no hours.
- A person "likes you", and a faction has a "reputation". People "give you" something, and quests have a "reward".
- A half is "half" and not "50%".
- The site is "fan-made", never "unofficial". Those who make the game are "Spellcast Studios" or "the developers", never "the studio".

Numbers from 1,000 take a comma, and a count stands behind the name, as in "Lockpick (5)". Rows say "+25%", "12 s" and "3 m", and sentences "for 12 seconds". Chances are whole percentages: "under 1%" in a row and "less than a 1% chance" in a sentence. Numbers about the full game come from the studio's press kit.

## Read the page as a player

Each sentence can be right and the page still wrong. Read it from top to bottom and check:

- What holds for a whole part stands once above it.
- "Always", "never" and "only" stand beside no condition and no chance.
- Joined rows say of how many something is true, such as theft.
- A chance counts how often someone is there at all, or a sentence says both.
- People who share a name are told apart, such as by who starts the quest.
- What a person does for a player, and what a quest takes away again, stands on that person's page.
- A heading promises what stands below it.
- A place in a sentence goes through `atPlace`, because its name can begin with "North of".

## Let someone else read it

Whoever wrote a sentence no longer notices that it sounds generated. So every new or changed text gets a second reader before it is merged, also a label, a button, a description for search engines and a sentence that is filled in on many pages.

1. Take the finished text from the built pages, as a player sees it, with every kind of value filled in. A sentence that reads well with one name can fail with the next. `bun run --cwd site patterns <build> <earlier build>` prints each sentence pattern that the earlier build didn't have, with its number of pages and an example.
2. Give it to a fresh agent as a strict copy editor. It gets the text, its page and this skill, but not the reasons for the change.
3. Rewrite whatever it stumbles over. When a pattern comes up that this skill doesn't name, add it here, and let the check of the built pages ([`sense.ts`](../../../site/scripts/sense.ts)) find it if a script can.

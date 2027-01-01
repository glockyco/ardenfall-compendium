---
name: guide-text
description: Write or correct a walkthrough of a quest or an achievement, a question about the lore or a known bug, for the Ardenfall website, in `pipeline/guides-full`. Covers the form of the files, their settings and the source behind each sentence.
---

# Walkthroughs

Read [`site-text`](../site-text/SKILL.md) for how the sentences have to read.

## Write about a quest

A written text about a quest is a Markdown file with the address of the quest as its name. The texts lie in `pipeline/guides-full`. `pipeline/src/guides/parse.ts` knows the headings and lists that a text may have, and stops at everything else.

The introduction says who asks for what, and stops there. The list of quests shows it to readers who haven't started the quest, so it gives away no turn, choice or outcome. Those stand in the endings, in the points that lead to them and in folds. The page shows the headings and sentences of all steps from the start, so they say what to do and never how the quest ends, whom it is looking for or that a choice costs something. Turn such a cost into an instruction, such as "buy from her before you go back". What a quest locks a player out of stands below "At a glance", because they need it before they decide.

Points below a step are ways of which one is enough, or branches of a decision when they lead to endings. Name a branch after what the player does, such as "Warn him", and never after its ending, because a reader can open the choices of a step without the endings. What follows from a branch stands in the table of the endings or in a fold below the branch, which waits for the endings too. When a reply ends the quest for good, a problem with `<!-- lost -->` names it, because the list of quests leads there. Comments also set what the text doesn't say:

- `<!-- for: Ending | Ending -->` names the endings of a step or a branch. The steps after it belong to the same ones.
- `<!-- optional -->` marks a step that a player can leave out, and `<!-- folded -->` a point that only some readers need. It stays closed.
- `<!-- id: mill -->` gives a step, an ending or a fold its own address on the page.
- `<!-- picture: people/old-ada -->` chooses the picture, and `none` leaves it out. Otherwise a step has the picture of the first page that its title names. `quests/<address>/<name>` is a picture of its own in the folder `photos/quests`. Say behind `=` what it shows when the text doesn't.
- `<!-- gets: goat-horn -->` stands in the step or branch where a player gets a quest item, by the address of its page. That page shows the step with its picture and its spot, under the words "How to get it". A bar stands between several items. The publication stops when no step gets a quest item that a player can get.
- `<!-- at: people/old-ada -->` chooses the spot on the map, and `<!-- at: step Find the goose -->` takes it from a task of the journal. `<!-- at: -30,2,5 -->` is a spot that someone measured. `<!-- path: -30,5 -12,8 -->` draws a way that is hard to find.
- `<!-- banner: places/mill -->` on a line of its own chooses the picture at the top, where the quest's own one shows a later step.
- `<!-- name: Mill = places/mill -->` on a line of its own says which page a name means in this text, and `none` that it means no page. `none` also lets a text say the name of something that isn't published. Names of pages become links by themselves (`pipeline/src/guides/names.ts`), and one that several pages share stops the publication until the text says which.

Behind each sentence stands a comment with a place in the export and what stands there, such as `<!-- talk 7755 #1: Aim 30 -->`. `pipeline/src/guides/sources.ts` lists the kinds of places. The value is a part of one line, in the words of the pages where they have some. `publish.ts` compares them, and stops with the file, the line and what the export says instead. Read the sentence again, correct it if it is wrong, and then edit the value. What the build can't look up begins with a letter: D for the export, C for the code of the game, G for a test in the game with its version, such as `<!-- G: played in 0.8.3.22 -->`, so that `game:compare` can say after an update what to play again, T for one in the Demo of 2025, which has to be repeated in the full game, and I for what is only inferred.

The build also stops when the page of the quest has a reward, a loss or a lasting change on which no `page:` of the text rests, because a text that leaves one out hides what an ending costs.

`bun run pipeline/src/guides.ts <snapshot folder> <plays folder> <guides folder>` checks the texts without publishing. It also lists the sources with a letter, which a person has to look up again after an update.

## Write about a faction

`factions/<address>.md` says in a few sentences who they are and what they want. The last sentence of the first line stands on their tile, so it has to set them apart from the others.

People in this game contradict each other on purpose. Before you state something as a fact, search all conversations and books for others who say something about it. State it when several say so and nobody contradicts them. Otherwise name who claims it, such as "Officer Ajashi says that ...", or leave it out.

## Write about a place

`places/<address>.md` tells somebody who stands before a place or reads its name what it is, how to get in or up, who or what is there and why a player goes there, in two to four sentences. They begin the page. The line below the title already says where the place is, so they don't repeat it, but it names no passage and no lock, so say it when a place is reached through another one. Names of pages become links as in a walkthrough.

- Leave out what the lists and the map of the page show, and every sentence that would fit another place too. A place about which nothing is worth saying gets no file.
- Name a quest that needs the place, but not how it can end, and not what the quest asks the player to find out or to find.
- A hidden room, a trick or an ambush is a surprise. Leave it out, or put it below the sentences as `- **Spoiler: a secret in this cave** <!-- folded --> ...`. The title only says that there is something.
- When only one person in the game says something, such as that a machine shoots, name that person.
- Vary how the texts begin. A reader who opens several places notices a pattern at once.
- Open the picture of the place before you describe how it looks, and compare the direction of a thing with the spots in the export.
- What only the Demo or nobody has shown goes into `TASKS.md` with its spot and the question, so that the next session in the game answers it.

## Write about the first hour

`start/first-hour.md` leads a new player from the beach to Bisawa, in the form of a walkthrough without endings. The places that its introduction names link to it. It names what is worth taking and where, and leaves the quests to their own walkthroughs. A hidden place or a surprise is no step, because its heading and its pin would give it away. It stands in a folded point that begins with "Spoiler:" and names nothing of it.

## Write about the floating islands

`islands/floating-islands.md` says how to get up to the islands in the sky. Its first paragraph opens the page, and the others stand below "The way down". Each step has the name of one island, such as "Floating island south of Westford", and `at:` the spot where the way begins. Add a step only once somebody has taken that way in the full game, because the page lists every other island below "We don't know yet how to get up to these islands."

## Sort the words and the enchantments

The game puts neither into groups, so `words/list.md` and `enchantments/list.md` in the guides of the full game do. A point with others below it is the heading of a group, and `<!-- id: loud -->` gives it an address of its own. The publication stops when the game has a word or an enchantment that stands in no group, or the list one that the game lost.

A word can have a line of the game behind its name, which the page puts into quotation marks. It has to be the whole value of its `talk` or `page` comment, and a second comment names the page of whoever says it. For a word that the game explains twice, `<!-- word Reinuku: ... -->` picks the meaning.

## Write a question about the lore

Each file in `lore` asks one question that several people or books of the game answer differently, such as "Where does the fog come from?". Leave out a question that a quest settles. The quotations carry the page. A heading or a sentence of ours that sums them up claims more than the speakers do, so add one only when a reader can't follow without it.

- A voice is a heading that links to the page of a person or a book, a few words on who they are, and one quotation with its source. A sentence below the quotation says what a reader has to know besides.
- `---` begins a new exchange. Two voices without it between them stand side by side, so they have to speak about the same thing.
- `[...]` marks a cut. Read the whole answer before you cut, because the sentence that you leave out can hold the doubt, the irony or the fact that changes its meaning. Another word between brackets is ours and explains a name, and what someone does while they speak stands between underscores.
- `<!-- during: quests/lost-goose -->` behind a quotation names the quest or the place where it is heard, when the page of the person doesn't hold it.
- `## From the developers` quotes a public post of Spellcast Studios. The build can't compare it with its source. Never quote players.
- Any other heading is a fold for what a quest reveals, with `<!-- after: The Lost Goose -->` below it. Word it as a question that gives no answer away.
- `<!-- picture: places/westford -->` is the picture at the head, and `<!-- focus: 40 -->` the height of the part in view, from 0 to 100. The title covers the lower left, so choose a picture whose subject stands above or beside it, and look at it on a phone, a tablet and wide screens.
- `<!-- shown: places/westford, words#word-honka -->` names the pages that lead to the question. Those of the people and books in it do so by themselves.
- `list.md` sorts the questions and names books that belong together. The publication stops when it lacks a question.

## Write the lore of a page

Each file in `lore-pages` tells the lore of one page that exists, which its first line names with `<!-- page: places/ishgana -->`. A subject has its lore on its own page, so never make a second page for it. `##` begins a section of paragraphs, quotations and posts of the developers. A quotation names its speaker with `by:`. "Read more" lists books that a player can get.

A subject without a page, such as spirits, gets one at `/lore/spirits` from `spirits.md`. Instead of `page:`, its file names a `picture:`, also one of the gallery such as `gallery/lake-at-night`, and, as a question does, `focus:`, `search:` and the pages in `shown:` that lead to it. The text above its first section opens the page, and its first sentence stands in lists and in the search. Give a subject a page only when it fills one without repeating others. Otherwise, it is a section of the page where a player meets it.

In `lore/overview.md` and in these files, write what a player would tell a friend, with one fact in each sentence. Show a difference between two sources only when it says something about the world. One line that nothing else in the game supports, such as a fourth clan that only Kenza names, makes readers doubt the page and teaches them nothing. Leave it out, and note it in a `D:` comment.

## Write about a known bug

Each file in `bugs` is one bug on `/known-bugs`, and its name is the address there. `list.md` gives the order: first what costs a player something for good, then what doesn't work at all, then what gives less than it promises, and last what helps the player.

- Add a bug only once somebody has seen it in the running game. `<!-- seen: 0.8.3.22 -->` is the last version in which that happened, and a `G:` comment with the same version has to prove it. After an update, leave the number as it is until somebody has seen the bug again, because the page then says that nobody has tried it in the new version.
- The title says what a player notices. What gives a quest away stands in one folded point, whose words end the sentence before it as a link, such as `- **Show what happens** <!-- folded --> ...`.
- "What to do", "How to see it", "Cause" and "On other pages" are required. Write `none` below the first when nothing helps, and below the last when no other page needs a note. For a bug that helps the player, say that nothing needs to be done, and never how to profit from it. Say so when the bug may be on purpose.
- `- items/broken-oar: ...` below "On other pages" is the note for the page of an item or a place, and `- game-mechanics#oars: ...` or `- quests/lost-goose#find-the-goose: ...` for a part of the rules or a step of a walkthrough. It stands there alone, so it says what happens and what helps. Don't write it into the page too, because it goes away once the bug is fixed.
- `<!-- again: play oar -->` names what to play again after an update, or `<!-- again: watch OarItem -->` what has to change for it. `bun run game:compare` lists both. `picture:` is the page whose picture stands beside the bug, and `search:` holds other words that players use for it.
- Once the bug is gone, add `<!-- fixed: 0.8.4.0 -->`. The notes disappear, and the page lists it below "Fixed" until the next version. Then the publication asks you to remove the file.

A problem of a walkthrough that comes from a bug of the game gets `<!-- bug -->`, and the page shows "Known bug" before its text.

## Word the steps of quests elsewhere

Merchants, people and things come once a player has done something in a quest. Pages say what has happened in the world, such as "once you have repaired the Beacon", because nobody remembers the names in the journal. `moments/list.md` has these words. A point's bold text is what a player says, in a form that fits behind "once", and each `<!-- moment: ... -->` is a clause of the journal for which it stands. The pages add the name of the quest. The publication stops for a clause without words and for one that no page needs anymore. Name no ending and nobody whom the quest hides.

People also answer by what a player has done in a quest. The game keeps that under a name such as `FreedGoose`, and `<!-- deed: FreedGoose in the quest "Lost Goose" -->` gives it the words of a point, in a form that fits behind "if" too. These answers wait below "During and after quests", so the words may name what an ending brings. Two names that a reader can't tell apart get one point with both, as in `LitBefore or LitAfter`. Follow the name to the step that sets it before you word it. The publication stops for a deed without words as well.

## Write about an achievement

The texts about achievements lie in the folder `achievements` of the guides, in the same form and with the same sources. Without that folder the site has no page about them.

- `list.md` is the only file. It holds all of them below `## Achievements`. Each point has the name on Steam, one short sentence that says what to do, and two settings: `<!-- key: GOOSE_FOUND -->` is the key by which the game gives it, and `<!-- in: quests/lost-goose#home -->` the page and the part that explain it. Further sentences hold what else a player has to know, and a bar stands between two pages, such as two endings that give the same achievement.
- Every achievement stands below a point that is the heading of its group.
- `<!-- secret -->` marks one that gives away how a quest can end. The site shows it below its quest, once a reader asks for it. Mark every one that Steam hides, and also one that Steam shows although it tells an ending.
- `<!-- lost -->` marks one that a quest can make impossible, which another sentence then says. The list of quests names it among what a player can lose.
- The names of achievements become links in these texts. In a text about a quest they don't, because many are plain words, so write `<!-- name: Thief achievement = achievements/thief -->` there.

After a publication, `bun run --cwd site achievements <Steam app> <documents>` takes the icons from Steam. It stops when Steam has other achievements than the list, or hides one that isn't marked as secret. Before the release, Steam names the achievements of the full game to nobody. Then give the file `appcache/stats/UserGameStatsSchema_1154960.bin` from the folder of Steam as a third argument, which holds them once somebody has started the game. The rules of the quest "achivements" can hold more keys than Steam, such as those of the Demo, and nobody gets an achievement for those.

# Tasks

## 1. Separate the two sites

- [x] 1.1 Tag the live state, give the Demo's site the branch `demo`, and let its checks and its deployment follow that branch.
- [x] 1.2 Refuse a deployment of the Demo's documents from `main`.

## 2. Site

- [ ] 2.1 List every page, text and test that exists for the Demo alone or asks which game it describes, and decide for each whether it goes or gets a text for the full game.
- [ ] 2.2 Build the site from the documents of the full game, and look at each kind of page at 390, 768 and 1280 px.
- [ ] 2.3 Remove the Demo guide, the texts for the Demo and `isDemo`.
- [ ] 2.4 Write Game Mechanics for the full game, each rule checked there.
- [ ] 2.5 Move the tests to the full site or to invented documents. Checks on GitHub pass.

## 3. Pipeline and controller

- [ ] 3.1 Remove the Demo's reader, build, accepted findings, plays, walkthroughs, photo lists and `scripts/compare-demo.sh`.
- [ ] 3.2 Play again in the full game what only a play of the Demo proved, or leave it out.

## 4. Mod

- [ ] 4.1 Remove the mod for the Demo and its tests, and the split that only served two games. An export of the accepted build has the same content as before.

## 5. Deployment and guides

- [ ] 5.1 Remove the check for traces and everything else that only protected the full game from the public.
- [ ] 5.2 Correct the README, the guides and the skills, and search for "Demo" in what is left.

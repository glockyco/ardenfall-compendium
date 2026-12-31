# Tasks

## 1. Without a new export

- [x] 1.1 `SwitchReader` counts a row or a talking object whose touchable part a switch takes away. `PresenceTests` covers the rule.
- [x] 1.2 `UsableComponents` lists the types that a player can use or hit, and `UnreadComponentCheck` reports any other. `UsableComponentTests` covers both, and `scripts/test-mod.sh` passes for both games.

- [x] 1.3 The publisher writes `things.json` for the Demo with a verdict for each item, container, plant, door, vine, lift, seat, station, zone and object that opens a text. `things.test.ts` covers one that is shown, one that holds nothing, one that isn't there, one without a known way and a zone of a class that nobody knows.
- [x] 1.4 `compare.ts` stops the build at an open thing without a mark, a page or a decision, and at a decision that nothing uses. A test in `site/tests/things.test.ts` covers each.
- [x] 1.5 Decide about each open thing of the Demo in `site/scripts/things.ts`.

## 2. The next export

The Demo gets no further export, because its site only gets corrections on the branch `demo`. The tasks that needed one are gone: its switches and counts, the play record of the Moon Kissed Entryway and the decisions about its new open things. These need `things` in the export. Until then the list lacks what no reader of the mod reads: stove doors, training dummies, campfires, hanging frost sacks, the sign and half of the objects that open a text.

- [x] 2.1 Report a switch of a known type that changes no row although its object holds something usable. A test in `mod-tests` covers a switch with a chest and one with only a model.
- [x] 2.2 Add `things` to the contract, the mod and `SnapshotMembers`, generate the contract again, and test the entry of a component with a row and of one without.
- [x] 2.3 Export the full game. `problems.json` names only types that someone has to decide about, `switches.json` has the switches whose object holds something usable, and `things.json` names the stoves, the training dummies, the hanging sacks and the signposts.
- [ ] 2.4 Decide about what the full game places and nobody has judged yet: the washing basin that makes clean, the piles of rocks that a blow removes, and the signs that carry a name such as "Skull of Haste".

## 3. The verdicts with that export

- [ ] 3.1 For the full game, `thingsOf` starts from `things` of the export, so that a component without a row is in the list too, and takes the reason of its class from there.
- [ ] 3.2 Write the list for the full game, and decide about its open things.
- [x] 3.3 Describe `things` in `mod/AGENTS.md`.

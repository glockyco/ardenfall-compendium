# Tasks

## 1. Without a new export

- [x] 1.1 `SwitchReader` counts a row or a talking object whose touchable part a switch takes away. `PresenceTests` covers the rule.
- [x] 1.2 `UsableComponents` lists the types that a player can use or hit, and `UnreadComponentCheck` reports any other. `UsableComponentTests` covers both, and `scripts/test-mod.sh` passes for both games.

- [x] 1.3 The publisher writes `things.json` for the Demo with a verdict for each item, container, plant, door, vine, lift, seat, station, zone and object that opens a text. `things.test.ts` covers one that is shown, one that holds nothing, one that isn't there, one without a known way and a zone of a class that nobody knows.
- [x] 1.4 `compare.ts` stops the build at an open thing without a mark, a page or a decision, and at a decision that nothing uses. A test in `site/tests/things.test.ts` covers each.
- [x] 1.5 Decide about each open thing of the Demo in `site/scripts/things.ts`.

## 2. The next export

These need `things` in the export. Until then the list lacks what no reader of the mod reads: stove doors, training dummies, campfires, hanging frost sacks, the sign and half of the objects that open a text.

- [ ] 2.1 Report a switch of a known type that changes no row although its object holds something usable. A test in `mod-tests` covers a switch with a chest and one with only a model.
- [ ] 2.2 Add `things` to the contract, the mod and `SnapshotMembers`, generate the contract again, and test the entry of a component with a row and of one without.
- [ ] 2.3 Export the Demo. `switches.json` has the hours of the Moon Kissed Entryway and the quest switches of the jellyfish and the player's boat, `problems.json` names only types that someone has to decide about, and `things.json` has the counts of the audit of 28 December for each class.
- [ ] 2.4 Delete the play record of the Entryway, which this export expires. The page of the Bubbledew Cavern still says 20:00 to 4:00.

## 3. The verdicts with that export

- [ ] 3.1 `thingsOf` starts from `things` of the export, so that a component without a row is in the list too, and takes the reason of its class from there.
- [ ] 3.2 Write the list for the full game too, and decide about its open things.
- [ ] 3.3 Decide about each new open thing of the Demo, and correct the pages for which a player needs it.
- [ ] 3.4 Describe `things` in `mod/AGENTS.md`.

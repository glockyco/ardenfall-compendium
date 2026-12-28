# Tasks

## 1. Without a new export

- [x] 1.1 `SwitchReader` counts a row or a talking object whose touchable part a switch takes away. `PresenceTests` covers the rule.
- [x] 1.2 `UsableComponents` lists the types that a player can use or hit, and `UnreadComponentCheck` reports any other. `UsableComponentTests` covers both, and `scripts/test-mod.sh` passes for both games.

## 2. The next export

- [ ] 2.1 Report a switch of a known type that changes no row although its object holds something usable. A test in `mod-tests` covers a switch with a chest and one with only a model.
- [ ] 2.2 Add `things` to the contract, the mod and `SnapshotMembers`, generate the contract again, and test the entry of a component with a row and of one without.
- [ ] 2.3 Export the Demo. `switches.json` has the hours of the Moon Kissed Entryway and the quest switches of the jellyfish and the player's boat, `problems.json` names only types that someone has to decide about, and `things.json` has the counts of the audit of 28 December for each class.
- [ ] 2.4 Delete the play record of the Entryway, which this export expires. The page of the Bubbledew Cavern still says 20:00 to 4:00.

## 3. The verdicts

- [ ] 3.1 The publisher gives each entry its verdict, prints the counts and the unknown entries, and stops at a class without a decision. Tests with invented rows cover all four cases.
- [ ] 3.2 `compareExports` lists new unknown entries. A test in `update/compare.test.ts` covers one that is new, one that is known and one that is on the site.
- [ ] 3.3 Decide about each unknown entry of the Demo, and correct the pages for which a player needs it.
- [ ] 3.4 Describe `things` in `mod/AGENTS.md` and the report in `pipeline/AGENTS.md`.

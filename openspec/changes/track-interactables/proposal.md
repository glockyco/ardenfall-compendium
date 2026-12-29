# Proposal

## Why

A player asks what else there is to find, and the site can't answer for everything. It never named the room behind the Moon Kissed Entryway, two potions beside a chest or the sparks that raise a jump, although the files of the game hold all three. Nobody noticed, because a publication only reports about the kinds that it already knows.

After this change, every export lists each thing that a player can use, hit or walk into, and every publication says of each one whether the site shows it, why it doesn't, or that nobody knows yet.

## What changes

For a player, the pages gain what the list finds. The first of it is the hours of the Moon Kissed Entryway.

In the code:

- **Switches.** `SwitchReader` finds a row or a talking object whose touchable part a switch takes away. A door lies above the part with its picture and its colliders, so the reader lost the switch of the Entryway without a report. A switch of a known type that still changes no row is reported when its object holds something that a player can use.
- **Types.** `UsableComponents` lists every type that a player can use or hit, beside the lists for types that place something, watch the player or switch objects. Each type is read or left out with a reason, and the export reports one that neither list names.
- **Things.** The export gets a member `things` with one entry for each component whose type stands in one of these lists: its id, game class, object name, position, whether it is there at the start, and the rows that a reader made of it.
- **Verdicts.** The publisher gives each entry one verdict: "on the site", "left out because ..." or "unknown". It takes the reason from the class or from the calculation of what a player can reach. It prints a count for each class and each reason, and every unknown entry with its position. It stops at a class for which nobody has decided.
- **Updates.** The comparison of two exports lists the entries that are new and unknown.

## Out of scope

- Things that exist only while someone plays, such as dropped items and summoned creatures.
- Prefabs that no scene holds.
- New pages or marks. The list says what is missing, and a person decides whether a player needs it.

## Decisions

- **The reasons stand in the mod, beside the types.** The lists for placing, watching and switching types already work this way, and the compiler checks the names. A second list in the pipeline would have to follow it by hand.
- **`things` holds what `LeftOut` names too.** Leaving a class out says nothing about its number. A class with one harmless object today can have forty tomorrow, one of them with a reward.
- **An entry names its rows instead of repeating their values.** What a chest holds stays in `containers`. The publisher then takes the verdict of that row, which `places.coverage` already has.
- **A type that no scene has held stays out of both lists.** The Demo has no bed for the player and no ladder. The export reports the first one, and then someone decides with an example at hand.
- **A sign to use is no exception.** `InteractableSign` has one object in the Demo, behind an invisible wall, and does nothing by itself. It stays out of the lists too, so the next export reports it. Whoever reads the Skull of Haste decides then.
- **The full game uses the same lists.** What only that game has goes into the `AddOwn` parts, as for the other lists.

## Open questions

- Whether the switches that the reader now finds change a page. In the files of the Demo the rule adds the Moon Kissed Entryway, the jellyfish of the Bubbledew Cavern and the player's boat, and nothing else. The next export shows it: `switches.json` then has a row for the Entryway from 20:00 to 4:00, and its play record expires.
- How many entries the full game has. The first export with `things` shows whether the file needs a shorter form.

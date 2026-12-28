# Decide what can be reached

`evidence.ts` computes it once for a build. Every class is a `Reach` with its reason, and `byClass` makes a reader handle all three:

- Reachable: a chain of facts leads to it from a new character.
- Unavailable: every way to it is cut, and something named does it, such as a wall, an area that ends the game, a lock without a key or a quest that the game never creates.
- Unconfirmed: everything else. This is the default, so a new kind of door, check or area can't make something reachable by itself. `READINGS` in `checks.ts` sorts the kinds of checks, and one that isn't there counts as unread.

The ground and the chain are one calculation, because a door opens ground and the ground gives a key:

- `playable.ts` grows the ground. The mesh proves that someone can walk somewhere. It doesn't know jumps, drops, swimming or lifts, so ground without a link is no proof of a cut. It ends in the same way at a ledge, a fence and a wall, so a short gap is no proof of a jump either. The export tests such gaps with the player's body (`crossings`), and only a clear one or a play record is proof. What a player looks at counts from its colliders (`touchAreas`), because its own position can lie far away from them. Only what a player could get to without a wall, an area or a closed door, and not with it, counts as cut off by it.
- `areas.ts` puts each door that can be closed on the mesh, which runs through all of them. `Evidence.doorsBefore` names those on the easiest way to a spot, and every page that shows a thing says what they ask for (`behindDoors`). The export has no walls, so a thing that an arm reaches from both sides belongs to the home of its owners, or else to the closest ground. Look at the things near a door after a change there.
- `chain.ts` holds the rules by which one thing leads to another: who sells an item, what a step of a quest sets, what a recipe takes. `needs.ts` says what each check takes. `figures.ts` and `holders.ts` say who stands where and who holds which conversation. `moves.ts` says whom a quest moves, and whom it puts somewhere before a new game begins. The pages are built from the same two, so add a new way there and nowhere else.
- `solver.ts` follows the rules until nothing new appears, first with everything that we can't read counted as failed, then as passed. What holds only the second time is unconfirmed.

To teach it something new, write it as a `Need`. Use `unread` with a sentence for the reader when the export can't tell, and `cut` with the id of the row only when nothing else could lead there. Ask for the class of anything with `World.marksOf(need)`.

The calculation follows only that things can happen, each on its own. It doesn't see that a choice rules out another one, that an item is used up, or that a check asks for several of a thing.

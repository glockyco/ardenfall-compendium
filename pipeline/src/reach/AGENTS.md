# Decide what can be reached

`evidence.ts` computes it once for a build. Every class is a `Reach` with its reason, and `byClass` makes a reader handle both:

- Reachable: a chain of facts leads to it from a new character. All ground is open that nothing named closes.
- Unavailable: something named closes every way to it, such as a row of invisible walls, an area that ends the game, a part of the world that the build leaves out, a lock without a key or a quest that the game never creates. The same holds for an item without a source, a thing that is switched off and that nothing switches on, and a check for something that never happens.

A check that nobody can read passes, because a gap in the export says nothing about the game. `READINGS` in `checks.ts` sorts the kinds of checks, and one that isn't there counts as unread. The Demo is stricter and lets none of them pass.

Ground is open by default because the mesh doesn't know jumps, drops, swimming or lifts, so a doubt about it comes from this program and not from the game. The Demo keeps the older rule that only proven ground counts, because its live site stays as it is (`onlyProven` in `src/rules/game.ts`).

The ground and the chain are one calculation, because a door opens ground and the ground gives a key:

- `playable.ts` grows the ground. The mesh proves that someone can walk somewhere. It ends in the same way at a ledge, a fence and a wall, so a short gap is no proof of a jump. The export tests such gaps with the player's body (`crossings`), and only a clear one or a play record is proof. Pages still need to know what is proven: it says which doors are on the way, how high above it something lies (`hintOf`) and which way is the easiest. What a player looks at counts from its colliders (`touchAreas`), because its own position can lie far away from them. Only what a player could get to without a wall, an area or a closed door, and not with it, counts as cut off by it.
- `closed.ts` finds the ground that the developers have closed. A row of walls closes an area when the walls, together with slopes that nobody walks up, lie between it and the proven ground. An opening that a player walks through opens it, and levitation, a glitch or a jump that nobody tried doesn't. A wall that only stands beside a ledge or a cliff closes nothing. A key, a quest, height, water or a puzzle is no such wall. Never name an area by hand: the next export can open or close it, and `update.ts` then lists it with everything in it.
- `areas.ts` puts each door that can be closed on the mesh, which runs through all of them. `Evidence.doorsBefore` names those on the easiest way to a spot, and every page that shows a thing says what they ask for (`behindDoors`). The export has no walls, so a thing that an arm reaches from both sides belongs to the home of its owners, or else to the closest ground. Look at the things near a door after a change there.
- `chain.ts` holds the rules by which one thing leads to another: who sells an item, what a step of a quest sets, what a recipe takes. `needs.ts` says what each check takes. `figures.ts` and `holders.ts` say who stands where and who holds which conversation. `moves.ts` says whom a quest moves, and whom it puts somewhere before a new game begins. The pages are built from the same two, so add a new way there and nowhere else.
- `solver.ts` follows the rules until nothing new appears, once for each `Reading`: with proven ground, with open ground where every check passes that nobody can read, and once more for what lies behind the things that close it.

To teach it something new, write it as a `Need`. Use `unread` with the reason when the export can't tell, and `cut` when nothing brings it about, with the id of the row that closes it. Ask whether a page may show something with `World.isShown(need)`.

The calculation follows only that things can happen, each on its own. It doesn't see that a choice rules out another one, that an item is used up, or that a check asks for several of a thing.

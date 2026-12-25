import type { Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Figure } from "./figures.ts";
import { rowKey } from "./keys.ts";
import { fact, type Need } from "./solver.ts";

/** Who or what holds a conversation, and what it takes to get there. */
export interface Holder {
  readonly need: Need;
  readonly position: Position;
  /** Null for an object. */
  readonly figure: Figure | null;
  /** The name of an object. */
  readonly name: string | null;
}

/** The holders by the id of the conversation. The game still has conversations that nobody holds. */
export function holdersOf(
  { snapshot }: LoadedSnapshot,
  figures: readonly Figure[],
  spot: (position: Position) => Need,
): Map<string, Holder[]> {
  const holders = new Map<string, Holder[]>();
  const add = (dialogueId: string, holder: Holder): void => {
    const known = holders.get(dialogueId);
    if (known === undefined) holders.set(dialogueId, [holder]);
    else known.push(holder);
  };
  const object = (id: string, name: string | null, position: Position, need: Need): void =>
    add(id, { need, position, figure: null, name });

  const people = Map.groupBy(figures, ({ origin }) =>
    origin.kind === "person" ? origin.id : null,
  );
  for (const figure of figures) {
    for (const id of figure.dialogues)
      add(id, { need: fact(figure.key), position: figure.position, figure, name: null });
  }
  for (const quest of snapshot.quests) {
    for (const { dialogues, people: members, places } of quest.objects) {
      for (const { id } of dialogues) {
        // Whom a quest keeps to itself talks about no other quest there.
        const holding = members
          .flatMap((person) => people.get(person.id) ?? [])
          .filter(
            ({ origin }) =>
              origin.kind !== "person" || origin.keptBy === null || origin.keptBy === quest,
          );
        for (const figure of holding)
          add(id, { need: fact(figure.key), position: figure.position, figure, name: null });
        if (members.length > 0) continue;
        for (const { position } of places)
          if (position !== null) object(id, null, position, spot(position));
      }
    }
  }
  for (const locked of [...snapshot.doors, ...snapshot.containers]) {
    const { id, name, position, lock } = locked;
    if (lock?.dialogue == null) continue;
    const kind = "portal" in locked ? "door" : "container";
    object(lock.dialogue.id, name, position, fact(rowKey(kind, id)));
  }
  for (const { id, speakers } of snapshot.dialogues) {
    for (const { objectId, objectName, position } of speakers)
      object(id, objectName, position, fact(rowKey("speaker", objectId)));
  }
  return holders;
}

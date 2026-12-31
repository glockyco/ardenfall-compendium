import type { Kind, Position } from "../../../contract/generated/snapshot.ts";

// The names of the facts. Each is written in one place, so a rule and whoever asks for it can't differ.

/** What an object of a scene can stand for. A speaker is an object that holds a conversation. */
export type SceneKind = Kind | "speaker";

export const rowKey = (kind: SceneKind, id: string) => `${kind} ${id} is there`;
export const personKey = (id: string) => `person ${id} can be met`;
export const itemKey = (id: string) => `item ${id}`;
export const recipeKey = (id: string) => `recipe ${id} is known`;
export const questKey = (id: string, state: "started" | "succeeded" | "failed") =>
  `quest ${id} ${state}`;
/** A player belongs to a faction. */
export const memberKey = (id: string) => `member of ${id}`;
export const switchKey = (id: string) => `switch ${id} is set`;
export const unlockedKey = (kind: "dialogue" | "object", id: string) => `${kind} ${id} unlocks`;
export const shopKey = (id: string) => `shop ${id} is open`;
export const spotKey = ({ map, cell, x, y, z }: Position) =>
  `spot ${map.id} ${cell?.id} ${x} ${y} ${z}`;

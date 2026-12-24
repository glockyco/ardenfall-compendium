import type {
  Action,
  CharacterFacts,
  Check,
  Position,
  Quest,
  Ref,
  SpawnGroup,
} from "../../../contract/generated/snapshot.ts";
import type { Carried } from "../rules/contents.ts";
import { levelAt } from "../rules/levels.ts";
import { charactersOf, type Presence } from "../rules/spawns.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

/** Someone who can stand in one spot. The same person can have several of them. */
export interface Figure {
  /** The fact that a player meets them there. */
  readonly key: string;
  readonly origin:
    | {
        readonly kind: "person";
        readonly id: string;
        readonly broughtBy: Quest | null;
        /** A step of the quest moves them here from where they were. */
        readonly isMoved: boolean;
      }
    | {
        readonly kind: "spawner";
        readonly id: string;
        readonly gameClass: string;
        /** In game seconds. */
        readonly respawnTime: number | null;
        readonly respawns: readonly SpawnGroup[];
        /** Comes only once the first ones are dead. */
        readonly isLater: boolean;
      }
    | {
        readonly kind: "encounter";
        readonly id: string;
        readonly scene: number;
        readonly checks: readonly Check[];
      };
  readonly characterId: string;
  readonly facts: CharacterFacts;
  readonly position: Position;
  readonly level: number;
  readonly carries: Carried;
  readonly presence: Presence;
  readonly shop: Ref | null;
  readonly dialogues: readonly string[];
}

const ALWAYS: Presence = { chance: 1, least: 1, most: 1 };

export const sceneKey = (encounterId: string, scene: number) =>
  `scene ${scene} of encounter ${encounterId}`;

/** Everyone whom the export puts somewhere, whether or not a player ever gets there. */
export function figuresOf({ snapshot, rows, rules }: LoadedSnapshot): Figure[] {
  const figures: Figure[] = [];
  const brought = new Map<string, { quest: Quest; position: Position }[]>();
  for (const quest of snapshot.quests) {
    for (const { who, position } of quest.objects.flatMap(({ places }) => places)) {
      if (who?.ref?.kind !== "person" || position === null) continue;
      const known = brought.get(who.ref.id) ?? [];
      brought.set(who.ref.id, [...known, { quest, position }]);
    }
  }
  const moved = new Map<string, { quest: Quest; position: Position }[]>();
  for (const { quest, action } of movesOf(snapshot.quests)) {
    const target = quest.objects.find(({ number }) => number === action.questPart?.questObject);
    for (const { position, who } of target?.places ?? []) {
      if (position === null || who?.ref?.kind === "person") continue;
      for (const id of peopleIn(action.who, quest)) {
        const known = moved.get(id) ?? [];
        if (!known.some((one) => one.position === position))
          moved.set(id, [...known, { quest, position }]);
      }
    }
  }
  for (const { id, character, facts, position, carries } of snapshot.people) {
    const add = (at: Position, broughtBy: Quest | null, number: number, isMoved = false): void => {
      figures.push({
        key: `person ${id} at ${number}`,
        origin: { kind: "person", id, broughtBy, isMoved },
        characterId: character.id,
        facts,
        position: at,
        level: levelAt(rows, facts.level, at),
        carries: { items: carries },
        presence: ALWAYS,
        shop: facts.shop,
        dialogues: facts.dialogues.map((ref) => ref.id),
      });
    };
    add(position, null, 0);
    const others = brought.get(id) ?? [];
    for (const [at, one] of others.entries()) add(one.position, one.quest, at + 1);
    for (const [at, one] of (moved.get(id) ?? []).entries())
      add(one.position, one.quest, others.length + at + 1, true);
  }

  for (const spawner of snapshot.spawners) {
    const { id, gameClass, position, respawnTime, respawns, additions, carries } = spawner;
    const { first, later } = charactersOf(spawner);
    for (const [isLater, present] of [
      [false, first],
      [true, later],
    ] as const) {
      for (const [characterId, presence] of present) {
        const character = rows.character.get(characterId);
        if (character === undefined || presence.chance <= 0) continue;
        if (isLater && first.has(characterId)) continue;
        const { facts } = character;
        figures.push({
          key: `character ${characterId} at spawner ${id}`,
          origin: { kind: "spawner", id, gameClass, respawnTime, respawns, isLater },
          characterId,
          facts,
          position,
          level: levelAt(rows, spawner.level, position),
          carries: {
            items: carries ?? rules.carries(character, levelAt(rows, spawner.level, position)),
          },
          presence,
          shop: facts.shop,
          dialogues: [...facts.dialogues, ...(additions?.dialogues ?? [])].map((ref) => ref.id),
        });
      }
    }
  }

  for (const { id, position, level, nothingWeight, scenes } of snapshot.encounters) {
    const usual = scenes
      .filter(({ conditions }) => conditions.length === 0)
      .reduce((sum, { weight }) => sum + weight, nothingWeight);
    for (const [number, { weight, conditions: checks, characters }] of scenes.entries()) {
      const total = checks.length === 0 ? usual : usual + weight;
      if (total <= 0 || weight <= 0) continue;
      for (const [at, { character: ref, shop, dialogues, drawsItems }] of characters.entries()) {
        const character = rows.character.get(ref.id);
        if (character === undefined) continue;
        const { facts } = character;
        figures.push({
          key: `character ${at} in ${sceneKey(id, number)}`,
          origin: { kind: "encounter", id, scene: number, checks },
          characterId: ref.id,
          facts,
          position,
          level: levelAt(rows, level, position),
          carries: drawsItems
            ? { lists: facts.lootLists, always: facts.items }
            : { items: rules.carries(character, levelAt(rows, level, position)) },
          presence: { chance: weight / total, least: 1, most: 1 },
          shop: shop ?? facts.shop,
          dialogues: [...facts.dialogues, ...dialogues].map((one) => one.id),
        });
      }
    }
  }
  return figures;
}

/** The steps of the quests that move someone, with the node that they belong to. */
export function movesOf(
  quests: readonly Quest[],
): { readonly quest: Quest; readonly nodeId: number; readonly action: Action }[] {
  return quests.flatMap((quest) =>
    (quest.graph?.nodes ?? []).flatMap(({ id: nodeId, actions, replies }) =>
      [...actions, ...replies.flatMap((reply) => reply.actions)]
        .filter((action) => isMove(action) && action.who !== null && action.who.role !== "player")
        .map((action) => ({ quest, nodeId, action })),
    ),
  );
}

/** The people that a step is about. */
export function peopleIn(who: Action["who"], quest: Quest): string[] {
  if (who?.ref?.kind === "person") return [who.ref.id];
  const object = quest.objects.find(({ number }) => number === who?.questObject);
  return who === null ? [] : (object?.people ?? []).map(({ id }) => id);
}

/** Whether a step moves a character or a thing somewhere. */
export function isMove({ kind, value }: Action): boolean {
  return (kind === "teleport" || kind === "travel") && value !== "PreviousPoint";
}

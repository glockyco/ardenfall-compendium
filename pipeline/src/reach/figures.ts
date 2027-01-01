import type {
  AppliedEffect,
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
import { isReturn, movesOf, peopleIn, placementsOf } from "./moves.ts";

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
        /** The quest that keeps them here from the start of the game, where they do nothing else. */
        readonly keptBy: Quest | null;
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
  /** What they have from the start: the effects of the character and those that its spawner adds. */
  readonly effects: readonly AppliedEffect[];
  readonly carries: Carried;
  readonly presence: Presence;
  readonly shop: Ref | null;
  readonly dialogues: readonly string[];
}

const ALWAYS: Presence = { chance: 1, least: 1, most: 1 };

export const sceneKey = (encounterId: string, scene: number) =>
  `scene ${scene} of encounter ${encounterId}`;

/**
 * Adds the weapon that stands in for the fists. `CharacterBase.CreateState` puts it into the inventory beside the
 * rolled items, so the body holds it too. Outlaw Guard Acantzi had hers in the game.
 */
function withFists(carries: Carried, { fists }: CharacterFacts): Carried {
  if (fists === null) return carries;
  return "items" in carries
    ? { items: [...carries.items, { item: fists, count: 1, durability: null }] }
    : { ...carries, always: [...carries.always, { ref: fists, count: 1 }] };
}

/** Everyone whom the export puts somewhere, whether or not a player ever gets there. */
export function figuresOf(loaded: LoadedSnapshot): Figure[] {
  const { snapshot, rows } = loaded;
  const figures: Figure[] = [];
  const placements = placementsOf(loaded);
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
        const to = isReturn(placements.get(id), quest) ? brought : moved;
        const known = to.get(id) ?? [];
        if (!known.some((one) => one.position === position))
          to.set(id, [...known, { quest, position }]);
      }
    }
  }
  for (const { id, character, facts, position, carries } of snapshot.people) {
    const placement = placements.get(id);
    const add = (at: Position, broughtBy: Quest | null, number: number, isMoved = false): void => {
      const keptBy = number === 0 && placement?.isKept === true ? placement.quest : null;
      figures.push({
        key: `person ${id} at ${number}`,
        origin: { kind: "person", id, broughtBy, isMoved, keptBy },
        characterId: character.id,
        facts,
        position: at,
        level: levelAt(rows, facts.level, at),
        effects: facts.effects,
        carries: withFists({ items: carries }, facts),
        presence: ALWAYS,
        shop: keptBy === null ? facts.shop : null,
        dialogues: keptBy === null ? facts.dialogues.map((ref) => ref.id) : [],
      });
    };
    add(placement?.position ?? position, null, 0);
    const others = brought.get(id) ?? [];
    for (const [at, one] of others.entries()) add(one.position, one.quest, at + 1);
    for (const [at, one] of (moved.get(id) ?? []).entries())
      add(one.position, one.quest, others.length + at + 1, true);
  }

  for (const spawner of snapshot.spawners) {
    const { id, gameClass, position, respawnTime, respawns, additions, carries, drawsItems } =
      spawner;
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
          effects: [...facts.effects, ...(additions?.effects ?? [])],
          carries: withFists(
            drawsItems
              ? {
                  lists: [...facts.lootLists, ...(additions?.lootLists ?? [])],
                  always: [...facts.items, ...(additions?.items ?? [])],
                }
              : { items: carries ?? character.carries },
            facts,
          ),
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
          effects: facts.effects,
          carries: withFists(
            drawsItems
              ? { lists: facts.lootLists, always: facts.items }
              : { items: character.carries },
            facts,
          ),
          presence: { chance: weight / total, least: 1, most: 1 },
          shop: shop ?? facts.shop,
          dialogues: [...facts.dialogues, ...dialogues].map((one) => one.id),
        });
      }
    }
  }
  return figures;
}

import type {
  CarriedItem,
  CharacterFacts,
  Check,
  CountedRef,
  Position,
  Ref,
  Spawner,
  SpawnGroup,
} from "../../../contract/generated/snapshot.ts";
import { presence, type Presence } from "../rules/spawns.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Condition } from "./document.ts";
import { questName } from "./quests.ts";
import { counted, listed, shownText } from "./text.ts";
import type { World } from "./world.ts";

/** Someone whom a player can meet in one spot. */
export interface Appearance {
  readonly name: string;
  readonly facts: CharacterFacts;
  readonly position: Position;
  readonly level: number;
  /** What they always have, or the lists that the game draws from each time. */
  readonly carries:
    | { readonly items: readonly CarriedItem[] }
    | { readonly lists: readonly CountedRef[]; readonly always: readonly CountedRef[] };
  /** The chance that they are there. */
  readonly chance: number;
  /** How many equal ones there are at least. */
  readonly count: number;
  readonly most: number;
  readonly conditions: readonly Condition[];
  readonly shop: Ref | null;
  /** Conversations besides those of the character. */
  readonly dialogues: readonly Ref[];
}

const DAY = 86_400;

export class Cast {
  /** By the id of the person. */
  readonly people = new Map<string, Appearance[]>();
  readonly appearances: readonly Appearance[];

  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly world: World,
  ) {
    const { snapshot } = loaded;
    this.#findPeople();
    this.appearances = [
      ...[...this.people.values()].flat(),
      ...snapshot.spawners
        .filter(({ position }) => world.isReachable(position))
        .flatMap((spawner) => this.#spawned(spawner)),
      ...this.#encountered(),
    ];
  }

  #findPeople(): void {
    const { snapshot, rows } = this.loaded;
    // Quests bring in people whose record waits in a room that nobody can enter.
    const broughtTo = new Map<string, Position[]>();
    for (const quest of snapshot.quests) {
      if (quest.disabled) continue;
      for (const { who, position } of quest.objects.flatMap(({ places }) => places)) {
        if (who?.ref?.kind !== "person" || position === null || !this.world.isReachable(position))
          continue;
        broughtTo.set(who.ref.id, [...(broughtTo.get(who.ref.id) ?? []), position]);
      }
    }
    for (const { id, facts, position, carries } of snapshot.people) {
      const isThere = this.world.isReachable(position);
      const positions = isThere ? [position] : (broughtTo.get(id) ?? []).slice(0, 1);
      if (positions.length === 0) continue;
      this.people.set(
        id,
        positions.map((at) => ({
          name: nameOfCharacter(rows, facts),
          facts,
          position: at,
          level: this.world.level(facts.level, at),
          carries: { items: carries },
          chance: 1,
          count: 1,
          most: 1,
          conditions: isThere ? [] : [LATER],
          shop: facts.shop,
          dialogues: [],
        })),
      );
    }
  }

  /** Names the quests that the checks of a scene ask about. */
  #later(checks: readonly Check[]): Condition {
    const questsOf = ({ questPart, checks: parts }: Check): string[] => {
      const quest = questPart === null ? undefined : this.loaded.rows.quest.get(questPart.quest.id);
      const name = questName(quest ?? null);
      return [...(name === null ? [] : [name]), ...parts.flatMap(questsOf)];
    };
    const quests = [...new Set(checks.flatMap(questsOf))];
    if (quests.length === 0) return LATER;
    const named = listed(
      quests.map((name) => `"${name}"`),
      "and",
    );
    return {
      kind: "later",
      text: `Not there from the start. It depends on the quest ${named}.`,
      short: `Quest: ${quests.join(", ")}`,
      items: [],
    };
  }

  #spawned(spawner: Spawner): Appearance[] {
    const { stages, respawns, respawnTime, position, additions, presentAtStart } = spawner;
    const drawn = drawnGroups(respawns);
    const [firstStage, ...laterStages] = stages;
    const first = firstStage === undefined ? drawn : [{ group: firstStage, share: 1 }];
    const later = [
      ...laterStages.map((group) => ({ group, share: 1 })),
      ...(firstStage === undefined ? [] : drawn),
    ];
    const always: Condition[] = presentAtStart ? [] : [LATER];
    if (spawner.gameClass === "WazumoEgg") {
      always.push({
        kind: "appears",
        text: "Hatches from an egg when you come near.",
        short: "Hatches nearby",
        items: [],
      });
    }
    const back =
      respawnTime === null ? null : counted(Math.max(Math.round(respawnTime / DAY), 1), "day");
    if (back !== null && drawn.length > 0) {
      always.push({
        kind: "respawn",
        text: `Comes back after ${back}.`,
        short: `Back after ${back}`,
        items: [],
      });
    }

    const met = chancesByCharacter(first);
    const appearances: Appearance[] = [];
    const add = (
      characterId: string,
      { chance, least, most }: Presence,
      conditions: readonly Condition[],
    ): void => {
      const character = this.loaded.rows.character.get(characterId);
      if (character === undefined || chance <= 0) return;
      appearances.push({
        name: nameOfCharacter(this.loaded.rows, character.facts),
        facts: character.facts,
        position,
        level: this.world.level(spawner.level, position),
        carries: { items: spawner.carries ?? character.carries },
        chance,
        count: least,
        most,
        conditions,
        shop: character.facts.shop,
        dialogues: additions?.dialogues ?? [],
      });
    };
    for (const [id, present] of met) add(id, present, always);
    for (const [id, present] of chancesByCharacter(later)) {
      if (met.has(id)) continue;
      const text = "Comes only after the first ones there are dead.";
      add(id, present, [
        ...always,
        { kind: "respawn", text, short: "After the first ones", items: [] },
      ]);
    }
    return appearances;
  }

  #encountered(): Appearance[] {
    const { snapshot, rows } = this.loaded;
    return snapshot.encounters.flatMap(
      ({ position, presentAtStart, level, nothingWeight, scenes }) => {
        if (!this.world.isReachable(position)) return [];
        const usual = scenes
          .filter(({ conditions }) => conditions.length === 0)
          .reduce((sum, { weight }) => sum + weight, nothingWeight);
        return scenes.flatMap(({ weight, conditions: checks, characters }) => {
          const total = checks.length === 0 ? usual : usual + weight;
          if (total <= 0 || weight <= 0) return [];
          const conditions: Condition[] = [
            {
              kind: "appears",
              text: "A random encounter, drawn anew each day.",
              short: "Random encounter",
              items: [],
            },
            ...(presentAtStart && checks.length === 0 ? [] : [this.#later(checks)]),
          ];
          return characters.flatMap(({ character: ref, shop, dialogues, drawsItems }) => {
            const character = rows.character.get(ref.id);
            if (character === undefined) return [];
            const { facts, carries } = character;
            return [
              {
                name: nameOfCharacter(rows, facts),
                facts,
                position,
                level: this.world.level(level, position),
                carries: drawsItems
                  ? { lists: facts.lootLists, always: facts.items }
                  : { items: carries },
                chance: weight / total,
                count: 1,
                most: 1,
                conditions,
                shop: shop ?? facts.shop,
                dialogues,
              },
            ];
          });
        });
      },
    );
  }
}

/** For something that the game switches on or brings in after the start. */
export const LATER: Condition = {
  kind: "later",
  text: "Not there from the start. Something in the game has to happen first.",
  short: "Not from the start",
  items: [],
};

/**
 * The groups that a draw can give. When all weights are 0, the game always takes the first one, whatever
 * the hour.
 */
function drawnGroups(groups: readonly SpawnGroup[]): { group: SpawnGroup; share: number }[] {
  const total = groups.reduce((sum, { weight }) => sum + (weight ?? 0), 0);
  if (total === 0) return groups.slice(0, 1).map((group) => ({ group, share: 1 }));
  return groups.map((group) => ({ group, share: (group.weight ?? 0) / total }));
}

function chancesByCharacter(
  groups: readonly { readonly group: SpawnGroup; readonly share: number }[],
): Map<string, Presence> {
  const chances = new Map<string, Presence>();
  for (const { group, share } of groups) {
    if (share === 0) continue;
    for (const [id, { chance, least, most }] of presence(group)) {
      const known = chances.get(id);
      chances.set(id, {
        chance: (known?.chance ?? 0) + share * chance,
        least: Math.min(known?.least ?? least, least),
        most: Math.max(known?.most ?? most, most),
      });
    }
  }
  return chances;
}

/** The name in the game. Many townspeople get a random one, so the reader learns whom to look for. */
export function nameOfCharacter(rows: RowIndex, facts: CharacterFacts): string {
  const name = facts.randomName ? null : shownText(facts.name);
  if (name !== null) return name;
  const faction = facts.factions
    .map(({ id }) => rows.faction.get(id))
    .find((row) => row?.shownToPlayer === true && shownText(row.name) !== null);
  return faction === undefined
    ? "Someone with a random name"
    : `Someone of the faction ${shownText(faction.name)}`;
}

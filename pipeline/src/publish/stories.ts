import type {
  Action,
  Balance,
  Check,
  Dialogue,
  Graph,
  Position,
  Quest,
} from "../../../contract/generated/snapshot.ts";
import { checkThreshold } from "../rules/checks.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Cast } from "./cast.ts";
import { listed, shownText } from "./text.ts";
import type { World } from "./world.ts";

/** Who or what a conversation is held with, and where. */
export interface Speaker {
  /** Null for an object without a name of its own. */
  readonly name: string | null;
  readonly isPerson: boolean;
  readonly position: Position;
  readonly level: number;
}

/** A graph that can run in the game: a conversation that a player can have, or the rules of a quest. */
export interface Story {
  readonly graph: Graph;
  readonly quest: Quest | null;
  /** Null for the rules of a quest. */
  readonly speakers: readonly Speaker[] | null;
}

/** An action with the story and the step it belongs to. */
export interface Step {
  readonly story: Story;
  readonly nodeId: number;
  readonly action: Action;
}

/**
 * The stories that can happen. The game never creates a disabled quest, and it still holds conversations
 * that nobody has.
 */
export function liveStories(loaded: LoadedSnapshot, world: World, cast: Cast): Story[] {
  const { snapshot, rows } = loaded;
  const speakers = speakersByDialogue(loaded, world, cast);
  const stories: Story[] = snapshot.quests.flatMap((quest) =>
    quest.disabled || quest.graph === null ? [] : [{ graph: quest.graph, quest, speakers: null }],
  );
  for (const dialogue of snapshot.dialogues) {
    const quest = questOf(rows, dialogue);
    const held = speakers.get(dialogue.id);
    if (quest?.disabled || held === undefined) continue;
    stories.push({ graph: dialogue.graph, quest, speakers: held });
  }
  return stories;
}

/** Every action of the stories, those of replies too. */
export function stepsOf(stories: readonly Story[]): Step[] {
  return stories.flatMap((story) =>
    story.graph.nodes.flatMap(({ id, actions, replies }) =>
      [...actions, ...replies.flatMap((reply) => reply.actions)].map((action) => ({
        story,
        nodeId: id,
        action,
      })),
    ),
  );
}

function questOf(rows: RowIndex, { quest }: Dialogue): Quest | null {
  return quest === null ? null : (rows.quest.get(quest.id) ?? null);
}

function speakersByDialogue(
  { snapshot }: LoadedSnapshot,
  world: World,
  cast: Cast,
): Map<string, Speaker[]> {
  const speakers = new Map<string, Speaker[]>();
  const add = (dialogueId: string, speaker: Speaker): void => {
    if (!world.isReachable(speaker.position)) return;
    const known = speakers.get(dialogueId);
    if (known === undefined) speakers.set(dialogueId, [speaker]);
    else known.push(speaker);
  };
  const areaLevel = (position: Position) =>
    world.level({ fromArea: true, offset: 0, fixed: null }, position);

  for (const { facts, name, position, level, dialogues } of cast.appearances) {
    for (const { id } of [...facts.dialogues, ...dialogues])
      add(id, { name, isPerson: true, position, level });
  }
  for (const quest of snapshot.quests) {
    if (quest.disabled) continue;
    for (const { dialogues, people, places } of quest.objects) {
      for (const { id } of dialogues) {
        for (const person of people) {
          for (const { name, position, level } of cast.people.get(person.id) ?? []) {
            add(id, { name, isPerson: true, position, level });
          }
        }
        if (people.length > 0) continue;
        for (const { position } of places) {
          if (position !== null)
            add(id, { name: null, isPerson: false, position, level: areaLevel(position) });
        }
      }
    }
  }
  for (const { name, position, lock } of [...snapshot.doors, ...snapshot.containers]) {
    if (lock?.dialogue == null) continue;
    add(lock.dialogue.id, {
      name: shownText(name),
      isPerson: false,
      position,
      level: areaLevel(position),
    });
  }
  for (const dialogue of snapshot.dialogues) {
    for (const { objectName, position } of dialogue.speakers) {
      add(dialogue.id, {
        name: shownText(objectName),
        isPerson: false,
        position,
        level: areaLevel(position),
      });
    }
  }
  return speakers;
}

/** What a step of a graph asks for, in words. */
export interface Needs {
  /** Each one has to hold, such as `Speech 40 or Strength 12`. */
  readonly texts: readonly string[];
  /** The items that the player hands over or has to hold. */
  readonly itemIds: readonly string[];
  /** Something else has to have happened before, which the graph keeps in a variable. */
  readonly isLater: boolean;
}

/** Null when no way leads to the step, for example because its reply needs a trait that nobody has. */
export function needsOf(
  rows: RowIndex,
  balance: Balance,
  { graph, speakers }: Story,
  nodeId: number,
): Needs | null {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const edges = Map.groupBy(graph.edges, ({ from }) => from);
  /** The nodes that the flow reaches from some of them without passing `avoided`. */
  const flow = (starts: readonly number[], avoided: number | null): Set<number> => {
    const seen = new Set<number>();
    const open = [...starts];
    for (let id = open.pop(); id !== undefined; id = open.pop()) {
      if (id === avoided || seen.has(id)) continue;
      seen.add(id);
      for (const { to } of edges.get(id) ?? []) open.push(to);
    }
    return seen;
  };
  const entries = graph.nodes.filter(({ entry }) => entry).map(({ id }) => id);
  if (!flow(entries, null).has(nodeId)) return null;

  const wording = new CheckWording(rows, balance, speakers?.[0]?.level ?? 1);
  const texts: string[] = [];
  const itemIds: string[] = [];
  let isLater = false;
  const require = (checks: readonly (Check | null)[]): boolean => {
    for (const check of checks) {
      if (check === null) continue;
      const words = wording.of(check);
      if (words.isImpossible) return false;
      if (words.text !== null) texts.push(words.text);
      itemIds.push(...words.itemIds);
      isLater ||= words.isLater;
    }
    return true;
  };

  // A node that every way passes: without it the step is out of reach.
  const passed = [...nodes.values()].filter(
    ({ id }) => id === nodeId || !flow(entries, id).has(nodeId),
  );
  for (const node of passed) {
    if (!require([node.condition, node.entry ? node.trigger : null])) return null;
    if (node.id === nodeId) continue;
    const leads = (port: string | null): boolean =>
      port !== null &&
      flow(
        (edges.get(node.id) ?? []).filter((edge) => edge.port === port).map(({ to }) => to),
        node.id,
      ).has(nodeId);
    for (const { kind, who, subjects, amount } of node.actions) {
      if (kind !== "takeItem" || who?.role !== "player") continue;
      for (const { id } of subjects) {
        const name = shownText(rows.item.get(id)?.name ?? null);
        if (name !== null) texts.push(`you hand over ${countOf(Math.abs(amount ?? 1), name)}`);
        itemIds.push(id);
      }
    }
    const branch = node.branches.filter(({ port }) => leads(port));
    if (branch.length === 1 && !require([branch[0]?.condition ?? null])) return null;

    const ways = node.replies
      .filter((reply) => leads(reply.port) || leads(reply.failurePort))
      .map((reply) => {
        // A failed check that leads here as well asks for nothing.
        const check = leads(reply.failurePort) ? null : reply.check;
        return [reply.condition, check].map((part) => (part === null ? null : wording.of(part)));
      })
      .filter((parts) => !parts.some((part) => part?.isImpossible));
    if (node.replies.length === 0) continue;
    const leading = node.replies.some((reply) => leads(reply.port) || leads(reply.failurePort));
    if (leading && ways.length === 0) return null;
    const asked = ways.map((parts) => ({
      text: parts.flatMap((part) => part?.text ?? []).join(" and "),
      isLater: parts.some((part) => part?.isLater),
      itemIds: parts.flatMap((part) => part?.itemIds ?? []),
    }));
    if (ways.length > 0) isLater ||= asked.every((way) => way.isLater);
    if (asked.length > 0 && asked.every(({ text }) => text !== "")) {
      texts.push(listed([...new Set(asked.map(({ text }) => text))], "or"));
      itemIds.push(...asked.flatMap((way) => way.itemIds));
    }
  }
  return { texts: [...new Set(texts)], itemIds, isLater };
}

interface Words {
  readonly text: string | null;
  readonly itemIds: readonly string[];
  readonly isLater: boolean;
  readonly isImpossible: boolean;
}

const SILENT: Words = { text: null, itemIds: [], isLater: false, isImpossible: false };

/** Checks that only keep something from happening twice, or that hold whenever a player can ask. */
const PASSING = new Set<Check["kind"]>([
  "once",
  "alreadySpoken",
  "constant",
  "started",
  "spawned",
  "conversation",
  "atQuestLocation",
  "detected",
  "packageFlag",
  "message",
  "questEvent",
]);

/** The check for a race also asks for these. */
const AGE_OR_SEX = new Set(["Male", "Female", "Adult", "Old"]);

class CheckWording {
  constructor(
    private readonly rows: RowIndex,
    private readonly balance: Balance,
    private readonly level: number,
  ) {}

  of(check: Check): Words {
    if (check.kind === "never") return { ...SILENT, isImpossible: !check.negated };
    if (check.negated) return SILENT;
    switch (check.kind) {
      case "all": {
        const parts = check.checks.map((part) => this.of(part));
        const texts = parts.flatMap(({ text }) => text ?? []);
        return {
          text: texts.length === 0 ? null : texts.join(" and "),
          itemIds: parts.flatMap(({ itemIds }) => itemIds),
          isLater: parts.some(({ isLater }) => isLater),
          isImpossible: parts.some(({ isImpossible }) => isImpossible),
        };
      }
      case "any": {
        const parts = check.checks.map((part) => this.of(part)).filter((p) => !p.isImpossible);
        const texts = parts.flatMap(({ text }) => text ?? []);
        return {
          text: texts.length < parts.length || texts.length === 0 ? null : listed(texts, "or"),
          itemIds: parts.flatMap(({ itemIds }) => itemIds),
          isLater: parts.length > 0 && parts.every(({ isLater }) => isLater),
          isImpossible: parts.length === 0 && check.checks.length > 0,
        };
      }
      case "stat":
        return { ...SILENT, text: this.#stat(check) };
      case "trait": {
        const names = check.subjects.flatMap(
          ({ id }) => shownText(this.rows.trait.get(id)?.name ?? null) ?? [],
        );
        // Some replies ask for a trait that the character creation doesn't offer.
        const offered = new Set(this.balance.characterCreation.traitChoices.map(({ id }) => id));
        const isOffered = check.subjects.some(({ id }) => offered.has(id));
        return isOffered || offered.size === 0
          ? { ...SILENT, text: `the trait ${listed(names, "or")}` }
          : { ...SILENT, isImpossible: true };
      }
      case "race": {
        const names = [
          ...check.subjects.map(({ id }) => this.rows.race.get(id)?.name ?? null),
          ...check.names,
        ].flatMap((name) => shownText(name) ?? []);
        const words = [...new Set(names)].map((name) =>
          AGE_OR_SEX.has(name) ? name.toLowerCase() : name,
        );
        const who = check.comparison === "containsAll" ? words.join(" ") : listed(words, "or");
        const article = /^[aeiou]/i.test(who) ? "an" : "a";
        return { ...SILENT, text: words.length === 0 ? null : `${article} ${who} character` };
      }
      case "money":
        return {
          ...SILENT,
          text: check.amount === null ? null : `${check.amount} ${this.#currency()}`,
        };
      case "item": {
        const names = check.subjects.flatMap(
          ({ id }) => shownText(this.rows.item.get(id)?.name ?? null) ?? [],
        );
        return {
          ...SILENT,
          text: names.length === 0 ? null : countOf(check.amount ?? 1, listed(names, "or")),
          itemIds: check.subjects.map(({ id }) => id),
        };
      }
      case "factionStanding": {
        const [faction] = check.subjects;
        const name = shownText(
          faction === undefined ? null : (this.rows.faction.get(faction.id)?.name ?? null),
        );
        return name === null || check.value === null
          ? SILENT
          : { ...SILENT, text: `the standing ${check.value} with ${name}` };
      }
      case "relationship":
        return check.value === null
          ? SILENT
          : { ...SILENT, text: `the relationship ${check.value} with this person` };
      default:
        return PASSING.has(check.kind) ? SILENT : { ...SILENT, isLater: true };
    }
  }

  #currency(): string {
    for (const { gameClass, value, name } of this.rows.item.values()) {
      const shown = shownText(name);
      if (gameClass === "CurrencyItemData" && value === 1 && shown !== null) return shown;
    }
    throw new Error("The snapshot has no coin that gives the money its name.");
  }

  #stat(check: Check): string | null {
    const stat = check.subjects.map(({ id }) => this.rows.stat.get(id)).at(0);
    const name = shownText(stat?.name ?? null);
    if (stat === undefined || name === null || check.comparison !== "GreaterOrEqualTo") return null;
    const difficulty = check.value?.toLowerCase();
    if (difficulty === "low" || difficulty === "medium" || difficulty === "high") {
      const { isAttribute } = stat;
      const threshold = checkThreshold(this.balance, {
        level: this.level,
        difficulty,
        isAttribute,
      });
      return `${name} ${threshold}`;
    }
    return check.amount === null ? null : `${name} ${check.amount}`;
  }
}

function countOf(count: number, name: string): string {
  return count === 1 ? name : `${count} ${name}`;
}

/** The name of a quest that the journal shows. */
export function questName(quest: Quest | null): string | null {
  if (quest === null || quest.hiddenInJournal || (quest.name ?? "").includes("_")) return null;
  return shownText(quest.name);
}

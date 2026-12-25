import type {
  Action,
  Check,
  Graph,
  Position,
  Quest,
} from "../../../contract/generated/snapshot.ts";
import { levelAt } from "../rules/levels.ts";
import type { StandingName, Standings } from "../rules/standings.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Figure } from "../reach/figures.ts";
import type { Cast } from "./cast.ts";
import type { Condition } from "./document.ts";
import { marksIn } from "./gate.ts";
import { amountOf, grouped } from "./numbers.ts";
import { listed, shownText } from "./text.ts";
import type { World } from "./world.ts";

/** Who or what a conversation is held with, and where. */
export interface Speaker {
  /** Null for an object without a name of its own. */
  readonly name: string | null;
  /** Null for an object. */
  readonly figure: Figure | null;
  readonly isPerson: boolean;
  readonly position: Position;
  readonly level: number;
  /** Set when we don't know whether a player gets to them. */
  readonly marks: readonly Condition[];
}

/** A graph that can run in the game: a conversation that a player can have, or the rules of a quest. */
export interface Story {
  readonly graph: Graph;
  readonly quest: Quest | null;
  /** Null for the rules of a quest. */
  readonly speakers: readonly Speaker[] | null;
  /** The actions of its nodes and replies that a page may show. */
  readonly steps: readonly Step[];
}

/** An action with the story and the step it belongs to. */
export interface Step {
  readonly story: Story;
  readonly nodeId: number;
  readonly action: Action;
  /** Who does it, each at the spot where they can. Null for the rules of a quest. */
  readonly speakers: readonly Speaker[] | null;
  /** Set when we don't know whether it ever happens. */
  readonly marks: readonly Condition[];
}

/**
 * The stories that can happen. The game never creates a disabled quest, and it still holds conversations
 * that nobody has.
 */
export function liveStories(loaded: LoadedSnapshot, world: World, cast: Cast): Story[] {
  const { snapshot, rows } = loaded;
  const speakers = speakersByDialogue(loaded, world, cast);
  const stories = snapshot.quests.flatMap((quest) =>
    quest.disabled || quest.graph === null ? [] : [storyOf(world, quest.graph, quest, null)],
  );
  for (const { id, quest: ref, graph } of snapshot.dialogues) {
    const quest = ref === null ? null : (rows.quest.get(ref.id) ?? null);
    const held = speakers.get(id);
    if (quest?.disabled || held === undefined) continue;
    stories.push(storyOf(world, graph, quest, held));
  }
  return stories;
}

function storyOf(
  world: World,
  graph: Graph,
  quest: Quest | null,
  speakers: readonly Speaker[] | null,
): Story {
  const steps: Step[] = [];
  const story: Story = { graph, quest, speakers, steps };
  for (const { id, actions, replies } of graph.nodes) {
    for (const action of [...actions, ...replies.flatMap((reply) => reply.actions)]) {
      const need = world.chain.step(action);
      const marks = world.marksOf(need);
      if (marks === null) continue;
      const doing =
        speakers?.filter(({ figure }) => figure === null || world.happensAt(figure, need)) ?? null;
      steps.push({ story, nodeId: id, action, speakers: doing, marks });
    }
  }
  return story;
}

export function stepsOf(stories: readonly Story[]): Step[] {
  return stories.flatMap(({ steps }) => steps);
}

function speakersByDialogue(
  { rows }: LoadedSnapshot,
  world: World,
  cast: Cast,
): Map<string, Speaker[]> {
  const known = new Map(cast.appearances.map((appearance) => [appearance.figure, appearance]));
  const speakers = new Map<string, Speaker[]>();
  for (const [id, holders] of world.chain.holders) {
    const found = holders.flatMap(({ need, figure, name, position }): Speaker[] => {
      if (figure !== null) {
        // Of the spots of a person, the pages name one.
        const person = known.get(figure);
        if (person === undefined) return [];
        const marks = marksIn(person.conditions);
        return [
          { name: person.name, figure, isPerson: true, position, level: person.level, marks },
        ];
      }
      const marks = world.marksOf(need);
      if (marks === null) return [];
      const level = levelAt(rows, { fromArea: true, offset: 0, fixed: null }, position);
      return [{ name: shownText(name), figure: null, isPerson: false, position, level, marks }];
    });
    if (found.length > 0) speakers.set(id, found);
  }
  return speakers;
}

/** What a step of a graph asks for, in words. */
export interface Needs {
  /** Each one has to hold, such as `Speech 40 or Strength 12`. */
  readonly texts: readonly string[];
  /** The items that the player hands over or has to hold. */
  readonly itemIds: readonly string[];
  /** The factions that the texts name. */
  readonly factionIds: readonly string[];
}

/**
 * Whether a player keeps the money that a conversation asks to see. Some only look whether it is there, and
 * neither they nor the quests that they set off take any.
 */
export function keepsMoney({ rows }: LoadedSnapshot, { nodes }: Graph): boolean {
  const actions = nodes.flatMap((node) => [
    ...node.actions,
    ...node.replies.flatMap((reply) => reply.actions),
  ]);
  const quests = new Set(
    actions.flatMap(({ kind, questPart }) =>
      kind === "triggerQuestEvent" ? (rows.quest.get(questPart?.quest.id ?? "") ?? []) : [],
    ),
  );
  const later = [...quests].flatMap(({ graph }) => graph?.nodes ?? []);
  const takes = ({ kind, amount }: Action) => kind === "changeMoney" && (amount ?? -1) < 0;
  return ![...actions, ...later.flatMap((node) => node.actions)].some(takes);
}

/** What a check of the money asks for. */
const MONEY = /^\d+ \p{L}+$/u;

/** Null when no way leads to the step, for example because its reply needs a trait that nobody has. */
export function needsOf(
  loaded: LoadedSnapshot,
  { story: { graph, speakers }, nodeId, action }: Pick<Step, "story" | "nodeId" | "action">,
): Needs | null {
  const { rows } = loaded;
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

  const wording = new CheckWording(loaded, speakers?.[0]?.level ?? 1);
  const texts: string[] = [];
  const itemIds: string[] = [];
  const factionIds: string[] = [];
  const require = (checks: readonly (Check | null)[]): boolean => {
    for (const check of checks) {
      if (check === null) continue;
      const words = wording.of(check);
      if (words.isImpossible) return false;
      const text = words.unless ?? words.text;
      if (text !== null) texts.push(text);
      if (text !== null && check.kind === "factionStanding")
        factionIds.push(...check.subjects.map(({ id }) => id));
      itemIds.push(...words.itemIds);
    }
    return true;
  };

  // A node that every way passes: without it the step is out of reach.
  const passed = [...nodes.values()].filter(
    ({ id }) => id === nodeId || !flow(entries, id).has(nodeId),
  );
  for (const node of passed) {
    if (!require([node.condition, node.entry ? node.trigger : null])) return null;
    if (node.id === nodeId) {
      // A step can hang on one of the replies.
      const reply = node.replies.find(({ actions }) => actions.includes(action));
      if (!require([reply?.condition ?? null, reply?.check ?? null])) return null;
      continue;
    }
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
        if (name !== null) texts.push(`you hand over ${amountOf(name, Math.abs(amount ?? 1))}`);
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
      itemIds: parts.flatMap((part) => part?.itemIds ?? []),
    }));
    if (asked.length > 0 && asked.every(({ text }) => text !== "")) {
      texts.push(listed([...new Set(asked.map(({ text }) => text))], "or"));
      itemIds.push(...asked.flatMap((way) => way.itemIds));
    }
  }
  const keeps = keepsMoney(loaded, graph);
  const said = texts.map((text) =>
    keeps && MONEY.test(text) && text.endsWith(wording.currency()) ? `${text} that you keep` : text,
  );
  return { texts: [...new Set(said)], itemIds, factionIds };
}

interface Words {
  readonly text: string | null;
  /** For what a new character passes: what closes it, such as `unless Westford dislikes you`. */
  readonly unless?: string | undefined;
  readonly itemIds: readonly string[];
  readonly isImpossible: boolean;
}

const SILENT: Words = { text: null, itemIds: [], isImpossible: false };

/** The check for a race also asks for these. */
const AGE_OR_SEX = new Set(["Male", "Female", "Adult", "Old"]);

/** Which standings pass, such as "Neutral or better". Null when every one does or the check names none. */
export function standingOf(
  { steps, passesAt }: Standings,
  check: Pick<Check, "comparison" | "value">,
): string | null {
  const passing = steps.filter((_, step) => passesAt(check, step) === true);
  const [first] = passing;
  if (first === undefined || passing.length === steps.length) return null;
  if (passing.length === 1) return first.name;
  return passing.at(-1) === steps.at(-1)
    ? `${first.name} or better`
    : `${passing.at(-1)!.name} or worse`;
}

/** What a check of a standing asks for, such as `at least the standing Accepted with Westford`. */
function askedOf(what: string, standing: string, whose: string): string {
  const [, name, edge] = /^(.*?)(?: or (better|worse))?$/.exec(standing) ?? [];
  const limit = edge === undefined ? "" : edge === "better" ? "at least " : "at most ";
  return `${limit}the ${what} ${name} ${whose}`;
}

/** What someone thinks of a player at the steps that are worse than the one of a new character. */
const BAD: Partial<Record<StandingName, string>> = {
  Disliked: "dislikes you",
  Hated: "hates you",
  Despised: "despises you",
};

/** What a check asks for, in words. */
export class CheckWording {
  readonly #rows: RowIndex;

  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly level: number,
  ) {
    this.#rows = loaded.rows;
  }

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
          isImpossible: parts.some(({ isImpossible }) => isImpossible),
        };
      }
      case "any": {
        const parts = check.checks.map((part) => this.of(part)).filter((p) => !p.isImpossible);
        const texts = parts.flatMap(({ text }) => text ?? []);
        return {
          text: texts.length < parts.length || texts.length === 0 ? null : listed(texts, "or"),
          itemIds: parts.flatMap(({ itemIds }) => itemIds),
          isImpossible: parts.length === 0 && check.checks.length > 0,
        };
      }
      case "stat":
        return { ...SILENT, text: this.#stat(check) };
      case "trait": {
        const names = check.subjects.flatMap(
          ({ id }) => shownText(this.#rows.trait.get(id)?.name ?? null) ?? [],
        );
        // Some replies ask for a trait that the character creation doesn't offer.
        const offered = new Set(
          this.loaded.snapshot.balance.characterCreation.traitChoices.map(({ id }) => id),
        );
        const isOffered = check.subjects.some(({ id }) => offered.has(id));
        return isOffered || offered.size === 0
          ? { ...SILENT, text: `the trait ${listed(names, "or")}` }
          : { ...SILENT, isImpossible: true };
      }
      case "race": {
        const names = [
          ...check.subjects.map(({ id }) => this.#rows.race.get(id)?.name ?? null),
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
          text: check.amount === null ? null : `${grouped(check.amount)} ${this.currency()}`,
        };
      case "item": {
        const names = check.subjects.flatMap(
          ({ id }) => shownText(this.#rows.item.get(id)?.name ?? null) ?? [],
        );
        return {
          ...SILENT,
          text: names.length === 0 ? null : neededOf(names, check.amount ?? 1),
          itemIds: check.subjects.map(({ id }) => id),
        };
      }
      case "factionStanding": {
        const [faction] = check.subjects;
        const name = shownText(
          faction === undefined ? null : (this.#rows.faction.get(faction.id)?.name ?? null),
        );
        return name === null ? SILENT : this.#standing(check, "standing", `with ${name}`, name);
      }
      case "relationship":
        return this.#standing(check, "relationship", "with this person", "this person");
      default:
        // What has to have happened before is a question for `Moments`.
        return SILENT;
    }
  }

  #standing(check: Check, what: string, whose: string, who: string): Words {
    const { standings } = this.loaded.rules;
    const { steps, neutral, passesAt } = standings;
    if (steps.every((_, step) => passesAt(check, step) === false))
      return { ...SILENT, isImpossible: true };
    const standing = standingOf(standings, check);
    if (standing === null) return SILENT;
    const first = steps.findIndex((_, step) => passesAt(check, step) === true);
    const isOpen = passesAt(check, neutral) === true && passesAt(check, steps.length - 1) === true;
    const below = isOpen ? steps[first - 1] : undefined;
    return {
      ...SILENT,
      text: askedOf(what, standing, whose),
      unless: below && `unless ${who} ${BAD[below.name]}`,
    };
  }

  /** What the game calls its money. */
  currency(): string {
    return coinOf(this.loaded).name;
  }

  #stat(check: Check): string | null {
    const stat = check.subjects.map(({ id }) => this.#rows.stat.get(id)).at(0);
    const name = shownText(stat?.name ?? null);
    if (stat === undefined || name === null || check.comparison !== "GreaterOrEqualTo") return null;
    const difficulty = check.value?.toLowerCase();
    if (difficulty === "low" || difficulty === "medium" || difficulty === "high") {
      const { isAttribute } = stat;
      const threshold = this.loaded.rules.checkThreshold({
        level: this.level,
        difficulty,
        isAttribute,
      });
      return `${name} ${threshold}`;
    }
    return check.amount === null ? null : `${name} ${check.amount}`;
  }
}

/** The item that is worth one of the money. Its name is that of the money. */
export function coinOf({ rows }: LoadedSnapshot): { readonly id: string; readonly name: string } {
  for (const { id, gameClass, value, name } of rows.item.values()) {
    const shown = shownText(name);
    if (gameClass === "CurrencyItemData" && value === 1 && shown !== null)
      return { id, name: shown };
  }
  throw new Error("The snapshot has no coin that gives the money its name.");
}

/** One item with its count, or so many of any of them. */
function neededOf(names: readonly string[], count: number): string {
  const all = listed(names, "or");
  return names.length > 1 && count > 1 ? `${grouped(count)} of ${all}` : amountOf(all, count);
}

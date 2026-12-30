import { isMoney } from "../rules/money.ts";
import type {
  Action,
  Check,
  Graph,
  Position,
  Quest,
} from "../../../contract/generated/snapshot.ts";
import { levelAt } from "../rules/levels.ts";
import type { Standings } from "../rules/standings.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Figure } from "../reach/figures.ts";
import type { Cast } from "./cast.ts";
import type { Condition } from "./document.ts";
import { marksIn } from "./gate.ts";
import { amountOf, grouped } from "./numbers.ts";
import { listed, shownText, unique } from "./text.ts";
import { type Ask, askOf, type Demand, type DemandSet, textOf, together } from "./asks.ts";
import { choiceOf } from "./races.ts";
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

/** What a step of a graph asks for, or a node when there is no action. Every one of them has to hold. Null when no way leads to the step, for example because its reply needs a trait that nobody has. */
export function needsOf(
  loaded: LoadedSnapshot,
  { story: { graph, speakers }, nodeId, action }: Pick<Step, "story" | "nodeId"> & Partial<Pick<Step, "action">>, // prettier-ignore
): readonly Ask[] | null {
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
  const asks: Ask[] = [];
  const require = (checks: readonly (Check | null)[]): boolean => {
    for (const check of checks) {
      if (check === null) continue;
      const words = wording.of(check);
      if (words.isImpossible) return false;
      if (words.keeps !== undefined)
        asks.push({ ...askOf(words.ways, words.keeps, []), form: "if", ways: [] });
      else if (words.text !== null) asks.push(askOf(words.ways, words.text, words.itemIds));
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
      const reply = action && node.replies.find(({ actions }) => actions.includes(action));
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
        const words = name === null ? null : amountOf(name, Math.abs(amount ?? 1));
        if (words !== null) asks.push({ ...askOf([], words, [id]), form: "gives" });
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
    const asked = ways.map((parts) => {
      const own = parts.flatMap((part) => (part === null || part.text === null ? [] : part));
      return {
        text: own.map(({ text }) => text).join(" and "),
        ways: together(own.map((part) => part.ways)),
        itemIds: own.flatMap((part) => part.itemIds),
      };
    });
    if (asked.length > 0 && asked.every(({ text }) => text !== "")) {
      const each = unique(asked, ({ text }) => text);
      const words = listed(
        each.map(({ text }) => text),
        "or",
      );
      asks.push(
        askOf(
          each.flatMap((way) => way.ways),
          words,
          each.flatMap((way) => way.itemIds),
        ),
      );
    }
  }
  const keeps = keepsMoney(loaded, graph);
  const isMoney = ({ ways }: Ask) =>
    ways.length === 1 && ways[0]!.length === 1 && ways[0]![0]!.of.kind === "money";
  const said = asks.map((ask) =>
    keeps && isMoney(ask) ? { ...ask, words: `${ask.words} with you`, isKept: true } : ask,
  );
  return unique(said, textOf);
}

interface Words {
  readonly text: string | null;
  /** What the text stands for. Each way is enough. */
  readonly ways: readonly DemandSet[];
  /** For what a new character passes and can lose, such as `your reputation with Westford is Neutral or better`. */
  readonly keeps?: string | undefined;
  readonly itemIds: readonly string[];
  readonly isImpossible: boolean;
}

const SILENT: Words = { text: null, ways: [], itemIds: [], isImpossible: false };

const says = (words: string, of: Demand["of"]): Words => ({
  ...SILENT,
  text: words,
  ways: [[{ words, of }]],
});

/** The check for a race also asks for these. */
const AGE_OR_SEX = new Set(["Male", "Female", "Adult", "Old"]);
const SEXES: Readonly<Record<string, string>> = { male: "a man", female: "a woman" };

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
          ways: together(parts.flatMap(({ text, ways }) => (text === null ? [] : [ways]))),
          itemIds: parts.flatMap(({ itemIds }) => itemIds),
          isImpossible: parts.some(({ isImpossible }) => isImpossible),
        };
      }
      case "any": {
        const parts = check.checks.map((part) => this.of(part)).filter((p) => !p.isImpossible);
        const texts = parts.flatMap(({ text }) => text ?? []);
        const isKnown = texts.length === parts.length && texts.length > 0;
        return {
          text: isKnown ? listed(texts, "or") : null,
          ways: isKnown ? parts.flatMap(({ ways }) => ways) : [],
          itemIds: parts.flatMap(({ itemIds }) => itemIds),
          isImpossible: parts.length === 0,
        };
      }
      case "stat":
        return this.#stat(check);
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
          ? says(`the ${listed(names, "or")} trait`, { kind: "trait", names })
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
        const chosen = words.map((word) => choiceOf(this.loaded, word));
        const who = check.comparison === "containsAll" ? chosen.join(" ") : listed(chosen, "or");
        const article = /^[aeiou]/i.test(who) ? "an" : "a";
        if (words.length === 0) return SILENT;
        // Someone who is old and a Hill Elf at once is neither of the two alone.
        const all = check.comparison === "containsAll" ? [words.join(" ")] : words;
        // "A woman" says more plainly what "a female character" is.
        const sexes = words.map((word) => SEXES[word]);
        if (sexes.every((sex) => sex !== undefined))
          return says(listed(sexes, "or"), { kind: "race", names: all });
        return says(`${article} ${who} character`, { kind: "race", names: all });
      }
      case "money":
        return check.amount === null
          ? SILENT
          : says(`${grouped(check.amount)} ${this.currency()}`, { kind: "money" });
      case "item": {
        // What someone else has says nothing about the player. The keeper of a cellar gives its key while he has it.
        if (check.who !== null && check.who.role !== "player") return SILENT;
        const names = check.subjects.flatMap(
          ({ id }) => shownText(this.#rows.item.get(id)?.name ?? null) ?? [],
        );
        const itemIds = check.subjects.map(({ id }) => id);
        const count = check.amount ?? 1;
        return names.length === 0
          ? { ...SILENT, itemIds }
          : { ...says(neededOf(names, count), { kind: "item", names, count }), itemIds };
      }
      case "factionStanding": {
        const [faction] = check.subjects;
        const name = shownText(
          faction === undefined ? null : (this.#rows.faction.get(faction.id)?.name ?? null),
        );
        return name === null ? SILENT : this.#standing(check, "reputation", `with ${name}`, name);
      }
      case "relationship":
        return this.#standing(check, "relationship", "with this person", null);
      default:
        // What has to have happened before is a question for `Moments`.
        return SILENT;
    }
  }

  #standing(check: Check, what: string, whose: string, faction: string | null): Words {
    const { standings } = this.loaded.rules;
    const { steps, neutral, passesAt } = standings;
    if (steps.every((_, step) => passesAt(check, step) === false))
      return { ...SILENT, isImpossible: true };
    const standing = standingOf(standings, check);
    if (standing === null) return SILENT;
    const isOpen = passesAt(check, neutral) === true && passesAt(check, steps.length - 1) === true;
    return {
      ...says(`a ${what} of ${standing} ${whose}`, { kind: "standing", faction }),
      ...(isOpen ? { keeps: `your ${what} ${whose} is ${standing}` } : {}),
    };
  }

  /** A check as something to ask for. Null for one that says nothing about the player. */
  ask(check: Check): Ask | null {
    const { text, ways, itemIds } = this.of(check);
    return text === null ? null : askOf(ways, text, itemIds);
  }

  /** What the game calls its money. */
  currency(): string {
    return coinOf(this.loaded).name;
  }

  #stat(check: Check): Words {
    const stat = check.subjects.map(({ id }) => this.#rows.stat.get(id)).at(0);
    const name = shownText(stat?.name ?? null);
    if (stat === undefined || name === null || check.comparison !== "GreaterOrEqualTo")
      return SILENT;
    const atLeast = (points: number) =>
      says(`${name} ${points}`, { kind: "stat", id: stat.gameId, points });
    const difficulty = check.value?.toLowerCase();
    if (difficulty === "low" || difficulty === "medium" || difficulty === "high") {
      const { isAttribute } = stat;
      const threshold = this.loaded.rules.checkThreshold({
        level: this.level,
        difficulty,
        isAttribute,
      });
      return atLeast(threshold);
    }
    return check.amount === null ? SILENT : atLeast(check.amount);
  }
}

/**
 * The item that is worth one of the money. Its name is that of the money. Others that are worth as much add
 * their form to it, such as a pile, so the shortest name is that of the money itself.
 */
export function coinOf({ rows }: LoadedSnapshot): { readonly id: string; readonly name: string } {
  const coins = [...rows.item.values()].flatMap(({ id, gameClass, value, name }) => {
    const shown = shownText(name);
    return isMoney({ gameClass }) && value === 1 && shown !== null ? [{ id, name: shown }] : [];
  });
  const [coin, ...others] = coins;
  if (coin === undefined)
    throw new Error("The snapshot has no coin that gives the money its name.");
  return others.reduce((plain, one) => (one.name.length < plain.name.length ? one : plain), coin);
}

/** One item with its count, or so many of any of them. */
function neededOf(names: readonly string[], count: number): string {
  const all = listed(names, "or");
  return names.length > 1 && count > 1 ? `${grouped(count)} of ${all}` : amountOf(all, count);
}

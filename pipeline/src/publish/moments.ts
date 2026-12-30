import type { Wording } from "./wording.ts";
import type {
  Action,
  Check,
  Graph,
  Node,
  Position,
  Quest,
  Reply,
} from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { said, shownText } from "./text.ts";

/** What a player has to have done before something in the world changes. */
type Deed =
  | { readonly kind: "start" | "end" | "failure"; readonly quest: Quest }
  | {
      /** A task of the journal. */
      readonly kind: "step";
      readonly quest: Quest;
      readonly phase: number | null;
      readonly title: string;
      /** Whether a player can complete the quest without it. */
      readonly isOptional: boolean;
    }
  | {
      /** So many of some people or creatures. */
      readonly kind: "kill";
      readonly quest: null;
      readonly who: readonly string[];
      readonly count: number;
      /** How many of them there are. */
      readonly total: number;
      /** The names of the spots where they are. Empty when a page can't tell all of them. */
      readonly places: readonly string[];
    }
  | {
      readonly kind: "talk";
      readonly quest: Quest | null;
      /** Null for an object without a name. */
      readonly who: string | null;
      /** What a player has to say. Null when every way of the conversation leads there. */
      readonly reply: string | null;
    };

/** A graph with the quest whose steps it takes. */
interface Scope {
  readonly graph: Graph;
  readonly quest: Quest | null;
  /** The names of whoever holds the conversation. Null for the rules of a quest. */
  readonly speakers: readonly string[] | null;
}
interface Setter {
  readonly scope: Scope;
  readonly nodeId: number;
  readonly action: Action;
}

/** What has to be done together. Empty when a player has to do nothing that we can name. */
export type Way = readonly Deed[];
/** Each way is enough. Null when only a way back to itself leads there. */
type Ways = readonly Way[];

const NOTHING: Ways = [[]];
/** More ways than a sentence can name. */
const MANY = 12;

/** Of two things that both have to be done, the later one says more. */
const rankOf = (deed: Deed): number => {
  if (deed.kind === "talk") return deed.reply === null ? 2 : 3;
  // Whoever has to be killed is worth a word only where nothing else tells what to do.
  return { kill: 0, start: 1, step: 4, end: 5, failure: 5 }[deed.kind];
};

/**
 * Follows the graphs of quests and conversations back from a change to what a player does for it. An answer names
 * something that has to happen, but not always everything.
 */
export class Moments {
  readonly #setters = new Map<string, Setter[]>();

  constructor(
    private readonly loaded: LoadedSnapshot,
    speakersOf: (dialogueId: string) => readonly string[] | null,
    /** The name of a spot, or null when no page shows it. */
    private readonly placeOf: (position: Position) => string | null,
    readonly wording: Wording,
  ) {
    const { snapshot, rows } = loaded;
    for (const quest of snapshot.quests)
      if (!quest.disabled && quest.graph !== null)
        this.#read({ graph: quest.graph, quest, speakers: null });
    for (const { id, quest: ref, graph } of snapshot.dialogues) {
      const quest = ref === null ? null : (rows.quest.get(ref.id) ?? null);
      const speakers = speakersOf(id);
      if (speakers !== null && quest?.disabled !== true) this.#read({ graph, quest, speakers });
    }
  }

  #read(scope: Scope): void {
    for (const { id: nodeId, actions, replies } of scope.graph.nodes)
      for (const action of [...actions, ...replies.flatMap((reply) => reply.actions)]) {
        const key = keyOf(action);
        if (key !== null) this.#setters.set(key, [...(this.#setters.get(key) ?? []), { scope, nodeId, action }]); // prettier-ignore
      }
  }

  quest(id: string | undefined): Quest[] {
    return [this.loaded.rows.quest.get(id ?? "")].filter((quest) => quest !== undefined);
  }

  /** What has to be done before a check holds. Empty when we can't tell. */
  before(check: Check): Ways {
    return known(this.#ofCheck(check, new Set()));
  }

  /** What has to be done before the rules of a quest get to one of some nodes. */
  beforeStep(quest: Quest, nodeIds: readonly number[]): Ways {
    const { graph } = quest;
    if (graph === null) return [];
    const scope: Scope = { graph, quest, speakers: null };
    return known(anyOf(nodeIds.map((id) => this.#ofNode(scope, id, new Set(), null))));
  }

  /** What has to be done before a conversation can get to one of its steps, beside the conversation itself. */
  beforeTalk(graph: Graph, nodeId: number, action: Action): Ways {
    return known(this.#ofNode({ graph, quest: null, speakers: null }, nodeId, new Set(), action));
  }

  /** What a player has done when the game leaves a step by one of its exits. */
  #byExit({ trigger, actions }: Node, exit: string | null): Way {
    const begun = actions.find(({ kind }) => kind === "setQuestPhase")?.questPart ?? null;
    const quest = this.quest((begun ?? trigger?.questPart)?.quest.id)[0];
    if (quest === undefined || exit === null) return [];
    if (begun !== null) {
      // `PhaseStateFlowNode` has an exit for each task of the phase and one for all of them.
      const phase = quest.phases.find(({ number }) => number === begun.phase);
      const all = phase?.objectives.filter(({ optional }) => !optional) ?? [];
      const one = /^objective_(\d+)$/.exec(exit)?.[1];
      const done = exit === "output" ? all.map(({ number }) => number) : one ? [Number(one)] : [];
      return done.flatMap((objective) => stepOf(quest, { ...begun, objective }));
    }
    const state = { "On Start": "started", "On Succeed": "succeeded", "On Fail": "failed" }[exit];
    if (state === undefined) return [];
    if (trigger?.kind === "questState") return stateOf(quest, state);
    return trigger?.kind === "questObjective" && state === "succeeded"
      ? stepOf(quest, trigger.questPart)
      : [];
  }

  #ofCheck(check: Check, seen: ReadonlySet<string>): Ways | null {
    if (check.negated) return NOTHING;
    const quest = this.loaded.rows.quest.get(check.questPart?.quest.id ?? "");
    switch (check.kind) {
      case "all":
        return allOf(check.checks.map((part) => this.#ofCheck(part, seen)));
      case "any":
        return anyOf(check.checks.map((part) => this.#ofCheck(part, seen)));
      case "questState":
        if (quest === undefined || !isEqual(check)) return NOTHING;
        return check.value === "started" && quest.startsByItself
          ? NOTHING
          : [stateOf(quest, check.value)];
      case "questObjective":
        if (quest === undefined || !isEqual(check)) return NOTHING;
        if (check.value === "succeeded") return [stepOf(quest, check.questPart)];
        return this.#ofSetters(check, seen);
      case "questVariable":
        return isEqual(check) ? this.#ofSetters(check, seen) : NOTHING;
      case "questEvent":
      case "questPhase":
        return this.#ofSetters(check, seen);
      case "dead":
        return this.#ofKill(check);
      default:
        return NOTHING;
    }
  }

  /** The people of an object of a quest, which a check counts when it asks for fewer than all of them. */
  #ofKill({ who, amount, comparison }: Check): Ways {
    if (who?.role !== "questObject" || amount === null || comparison !== "GreaterOrEqualTo") return NOTHING; // prettier-ignore
    const object = this.quest(who.quest?.id)[0]?.objects.find(({ number }) => number === who.questObject); // prettier-ignore
    const people = (object?.people ?? []).flatMap(
      ({ id }) => this.loaded.rows.person.get(id) ?? [],
    );
    const known = people.flatMap(({ facts }) => (facts.randomName ? [] : (shownText(facts.name) ?? []))); // prettier-ignore
    if (known.length === 0 || known.length < (object?.people.length ?? 0)) return NOTHING;
    const places = people.map(({ position }) => this.placeOf(position));
    const isShown = places.every((place) => place !== null);
    return [
      [
        {
          kind: "kill",
          quest: null,
          who: [...new Set(known)].sort(),
          count: amount,
          total: people.length,
          places: isShown ? [...new Set(places)] : [],
        },
      ],
    ];
  }

  #ofSetters(check: Check, seen: ReadonlySet<string>): Ways | null {
    const key = keyOf(check);
    if (key === null) return NOTHING;
    if (seen.has(key)) return null;
    const next = new Set([...seen, key]);
    const setters = this.#setters.get(key) ?? [];
    if (setters.length === 0) return NOTHING;
    return anyOf(
      setters.map(({ scope, nodeId, action }) => this.#ofNode(scope, nodeId, next, action)),
    );
  }

  /** `by` is the action that asks, which says nothing about what came before it. */
  #ofNode(scope: Scope, nodeId: number, seen: ReadonlySet<string>, by: Action | null): Ways | null {
    const { graph, quest, speakers } = scope;
    const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
    const found = new Map<number, Ways | null>();
    const asks = (check: Check | null | undefined): Ways | null =>
      check == null ? NOTHING : this.#ofCheck(check, seen);
    /** What a conversation asks for on its way has been done before it. */
    const together = (way: Ways | null, asked: Ways | null): Ways | null =>
      allOf(speakers === null ? [way, asked] : [asked, way]);
    /** What a reply takes, and what a player says with it when there are others. */
    const says = (node: Node, reply: Reply | undefined): Ways | null =>
      allOf([
        asks(reply?.condition),
        speakers === null || reply === undefined || node.replies.length < 2
          ? NOTHING
          : [[talkWith(quest, speakers, reply.text)]],
      ]);
    const to = (id: number): Ways | null => {
      const before = found.get(id);
      if (before !== undefined) return before;
      // Whoever comes back here meanwhile goes in a circle.
      found.set(id, null);
      const node = nodes.get(id);
      if (node === undefined) return null;
      const ways = graph.edges
        .filter((edge) => edge.to === id)
        .map(({ from, port }) => {
          const source = nodes.get(from);
          if (source === undefined) return null;
          const branch = source.branches.find((one) => one.port === port)?.condition;
          const reply = source.replies.find((one) => one.port === port || one.failurePort === port);
          return allOf([
            together(allOf([to(from), [this.#byExit(source, port)]]), asks(branch)),
            says(source, reply),
          ]);
        });
      if (node.entry)
        ways.push(
          allOf([
            asks(node.trigger),
            speakers === null ? NOTHING : [[talkWith(quest, speakers, null)]],
          ]),
        );
      const own = node.actions
        .filter((action) => action !== by)
        .map((action) => ofAction(action, this.loaded));
      const all = allOf([together(anyOf(ways), asks(node.condition)), ...own.map((way) => [way])]);
      found.set(id, all);
      return all;
    };
    const node = nodes.get(nodeId);
    const reply = node?.replies.find(({ actions }) => by !== null && actions.includes(by));
    return node === undefined || reply === undefined
      ? to(nodeId)
      : allOf([to(nodeId), says(node, reply)]);
  }
}

const isEqual = ({ comparison }: Check): boolean => comparison === null || comparison === "EqualTo";

function talkWith(quest: Quest | null, speakers: readonly string[], reply: string | null): Deed {
  const who = speakers.length === 1 ? shownText(speakers[0] ?? null) : null;
  // What a player does stands in brackets before what they say, and says enough.
  const deed = /^\[[^\]]+\]/.exec(reply ?? "")?.[0];
  return { kind: "talk", quest, who, reply: deed ?? (reply === null ? null : said(reply)) };
}

function stateOf(quest: Quest, state: string | null): Way {
  return state === "succeeded"
    ? [{ kind: "end", quest }]
    : state === "failed"
      ? [{ kind: "failure", quest }]
      : state === "started"
        ? [{ kind: "start", quest }]
        : [];
}

function ofAction({ kind, value, questPart }: Action, { rows }: LoadedSnapshot): Way {
  const quest = rows.quest.get(questPart?.quest.id ?? "");
  if (quest === undefined) return [];
  if (kind === "setObjective" && value === "succeeded") return stepOf(quest, questPart);
  return kind === "setQuestState" ? stateOf(quest, value) : [];
}

function stepOf(quest: Quest, part: Check["questPart"]): Way {
  const row = quest.phases
    .find(({ number }) => number === part?.phase)
    ?.objectives.find(({ number }) => number === part?.objective);
  const title = shownText(row?.info ?? null) ?? shownText(row?.name ?? null);
  if (title === null) return [];
  return [
    {
      kind: "step",
      quest,
      phase: part?.phase ?? null,
      title: title.replace(/\.$/, ""),
      isOptional: row?.optional === true,
    },
  ];
}

/** What a check asks for and what a step of a graph changes, in the same words. */
function keyOf({
  kind,
  questPart,
  name,
  value,
}: Pick<Check | Action, "kind" | "questPart" | "name" | "value">): string | null {
  const quest = questPart?.quest.id;
  if (quest === undefined) return null;
  switch (kind) {
    case "questVariable":
    case "setQuestVariable":
      return `variable ${quest} ${name} ${value}`;
    case "questEvent":
    case "triggerQuestEvent":
      return `event ${quest} ${questPart?.event}`;
    case "questPhase":
    case "setQuestPhase":
      return `phase ${quest} ${questPart?.phase}`;
    case "questObjective":
    case "setObjective":
      return `objective ${quest} ${questPart?.phase} ${questPart?.objective} ${value}`;
    default:
      return null;
  }
}

const keyOfDeed = (one: Deed): string =>
  JSON.stringify([
    one.kind,
    one.quest?.id,
    one.kind === "step"
      ? one.title
      : one.kind === "talk"
        ? [one.who, one.reply]
        : one.kind === "kill"
          ? [one.who, one.count, one.places]
          : null,
  ]);

/** Several ways of which one is enough. */
function anyOf(asked: readonly (Ways | null)[]): Ways | null {
  const ways = asked.filter((one) => one !== null).flat();
  if (ways.length === 0) return null;
  // Several replies that all lead there are no choice.
  const said = Map.groupBy(
    ways.flat().filter((deed) => deed.kind === "talk"),
    (deed) => keyOfDeed({ ...deed, reply: null }),
  );
  const plain = ways.map((way) =>
    way.map((deed) => {
      if (deed.kind !== "talk") return deed;
      const replies = said.get(keyOfDeed({ ...deed, reply: null })) ?? [];
      return new Set(replies.map(({ reply }) => reply)).size > 1 ? { ...deed, reply: null } : deed;
    }),
  );
  // Whatever a player does in a quest comes after its start.
  const begun = new Set(
    plain.flatMap((way) =>
      way.every(({ kind }) => kind === "start") ? (way[0]?.quest ?? []) : [],
    ),
  );
  const isLater = (way: Way) =>
    way.every(({ kind, quest }) => kind !== "start" && quest !== null && begun.has(quest));
  const first = plain.filter((way) => way.length === 0 || !isLater(way));
  const keys = first.map((way) => new Set(way.map(keyOfDeed)));
  // A way that asks for more than another one doesn't help anyone.
  const least = first.filter(
    (_, at) =>
      !keys.some(
        (other, place) =>
          place !== at &&
          [...other].every((key) => keys[at]!.has(key)) &&
          (other.size < keys[at]!.size || place < at),
      ),
  );
  return least.length > MANY ? NOTHING : least;
}

/** Everything has to be done, from the first thing to the last. */
function allOf(asked: readonly (Ways | null)[]): Ways | null {
  return asked.reduce<Ways | null>(
    (before, after) =>
      before === null || after === null
        ? null
        : anyOf([before.flatMap((first) => after.map((last) => latest(first, last)))]),
    NOTHING,
  );
}

/** What says most of all that has to be done: the last thing, with the other tasks of the same time. */
function latest(first: Way, asked: Way): Way {
  // Something can ask again for what has been done.
  const done = new Set(first.map(keyOfDeed));
  const last = asked.filter((deed) => !done.has(keyOfDeed(deed)));
  const top = Math.max(0, ...[...first, ...last].map(rankOf));
  const [before, after] = [first, last].map((way) => way.filter((deed) => rankOf(deed) === top));
  const isAlongside = (one: Deed) =>
    after!.every(
      (deed) =>
        one.kind === "step" &&
        deed.kind === "step" &&
        one.quest === deed.quest &&
        one.phase === deed.phase &&
        one.title !== deed.title,
    );
  const all = after!.length === 0 ? before! : [...before!.filter(isAlongside), ...after!];
  // A conversation after the end of a quest is still to be had. One before it isn't worth a word.
  const isOver = ({ kind }: Deed) => kind === "end" || kind === "failure";
  const isTalk = ({ kind }: Deed) => kind === "talk";
  const talks = last.some(isTalk) ? last : first.some(isOver) ? first : [];
  return all.some(isOver) ? [...all, ...talks.filter(isTalk)] : all;
}

/** Nothing when one of the ways can't be told. */
function known(ways: Ways | null): Ways {
  return ways === null || ways.some((way) => way.length === 0) ? [] : ways;
}

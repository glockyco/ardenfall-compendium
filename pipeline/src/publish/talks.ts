import type {
  Action,
  Check,
  Dialogue,
  Edge,
  Node,
  Person,
  Quest,
  Reply,
} from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { NEUTRAL, passesAt, STANDINGS } from "../rules/standings.ts";
import type { SourceContext } from "./sources.ts";
import type { Beat, Talk, TalkAsk, TalkCase, TalkEffect, TalkLater, TalkLine, TalkReply, TalkTopic } from "./document.ts"; // prettier-ignore

import { atPlace } from "./at-place.ts";
import { amountOf, grouped } from "./numbers.ts";
import { type Pronouns, pronounsOf } from "./pronouns.ts";
import { CheckWording, standingOf } from "./stories.ts";
import { type Later, besidesQuests, isMarked, isPossible, isSameLater, joinedLater, marked, questsIn, whenLater } from "./later.ts"; // prettier-ignore
import { listed, shownText, unique } from "./text.ts";
import type { Wording } from "./wording.ts";

// What someone says to a player who has not begun any quest: each question with its answer. The game keeps a
// conversation as a graph, in which ways part and meet again. Here every node is told once, at the place where a player
// first hears it, and what follows after ways have met stands once below them.
//
// Every check about a quest gets the answer that a new game gives, so an answer that tells how a quest went can't get
// in. A second telling goes the other ways of these checks and keeps only what they lead to, for each quest by itself.

/** What a new character doesn't decide alone: a trait, a race, a standing, the weather. */
interface Open {
  /** Whether a plain new character passes. */
  readonly atStart: boolean;
  /** In words such as `If you're a Dwarf`, when it holds and when it doesn't. Null when nobody can word it. */
  readonly yes: string | null;
  readonly no: string | null;
  /** Below a question that needs it, such as `Needs the Mystic trait.` The others say `Only when it rains.` */
  readonly needs?: string | null;
}
type Truth = boolean | Open | "unread";

/** Checks of what a player has brought about. In a new game all of them fail. */
const LATER = new Set<Check["kind"]>([
  "questPhase",
  "questObjective",
  "questEvent",
  "dead",
  "areaCleared",
  "pickpocketed",
  "damaged",
  "globalVariable",
  "hostility",
  "enemy",
  "discount",
  "bookRead",
  "rumour",
  "never",
]);

/** What the check for a race asks besides races. */
const PEOPLE: Readonly<Record<string, string>> = {
  Male: "a man",
  Female: "a woman",
  Old: "old",
  Adult: "young",
};

/** What a writer left for later. The game shows it all the same. */
const UNWRITTEN = /^\W*PLACEHOLDER\W*$/i;

const WEATHER: Readonly<Record<string, string>> = {
  Rain: "When it rains",
  Clear: "In clear weather",
  "Clear Coast": "In clear weather",
  Cloudy: "When it's cloudy",
  Foggy: "In fog",
  Spore: "When spores are in the air",
};

/** What someone does for a player. The page tells of it in parts of its own, so these questions come last. */
const SERVICES = new Set<Action["kind"]>([
  "openShop",
  "openTraining",
  "openTravel",
  "travel",
  "openInventory",
  "repair",
  "changeHealth",
]);

/** These show a window of their own. */
const OPENS = new Set<Action["kind"]>(["openShop", "openTraining", "openTravel", "openInventory"]);

/** The first letter small, for a word that goes on with a sentence. */
const lowered = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export interface TalkContext {
  readonly loaded: LoadedSnapshot;
  /** The name of a quest that the site has. */
  readonly questName: (quest: Quest | null) => string | null;
  /** The page of an item. */
  readonly itemLink: (
    id: string,
  ) => { readonly name: string; readonly address: string | null } | null;
  /** What a player calls what a quest remembers. */
  readonly wording: Wording;
  /** Whether anything in the game leads a player to a node of a conversation. */
  readonly canHear: (dialogueId: string, node: number) => boolean;
}
export interface TalkSpeaker {
  readonly name: string | null;
  readonly gender: string | null;
  /** The group whose opinion of a player is also theirs, such as their village. */
  readonly group: string | null;
  readonly level: number;
}

/** A line that no page tells. */
export interface Untold {
  readonly name: string | null;
  readonly dialogue: string;
  readonly node: number;
  readonly line: string;
  /**
   * - `unread`: it waits behind a check that nothing here understands or has words for, which is a fault.
   * - `closed`: the game never leads a player there.
   * - `known`: the talk leaves it out on purpose, such as a farewell or what someone says after a murder.
   */
  readonly why: "unread" | "closed" | "known";
}

/** Null for someone who says nothing before a quest. What gets lost on the way goes to `untold`. */
export function talkOf(
  context: TalkContext,
  speaker: TalkSpeaker,
  dialogue: Dialogue,
  untold: Untold[],
): Talk | null {
  const teller = new Teller(context, speaker, dialogue);
  const told = teller.tell();
  const further = new Teller(context, speaker, dialogue, true);
  const later = further.tell();
  for (const { id, lines } of dialogue.graph.nodes) {
    const [line] = lines.flatMap((one) => shownText(one) ?? []);
    if (line === undefined || teller.passed.has(id) || further.passed.has(id)) continue;
    const why = !context.canHear(dialogue.id, id) ? "closed" : further.isLost(id) ? "unread" : "known"; // prettier-ignore
    untold.push({ name: speaker.name, dialogue: dialogue.id, node: id, line, why });
  }
  const talk = onlyOnce(told ?? { first: [], others: [], topics: [] });
  const quests = later === null ? [] : laterIn(later, new Set(linesIn(talk)), context.wording);
  return told === null && quests.length === 0 ? null : { who: null, ...talk, quests };
}

/** A talk as far as one telling goes. */
type Told = Omit<Talk, "who" | "quests">;

/** One of the people on a page. */
export interface TalkPerson extends TalkSpeaker {
  readonly person: Person;
  /** What sets them apart from the others of their name, the plainest first. */
  readonly traits: readonly string[];
}

const AT = /^The one ((?:in|on|at) )/;

/** What to call some of the people who share a name, such as `Woman in Westford`. Nobody stands for all of them. */
export function namesApart(
  people: readonly Pick<TalkPerson, "traits">[],
  some: readonly (Pick<TalkPerson, "traits"> | null)[] = people,
): (string | null)[] {
  const named = some.map((one) => {
    if (one === null) return null;
    const { traits } = one;
    const own = traits.find((trait) => people.filter((other) => other.traits.includes(trait)).length === 1); // prettier-ignore
    if (own !== undefined && / with /.test(own)) return own;
    const where = traits.find((trait) => AT.test(trait))?.replace(AT, " $1") ?? "";
    const sex = traits.find((trait) => /(?:man|woman)$/i.test(trait)) ?? "Person";
    return `${own === undefined || AT.test(own) ? sex : own}${where}`;
  });
  return named.map((who, at) => {
    const before = who === null ? 0 : named.slice(0, at).filter((other) => other === who).length;
    return before === 0 ? who : `${before === 1 ? "Another" : "One more"} ${lowered(who!)}`;
  });
}

/** Several conditions as one, such as `If you're old and your reputation with Bisawa is Accepted`. */
function joined(words: readonly string[], last: "and" | "or"): string {
  if (words.some(isMarked)) return joinedLater(words, last);
  const [ifs, whens] = [/^If /, /^When /].map((start) => words.filter((word) => start.test(word)));
  if (
    last === "and" &&
    ifs!.length > 0 &&
    whens!.length > 0 &&
    ifs!.length + whens!.length === words.length
  )
    return `${joined(ifs!, last)}, ${lowered(joined(whens!, last))}`;
  // "When you talk to him at the mill or in the barn" says what they have in common once.
  const [shared] = /^(?:When you talk to \w+|If you wear or hold any) /.exec(words[0] ?? "") ?? [];
  if (last === "or" && shared !== undefined && words.every((word) => word.startsWith(shared)))
    return `${shared}${listed(
      words.map((word) => word.slice(shared.length)),
      last,
    )}`;
  const isShort = last === "and" && /^(?:If|When) /.test(words[0] ?? "");
  return listed(
    words.map((word, at) => (at === 0 ? word : lowered(isShort ? word.replace(/^If /, "") : word))),
    last,
  );
}

/** The talks of the people on one page. Several of one name each have their own. */
export function publishedTalks(
  { loaded, world, link }: SourceContext,
  people: readonly TalkPerson[],
  untold: Untold[],
): Talk[] {
  const context: TalkContext = {
    loaded,
    questName: (quest) => (quest === null ? null : world.questName(quest)),
    itemLink: (id) => {
      const item = link(id);
      return item === null || item.address === null ? null : item;
    },
    wording: world.moments.wording,
    canHear: (id, node) => world.spoken(id, node).kind === "reachable",
  };
  const seen = new Set<string>();
  const found = people.flatMap((one) =>
    one.person.facts.dialogues.flatMap(({ id }) => {
      const dialogue = loaded.rows.dialogue.get(id);
      if (dialogue === undefined || dialogue.quest !== null || seen.has(id)) return [];
      seen.add(id);
      const talk = talkOf(context, one, dialogue, untold);
      const isShared = people.every(({ person }) => person.facts.dialogues.some((own) => own.id === id)); // prettier-ignore
      return talk === null ? [] : [{ talk, one, isShared }];
    }),
  );
  const named = namesApart(people, found.map(({ one, isShared }) => (isShared ? null : one))); // prettier-ignore
  const talks = found.map(({ talk }, at) => ({ ...talk, who: named[at]! }));
  // Someone with two talks, such as a merchant who also sells rides, greets a player before the questions.
  return talks.toSorted((a, b) => Number(a.first.length === 0) - Number(b.first.length === 0));
}

/** Where the telling is. */
interface Telling {
  /** The question from the list that began it. Null for the greeting. */
  readonly topic: string | null;
  /** The last thing that the player said. */
  readonly ask: string | null;
  /** The nodes on the way here. A choice that leads back to one of them only offers the rest of its replies. */
  readonly path: ReadonlySet<number>;
}

class Teller {
  readonly #nodes: ReadonlyMap<number, Node>;
  readonly #edges: ReadonlyMap<number, readonly Edge[]>;
  readonly #start: ReadonlyMap<string, string | null>;
  /** Every value that the conversation itself gives a variable while it is told. */
  readonly #set = new Map<string, Map<string, string | null>>();
  readonly #told = new Map<number, string | null>();
  /** The nodes that it came to. */
  readonly passed = new Set<number>();
  /** The nodes behind a check that it couldn't read or had no words for. */
  readonly #lost = new Set<number>();
  /** What an answer says about the need of its question, such as `With the Mystic trait`. */
  readonly #answers = new Map<string, string>();
  readonly #wording: CheckWording;
  readonly #them: Pronouns;
  readonly #numbers = new Map<string, string>();

  constructor(
    private readonly context: TalkContext,
    private readonly speaker: TalkSpeaker,
    { graph }: Dialogue,
    /** Whether it goes the ways that open once a quest goes on, too. */
    private readonly isLater = false,
  ) {
    this.#nodes = new Map(graph.nodes.map((node) => [node.id, node]));
    this.#edges = Map.groupBy(graph.edges, ({ from }) => from);
    this.#start = new Map(graph.variables.map(({ name, startValue }) => [name, startValue]));
    this.#wording = new CheckWording(context.loaded, speaker.level);
    this.#them = pronounsOf(speaker.gender);
    // A price stands in the text as `[0]`, and a step before it says how much that is.
    for (const { kind, name, from } of graph.nodes.flatMap(({ actions }) => actions))
      if (kind === "storeValue" && name !== null && from?.amount != null)
        this.#numbers.set(name, grouped(from.amount));
  }

  tell(): Told | null {
    const entries = [...this.#nodes.values()].filter(({ entry }) => entry);
    const byRank = (a: Node, b: Node) => (b.priority ?? 0) - (a.priority ?? 0) || a.id - b.id;
    const greetings = entries.filter(({ gameClass }) => /\.GreetingFlowNode$/.test(gameClass)).sort(byRank); // prettier-ignore
    const topics = entries.filter(({ gameClass }) => /\.(?:Multi)?TopicFlowNode$/.test(gameClass)).sort(byRank); // prettier-ignore

    const opening = this.#greet(greetings);
    const said = this.#topics(topics);
    if (opening.first.length === 0 && opening.others.length === 0 && said.length === 0) return null;
    return { ...opening, topics: this.#asOne(said) };
  }

  /** Whether only a check that nobody reads keeps a node out. */
  isLost(id: number): boolean {
    for (const one of this.#lost)
      for (const { to } of this.#edges.get(one) ?? []) this.#lost.add(to);
    return this.#lost.has(id);
  }
  #lose = (nodes: readonly number[]): void => {
    for (const id of nodes) this.#lost.add(id);
  };

  /**
   * The writers copy a question to give a dwarf or a friend another answer. A reader sees it once, with the answer for
   * each of them.
   */
  #asOne<T extends TalkReply>(questions: readonly T[]): T[] {
    const same = Map.groupBy(questions, ({ asks }) => asks[0]!.text);
    return [...same.values()].map((all) => {
      if (all.length === 1) return all[0]!;
      const isUsual = ({ asks }: T) => asks[0]!.needs.length === 0;
      const sorted = all.toSorted((a, b) => Number(isUsual(b)) - Number(isUsual(a)));
      const [first] = sorted;
      const cases = sorted.map((one) => ({
        when: isUsual(one) ? null : this.#whenOf(one.asks[0]!),
        beats: one.beats,
      }));
      const others = sorted.flatMap(({ asks }) => asks.slice(1));
      const own = { text: first!.asks[0]!.text, needs: [] };
      return { ...first!, asks: [own, ...others], beats: factored(cases) };
    });
  }

  /** `With the Mystic trait` for a question that needs it. */
  #whenOf({ needs }: TalkAsk): string {
    const all = needs.map((need) => this.#answers.get(need) ?? need);
    return joined(all, "and");
  }

  /** What they say when a player first speaks to them, and what they say instead to some. */
  #greet(nodes: readonly Node[]): Pick<Talk, "first" | "others"> {
    let first: Beat[] = [];
    const others: { when: string; lines: TalkLine[] }[] = [];
    for (const again of [false, true]) {
      let isDone = false;
      /** Who doesn't hear the usual greeting. Null when everyone does. */
      let otherwise: string | null = null;
      for (const node of nodes) {
        const truth = this.#truth(node.condition, again);
        if (truth === "unread") this.#lose([node.id]);
        if (truth === false || truth === "unread") continue;
        const isPlain = truth === true || truth.atStart;
        if (isPlain && isDone && otherwise === null) continue;
        if (!isDone && typeof truth === "object" && truth.atStart && !isMarked(truth.no ?? "")) otherwise = truth.no; // prettier-ignore
        if (!again && isPlain && !isDone) {
          first = this.#follow(node.id, null, {
            topic: null,
            ask: null,
            path: new Set(),
          });
          isDone = true;
          continue;
        }
        const rest = isDone && isPlain ? otherwise : null;
        if (rest !== null && truth === true) otherwise = null;
        const words = rest ?? (isPlain ? "When you come back" : (truth as Open).yes);
        const lines = this.#linesFrom(node);
        if (isPlain) isDone = true;
        if (words === null) this.#lose([node.id]);
        if (words === null || lines.length === 0) continue;
        // The same words at the first meeting and later are one greeting.
        if (JSON.stringify(first).includes(JSON.stringify(lines).slice(1, -1))) continue;
        const isTwice = others.some(({ when }) => isSameLater(when, words));
        others.push({ when: !isTwice ? words : isMarked(words) ? joined([words, "When you come back"], "and") : `${words}, when you come back`, lines }); // prettier-ignore
      }
    }
    return { first, others: unique(others, (one) => JSON.stringify(one.lines)) };
  }

  /** The words of a greeting and what follows them without an answer of the player. */
  #linesFrom(node: Node): TalkLine[] {
    const lines: TalkLine[] = [];
    const passed = new Set<number>();
    for (let at: Node | undefined = node; at !== undefined && !passed.has(at.id);) {
      passed.add(at.id);
      this.passed.add(at.id);
      lines.push(...this.#lines(at));
      if (at.replies.length > 0 || at.branches.length > 0) break;
      const next: number | undefined = this.#edges.get(at.id)?.[0]?.to;
      at = next === undefined ? undefined : this.#nodes.get(next);
    }
    return lines;
  }

  #topics(nodes: readonly Node[]): TalkTopic[] {
    /** A question that isn't open to everyone comes after the others, which then hold what both lead to. */
    const asked = nodes.flatMap((node) =>
      node.replies.map((reply) => ({ node, reply, truth: this.#gate(node, reply) })),
    );
    const found: (TalkTopic & { at: number; targets: string; isService: boolean })[] = [];
    for (const { node, reply, truth } of asked)
      if (truth === "unread") this.#lose(this.#targets(node.id, reply.port));
    const waiting = new Set(asked.filter(({ truth }) => truth !== false && truth !== "unread"));
    const isSpecial = ({ truth, reply }: (typeof asked)[number]) =>
      (typeof truth === "object" && !truth.atStart) || reply.check !== null;
    for (let isNew = true; isNew;) {
      isNew = false;
      const ready = [...waiting].sort((a, b) => Number(isSpecial(a)) - Number(isSpecial(b)));
      for (const one of ready) {
        // An answer to a special question can open a plain one, which comes first then.
        if (isNew && isSpecial(one)) break;
        const { node, reply, truth } = one;
        const after = this.#after([node.condition, reply.condition]);
        if (after === undefined) continue;
        waiting.delete(one);
        isNew = true;
        const ask = this.#ask(reply.text);
        if (ask === null) continue;
        const needs = this.#needs(truth, reply);
        if (needs === undefined) this.#lose(this.#targets(node.id, reply.port));
        if (needs == null) continue;
        const targets = JSON.stringify(this.#targets(node.id, reply.port));
        const same = found.find((other) => other.targets === targets && targets !== "[]");
        if (same !== undefined) {
          if (!same.asks.some((other) => other.text === ask)) same.asks.push({ text: ask, needs });
          continue;
        }
        const path = new Set([node.id]);
        const beats = this.#answer(node, reply, null, { topic: ask, ask, path });
        const isService = this.#targets(node.id, reply.port).some((to) => this.#serves(to));
        if (beats.length === 0) continue;
        found.push({
          asks: [{ text: ask, needs }],
          after,
          beats,
          at: asked.indexOf(one),
          targets,
          isService,
        });
      }
    }
    const plain = found
      .sort((a, b) => Number(a.isService) - Number(b.isService) || a.at - b.at)
      .map(({ asks, after, beats }) => ({ asks, after, beats }));
    return unique(plain, ({ asks, beats }) => JSON.stringify([asks[0]?.text, beats]));
  }

  /** Under which question a player has to have heard something first. Undefined while nothing has told it. */
  #after(checks: readonly (Check | null)[]): string | null | undefined {
    let after: string | null = null;
    const look = (check: Check | null): boolean => {
      if (check === null) return true;
      if (check.kind === "all" && !check.negated) return check.checks.every(look);
      if (check.kind === "any" && !check.negated) return check.checks.some(look);
      if (!isVariable(check) || this.#atStart(check) || this.#isDeed(check)) {
        const truth = this.#truth(check, null);
        return truth !== false && truth !== "unread";
      }
      const wanted = [...(this.#set.get(variableOf(check)) ?? [])].find(
        ([value]) => compares(check, value) !== check.negated,
      );
      if (wanted === undefined) return false;
      after = wanted[1];
      return true;
    };
    return checks.every(look) ? after : undefined;
  }

  #startOf({ kind, name, questPart }: Check): string | null {
    if (kind === "graphVariable") return this.#start.get(name ?? "") ?? null;
    const quest = this.context.loaded.rows.quest.get(questPart?.quest.id ?? "");
    return quest?.graph?.variables.find((one) => one.name === name)?.startValue ?? null;
  }

  #atStart = (check: Check): boolean => compares(check, this.#startOf(check)) !== check.negated;

  /** Whether a player ever sees a question or a reply. Variables of the conversation wait for `#after`. */
  #gate(node: Node, reply: Reply): Truth {
    return allOf([
      this.#truth(node.condition, null, true),
      this.#truth(reply.condition, null, true),
    ]);
  }

  /**
   * What stands before a reply, such as `Mystic` or `Speech 20`. Null when nobody can ever say it, and undefined when
   * nothing has words for it.
   */
  #needs(truth: Truth, { check }: Reply): string[] | null | undefined {
    const needs: string[] = [];
    if (typeof truth === "object" && !truth.atStart) {
      const { yes } = truth;
      if (yes === null) return undefined;
      const need = truth.needs ?? (isMarked(yes) ? yes : `Only ${lowered(yes)}.`);
      this.#answers.set(need, yes);
      needs.push(need);
    }
    if (check !== null) {
      const words = this.#wording.of(check);
      if (words.isImpossible) return null;
      if (words.text !== null) {
        const need = `Needs ${words.text}.`;
        const who = /^(an? )(.+) character$/.exec(words.text);
        const isSex = who !== null && /^(?:fe)?male$/.test(who[2]!);
        this.#answers.set(need, who === null ? `With ${words.text}` : `If you're ${isSex ? "" : who[1]!}${who[2]!}`); // prettier-ignore
        if (!needs.includes(need)) needs.push(need);
      }
    }
    return needs;
  }

  #targets = (id: number, port: string | null): number[] =>
    (this.#edges.get(id) ?? []).filter((edge) => port === null || edge.port === port || edge.port === null).map(({ to }) => to); // prettier-ignore

  /** What follows a reply, down to `stop`. */
  #answer(node: Node, reply: Reply, stop: number | null, telling: Telling): Beat[] {
    const beats = this.#effects(reply.actions, telling);
    for (const to of this.#targets(node.id, reply.port))
      beats.push(...this.#follow(to, stop, telling));
    if (reply.failurePort !== null && reply.check !== null) {
      const failed = this.#targets(node.id, reply.failurePort).flatMap((to) =>
        this.#follow(to, stop, telling),
      );
      if (failed.length > 0) return [{ kind: "cases", cases: [{ when: null, beats }, { when: "If you fail the check", beats: failed }] }]; // prettier-ignore
    }
    return beats;
  }

  /** Everything from a node on, down to `stop`, where several ways go on as one. */
  #follow(id: number, stop: number | null, from: Telling): Beat[] {
    const beats: Beat[] = [];
    const path = new Set(from.path);
    const telling: Telling = { ...from, path };
    let at: number | undefined = id;
    while (at !== undefined && at !== stop) {
      const node = this.#nodes.get(at);
      if (node === undefined || path.has(at)) break;
      if (this.#told.has(at) && this.#speaks(at)) {
        const ask = this.#told.get(at) ?? null;
        if (ask !== null && ask !== from.ask) beats.push({ kind: "asked", ask });
        break;
      }
      path.add(at);
      this.#told.set(at, from.ask);
      this.passed.add(at);
      const lines = this.#lines(node);
      if (lines.length > 0) beats.push({ kind: "says", lines });
      beats.push(...this.#effects(node.actions, telling));
      // What they say when a player closes the shop or the list of rides is no answer.
      if (node.actions.some(({ kind }) => OPENS.has(kind))) break;
      if (node.replies.length > 0) {
        const { told, join } = this.#replies(node, stop, telling);
        if (told.length > 0) beats.push({ kind: "replies", replies: told });
        at = join;
      } else if (node.branches.length > 0) {
        const { cases, join } = this.#cases(node, stop, telling);
        beats.push(...cases);
        at = join;
      } else {
        // The game starts several steps at once, of which one goes on talking.
        const next = this.#targets(at, null);
        at = next.find((to) => this.#speaksLater(to)) ?? next[0];
      }
    }
    return merged(beats);
  }

  #replies(node: Node, stop: number | null, telling: Telling) {
    const open = node.replies.flatMap((reply) => {
      const truth = allOf([this.#truth(reply.condition, null, true)]);
      if (truth === "unread") this.#lose(this.#targets(node.id, reply.port));
      if (truth === false || truth === "unread" || !this.#canBe(reply.condition)) return [];
      const needs = this.#needs(truth, reply);
      const text = this.#ask(reply.text);
      if (needs === undefined) this.#lose(this.#targets(node.id, reply.port));
      return needs == null || text === null ? [] : [{ reply, needs, text }];
    });
    const targets = (reply: Reply) => this.#targets(node.id, reply.port);
    const same = Map.groupBy(open, ({ reply }) => JSON.stringify([targets(reply), reply.actions]));
    const ways = [...same.values()];
    const join = this.#join(
      ways.map(([first]) => targets(first!.reply)),
      stop,
      telling,
    );
    const told: TalkReply[] = ways.map((way) => ({
      asks: way.map(({ text, needs }) => ({ text, needs })),
      beats: this.#answer(node, way[0]!.reply, join ?? stop, { ...telling, ask: way[0]!.text }),
    }));
    const isBack = ways.map(([first]) =>
      targets(first!.reply).some((to) => this.#leads(to, node.id)),
    );
    const kept = told.filter(({ beats, asks }, at) => {
      if (asks.some(({ needs }) => needs.length > 0)) return true;
      if (beats.length === 0) return false;
      // "I had other questions." ends a list of questions, and "Ask away." is all that anyone says to it.
      const [only] = beats;
      const isEnd = isBack.includes(true) && !isBack[at] && beats.length === 1;
      return !(isEnd && only!.kind === "says" && only!.lines.length === 1);
    });
    return { told: this.#asOne(kept), join };
  }

  /** Whether the conversation itself can give a variable the value that a reply asks for. */
  #canBe(check: Check | null): boolean {
    if (check === null) return true;
    if (check.kind === "all") return check.checks.every((one) => this.#canBe(one));
    if (check.kind === "any") return check.checks.some((one) => this.#canBe(one));
    return !isVariable(check) || this.#atStart(check) || this.#sets(check) || this.#isDeed(check);
  }

  /** Whether a player brings it about elsewhere in a quest, which only the second telling goes into. */
  #isDeed = (check: Check): boolean =>
    this.isLater && check.kind === "questVariable" && !this.#sets(check);

  #sets = (check: Check): boolean =>
    [...this.#nodes.values()].some(({ actions, replies }) =>
      [...actions, ...replies.flatMap((reply) => reply.actions)].some(
        (action) =>
          isSetting(action) &&
          variableOf(action) === variableOf(check) &&
          compares(check, action.value) !== check.negated,
      ),
    );

  /** Where someone answers one player so and another one so. */
  #cases(node: Node, stop: number | null, telling: Telling) {
    const ways: { when: string | null; to: number[] }[] = [];
    const isChance = node.branches.every(({ condition }) => condition?.kind === "chance");
    if (isChance) {
      for (const { port } of node.branches)
        ways.push({ when: "", to: this.#targets(node.id, port) });
    } else {
      const byStanding = this.#byStanding(node);
      if (byStanding !== null) ways.push(...byStanding);
      else {
        let isDone = false;
        let otherwise: string | null = null;
        /** What an earlier branch has taken for itself. */
        const taken: string[] = [];
        const add = (when: string, to: number[]) => {
          if (!isMarked(when) || isPossible(joined([when, ...taken], "and")))
            ways.push({ when, to });
        };
        const tested = node.branches.filter(({ condition }) => condition !== null);
        for (const { port, condition } of [
          ...tested,
          ...node.branches.filter(({ condition }) => condition === null),
        ]) {
          const to = this.#targets(node.id, port);
          const truth = this.#truth(condition, null);
          if (truth === "unread") this.#lose(to);
          if (truth === false || truth === "unread" || to.length === 0) continue;
          if (isDone) {
            // Only who fails the check of the usual way comes to the next one.
            if (otherwise === null) break;
            const more = typeof truth === "object" && !truth.atStart ? truth.yes : null;
            const isWorded = truth === true || (typeof truth === "object" && truth.atStart);
            if (!this.isLater || isWorded) add(otherwise, to);
            else if (more !== null) add(joined([otherwise, more], "and"), to);
            if (!this.isLater || truth === true) break;
            if (typeof truth === "object" && truth.no !== null)
              otherwise = joined([otherwise, truth.no], "and");
            continue;
          }
          if (truth === true || truth.atStart) {
            ways.unshift({ when: null, to });
            isDone = true;
            if (truth === true) break;
            otherwise = truth.no;
          } else if (truth.yes !== null) add(truth.yes, to);
          else this.#lose(to);
          if (typeof truth === "object" && truth.no !== null && isMarked(truth.no))
            taken.push(truth.no);
        }
      }
    }
    const byTarget = [...Map.groupBy(ways, ({ to }) => JSON.stringify(to)).values()].map((same) => same.find(({ when }) => when === null) ?? same[0]!); // prettier-ignore
    if (byTarget.length <= 1) return { cases: [] as Beat[], join: byTarget[0]?.to[0] };
    const join = this.#join(
      byTarget.map(({ to }) => to),
      stop,
      telling,
    );
    const cases = byTarget.map(({ when, to }) => ({
      when: when === "" ? null : when,
      beats: to.flatMap((each) => this.#follow(each, join ?? stop, telling)),
    }));
    const kept = cases.filter(({ beats }) => beats.length > 0);
    const told: Beat[] = isChance
      ? kept.length === 0
        ? []
        : [{ kind: "chance", cases: kept }]
      : factored(kept);
    return { cases: told, join };
  }

  /** The ways of a node that has one for each standing. */
  #byStanding(node: Node): { when: string | null; to: number[] }[] | null {
    const kinds = new Set(node.branches.map(({ condition }) => condition?.kind));
    if (kinds.size !== 1 || !kinds.has("relationship") || node.branches.length < 4) return null;
    const atStep = STANDINGS.map((_, step) => {
      const branch = node.branches.find(({ condition }) => condition !== null && passesAt(condition, step) === true); // prettier-ignore
      return branch === undefined ? [] : this.#targets(node.id, branch.port);
    });
    const usual = JSON.stringify(atStep[NEUTRAL]);
    const groups = Map.groupBy(STANDINGS.map((_, step) => step), (step) => JSON.stringify(atStep[step])); // prettier-ignore
    return [...groups]
      .map(([to, steps]) => {
        const names = steps.map((step) => STANDINGS[step]!.name);
        const range =
          steps.length === 1
            ? names[0]!
            : steps.at(-1) === STANDINGS.length - 1
              ? `${names[0]} or better`
              : steps[0] === 0
                ? `${names.at(-1)} or worse`
                : listed(names, "or");
        return { when: to === usual ? null : this.#ifStanding(null, range), to: JSON.parse(to) as number[] }; // prettier-ignore
      })
      .filter(({ to }) => to.length > 0)
      .sort((a, b) => Number(a.when !== null) - Number(b.when !== null));
  }

  #ifStanding = (faction: string | null, range: string) =>
    `If your reputation with ${faction ?? this.speaker.group ?? this.#them.object} is ${range}`;

  /** The first node that more than one way comes to in any case. What follows there is told once, below all of them. */
  #join(ways: readonly (readonly number[])[], stop: number | null, { path }: Telling) {
    const sure = ways.map(
      (to) => new Set(to.flatMap((id) => [...(this.#sure(id, stop, path) ?? [])])),
    );
    const count = (id: number) => sure.filter((seen) => seen.has(id)).length;
    const shared = [...new Set(sure.flatMap((seen) => [...seen]))].filter(
      (id) => count(id) > 1 && !this.#told.has(id) && this.#speaksLater(id),
    );
    const most = Math.max(0, ...shared.map(count));
    // The nodes of a way stand in the order in which it comes to them.
    return shared.find((id) => count(id) === most);
  }

  /** The nodes that a player comes to from here whatever they say. Null when it leads back to where they were. */
  #sure(id: number, stop: number | null, path: ReadonlySet<number>): ReadonlySet<number> | null {
    if (id === stop || path.has(id)) return null;
    const node = this.#nodes.get(id);
    const further = new Set([...path, id]);
    const next = (this.#edges.get(id) ?? []).map(({ to }) => this.#sure(to, stop, further));
    const ways = next.filter((way) => way !== null);
    if (next.length > 0 && ways.length === 0) return new Set([id]);
    const isChoice = (node?.replies.length ?? 0) > 0;
    const [first = new Set<number>(), ...others] = ways;
    const following = isChoice
      ? [...first].filter((one) => others.every((way) => way.has(one)))
      : ways.flatMap((way) => [...way]);
    return new Set([id, ...following]);
  }

  #leads(from: number, to: number): boolean {
    const seen = new Set([from]);
    for (const id of seen) for (const next of this.#edges.get(id) ?? []) seen.add(next.to);
    return from !== to && seen.has(to);
  }

  #speaks = (id: number) => {
    const node = this.#nodes.get(id);
    return node !== undefined && (this.#lines(node).length > 0 || node.replies.length > 0);
  };

  #serves(id: number): boolean {
    const seen = new Set([id]);
    for (const one of seen) {
      if (this.#nodes.get(one)?.actions.some(({ kind }) => SERVICES.has(kind))) return true;
      for (const next of this.#edges.get(one) ?? []) seen.add(next.to);
    }
    return false;
  }

  #speaksLater(id: number): boolean {
    const seen = new Set([id]);
    for (const one of seen) {
      if (this.#speaks(one)) return true;
      for (const next of this.#edges.get(one) ?? []) seen.add(next.to);
    }
    return false;
  }

  #effects(actions: readonly Action[], { topic }: Telling): Beat[] {
    const { loaded, itemLink, questName } = this.context;
    const { rows } = loaded;
    const { subject, isPlural } = this.#them;
    const He = subject.charAt(0).toUpperCase() + subject.slice(1);
    const s = isPlural ? "" : "s";
    const effects: TalkEffect[] = [];
    const tell = (text: string, more: Partial<TalkEffect> = {}) =>
      effects.push({ text, item: null, quest: null, ...more });
    for (const action of actions) {
      const { kind, amount, who, subjects, value, questPart } = action;
      if (isSetting(action)) {
        const known = this.#set.get(variableOf(action)) ?? new Map<string, string | null>();
        if (value !== null && !known.has(value)) known.set(value, topic);
        this.#set.set(variableOf(action), known);
      }
      const by = `${(amount ?? 0) > 0 ? "+" : ""}${grouped(amount ?? 0)}`;
      if (kind === "changeRelationship" && who?.role === "speaker" && amount)
        tell(`${by} reputation with ${this.speaker.name ?? this.#them.object}`);
      if (kind === "changeFactionStanding" && amount) {
        const faction = subjects.flatMap(({ id }) => shownText(rows.faction.get(id)?.name ?? null) ?? [])[0]; // prettier-ignore
        if (faction !== undefined) tell(`${by} reputation with ${faction}`); // prettier-ignore
      }
      if (kind === "startFight" && who?.role === "speaker") tell(`${He} attack${s} you`);
      if ((kind === "giveItem" || kind === "takeItem") && who?.role === "player")
        for (const { id } of subjects) {
          const item = itemLink(id);
          if (item !== null) tell(`${kind === "giveItem" ? "You get" : "You hand over"} ${amountOf(item.name, Math.abs(amount ?? 1))}`, { item }); // prettier-ignore
        }
      if (kind === "changeMoney" && who?.role === "player" && amount)
        tell(`You ${amount > 0 ? "get" : "pay"} ${grouped(Math.abs(amount))} ${this.#wording.currency()}`); // prettier-ignore
      if (kind === "setQuestState" && value === "started") {
        const quest = questName(rows.quest.get(questPart?.quest.id ?? "") ?? null);
        if (quest !== null) tell(`Starts "${quest}"`, { quest });
      }
    }
    return effects.length === 0 ? [] : [{ kind: "effects", effects }];
  }

  /** The words of a player. Null when nothing is left of them. */
  #ask(text: string): string | null {
    const words = this.#plain(text).replace(/\*/g, "").replace(/[{}%]/g, "").trim();
    return words === "" || UNWRITTEN.test(words) ? null : words;
  }

  #plain(text: string): string {
    return (shownText(text) ?? "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/\u2026/g, "...")
      .replace(/[\u2013\u2014]/g, "-")
      .replaceAll("[player]", "[your name]")
      .replace(/\[player shortrace\]/g, "[your race]")
      .replace(/\[npc(?: full)?\]/g, this.speaker.name ?? "")
      .replace(/\[\d+\]/g, (place) => this.#numbers.get(place) ?? place);
  }

  /** Each paragraph, with what someone does while they speak set apart. */
  #lines({ lines, speakers }: Node): TalkLine[] {
    const { rows } = this.context.loaded;
    const isOther = speakers.length > 0 && speakers.every(({ role }) => role !== "speaker");
    const speaker = !isOther ? null : (speakers.map(({ name, ref }) => shownText(name ?? rows.person.get(ref?.id ?? "")?.facts.name ?? null)).find((one) => one !== null) ?? null); // prettier-ignore
    return lines
      .flatMap((line) => line.split("\n"))
      .flatMap((line) => {
        const parts = this.#plain(line)
          .replace(NOTE, "")
          // The writers left some places open, such as "[measurement unit]".
          .replace(/[^.!?*]*\[(?!your (?:name|race)\])[^\]]*\][^.!?*]*[.!?]*/g, " ")
          .split("*")
          .flatMap((text, at) => {
            const plain = text.replace(/[{}%]/g, "").replace(/\s+/g, " ").trim();
            return plain === "" || UNWRITTEN.test(plain)
              ? []
              : [{ text: plain, isAct: at % 2 === 1 }];
          });
        return parts.length === 0 ? [] : [{ speaker, parts }];
      });
  }

  #isNever = (questId: string | undefined): boolean =>
    this.context.loaded.rows.quest.get(questId ?? "")?.disabled === true;

  /** The name of someone else. Null for one whom no name or only a quest that never comes tells. */
  #nameOf(who: Check["who"]): string | null {
    const { person, quest } = this.context.loaded.rows;
    if (who === null || this.#isNever(who.quest?.id)) return null;
    const object = quest.get(who.quest?.id ?? "")?.objects.find(({ number }) => number === who.questObject); // prettier-ignore
    return shownText(person.get((who.ref ?? object?.people[0])?.id ?? "")?.facts.name ?? null);
  }

  /** `name` is null when it is about where the talk itself takes place. */
  #talkingAt(where: string, name: string | null): Open {
    const { object } = this.#them;
    return name === null
      ? { atStart: false, yes: `When you talk to ${object} ${where}`, no: `When you talk to ${object} elsewhere` } // prettier-ignore
      : { atStart: false, yes: `While ${name} is ${where}`, no: `While ${name} isn't ${where}` };
  }

  /** What a check says about a player in a new game. `again` is null where both the first talk and a later one come by. */
  #truth(check: Check | null, again: boolean | null, isGate = false): Truth {
    if (check === null) return true;
    if (check.kind === "all" || check.kind === "any") {
      const parts = check.checks.map((one) => this.#truth(one, again, isGate));
      return negate(check.kind === "all" ? allOf(parts) : anyOf(parts), check.negated);
    }
    return negate(this.#plainTruth(check, again, isGate), check.negated);
  }

  #plainTruth(check: Check, again: boolean | null, isGate: boolean): Truth {
    const { kind, value, who, subjects, amount } = check;
    const { loaded } = this.context;
    if (
      kind === "questState" ||
      kind === "questVariable" ||
      kind === "questPhase" ||
      kind === "questObjective"
    ) {
      const quest = loaded.rows.quest.get(check.questPart?.quest.id ?? "") ?? null;
      const name = this.context.questName(quest);
      // An answer can tell a player something that opens another question.
      if (kind === "questVariable" && isGate && this.#sets(check)) return !check.negated;
      const atStart = kind === "questState" ? value === "unstarted" : kind === "questVariable" && compares(check, this.#startOf(check)); // prettier-ignore
      if (!this.isLater || name === null) return atStart;
      const [yes, no] = [true, false].map((is) => marked(laterOf(name, check, is)));
      return { atStart, yes: yes!, no: no! };
    }
    if (LATER.has(kind)) return false;
    switch (kind) {
      case "once":
        return true;
      case "alreadySpoken": {
        // The game notes the first talk when it ends, so nothing in it counts as another one.
        const { object } = this.#them;
        if (who?.role === "speaker" || who?.role === "player")
          return again ?? { atStart: false, yes: "When you come back", no: `The first time you talk to ${object}` }; // prettier-ignore
        const name = this.#nameOf(who);
        return name === null
          ? this.#isNever(who?.quest?.id) ? false : "unread"
          : { atStart: false, yes: `If you've talked to ${name}`, no: `If you haven't talked to ${name} yet` }; // prettier-ignore
      }
      case "atPlace": {
        const place = shownText(loaded.rows.place.get(subjects[0]?.id ?? "")?.name ?? null);
        return place === null ? "unread" : this.#talkingAt(atPlace(place), null);
      }
      case "atQuestLocation": {
        const quest = loaded.rows.quest.get(check.questPart?.quest.id ?? "");
        const object = quest?.objects.find(({ number }) => number === check.questPart?.questObject);
        // A quest that the game never creates has no objects, and the check then fails for everyone.
        if (this.#isNever(quest?.id) || object?.places.length === 0) return false;
        if (quest === undefined || object?.name == null) return "unread";
        const where = this.context.wording.where(object.name, quest.name ?? "");
        if (value === "Discovered")
          return { atStart: false, yes: `If you've been ${where}`, no: `If you haven't been ${where} yet` }; // prettier-ignore
        const isHere = who?.role === "speaker" || who?.role === "player";
        return this.#talkingAt(where, isHere ? null : this.#nameOf(who));
      }
      case "faction":
        // No step of the game lets a player join one.
        return who?.role === "player" ? false : "unread";
      case "effect": {
        const names = subjects.flatMap(({ id }) => shownText(loaded.rows.effect.get(id)?.name ?? null) ?? []); // prettier-ignore
        const isKnown = names.length > 0 && who?.role === "player" && check.comparison === null;
        return isKnown ? { atStart: false, yes: `While you have the effect ${listed(names, "or")}`, no: null } : "unread"; // prettier-ignore
      }
      case "graphVariable":
        // The questions wait until something has set it, and the replies know what can.
        return isGate ? !check.negated : compares(check, this.#startOf(check));
      case "race": {
        const text = this.#wording.of(check).text;
        const long = check.names.map((name) => PEOPLE[name]).find((words) => words !== undefined);
        const words = long ?? text?.replace(/ character$/, "") ?? null;
        const atStart = check.names.includes("Adult");
        return { atStart, yes: words && `If you're ${words}`, no: null, needs: text && `Needs ${text}.` }; // prettier-ignore
      }
      case "trait": {
        const { text, isImpossible } = this.#wording.of(check);
        if (isImpossible) return false;
        return { atStart: false, yes: text && `With ${text}`, no: null, needs: text && `Needs ${text}.` }; // prettier-ignore
      }
      case "stat": {
        const stat = shownText(loaded.rows.stat.get(subjects[0]?.id ?? "")?.name ?? null);
        if (stat === null) return "unread";
        // The game has lines for someone of the least Intellect. Nobody else fails these.
        if (amount === 1 && check.comparison === "EqualTo") return { atStart: false, yes: `With ${stat} 1`, no: null }; // prettier-ignore
        if (amount === 1 && check.comparison === "GreaterThan") return { atStart: true, yes: null, no: `With ${stat} 1` }; // prettier-ignore
        const text = this.#wording.of(check).text;
        return text === null
          ? "unread"
          : { atStart: false, yes: `With ${text}`, no: null, needs: `Needs ${text}.` };
      }
      case "relationship":
      case "factionStanding": {
        const faction = kind === "relationship" ? null : shownText(loaded.rows.faction.get(subjects[0]?.id ?? "")?.name ?? null); // prettier-ignore
        if (kind === "relationship" ? who?.role !== "speaker" : faction === null) return "unread";
        const range = standingOf((step) => passesAt(check, step) === true);
        const fails = standingOf((step) => passesAt(check, step) === false);
        return {
          atStart: passesAt(check, NEUTRAL) === true,
          yes: range && this.#ifStanding(faction, range),
          no: fails && this.#ifStanding(faction, fails),
        };
      }
      case "weather": {
        const words = [...new Set(check.names)].map((name) => WEATHER[name]);
        const isKnown = words.length > 0 && words.every((word) => word !== undefined);
        return isKnown ? { atStart: false, yes: joined(words as string[], "or"), no: null } : "unread"; // prettier-ignore
      }
      case "time": {
        if (check.during === null) return "unread";
        const { from, to } = check.during;
        return { atStart: false, yes: `Between ${clock(from)} and ${clock(to)}`, no: null };
      }
      case "packageFlag": {
        if (value !== "Working") return "unread";
        const { subject, isPlural } = this.#them;
        return {
          atStart: true,
          yes: null,
          no: `When ${subject} ${isPlural ? "aren't" : "isn't"} working`,
        };
      }
      case "money":
        return amount === null ? "unread" : { atStart: true, yes: null, no: `If you have less than ${this.#wording.of({ ...check, negated: false }).text}` }; // prettier-ignore
      case "item": {
        const words = who?.role === "player" ? this.#wording.of(check).text : null;
        const isMissing = subjects.length > 0 && subjects.every(({ id }) => this.context.itemLink(id) === null); // prettier-ignore
        // Nobody can show what nobody can get.
        if (words !== null && isMissing) return false;
        return words === null
          ? "unread"
          : { atStart: false, yes: `If you have ${words}`, no: null, needs: `Needs ${words}.` };
      }
      case "equipped": {
        const names = subjects.flatMap(({ id }) => shownText(loaded.rows.item.get(id)?.name ?? null) ?? []); // prettier-ignore
        // What all gloves have in common is no item that a player finds.
        const isKind = names.length > 0 && names.every((name) => /\bBASE\b/.test(name));
        if (isKind) {
          const kinds = names.map((name) => name.replace(/\s*\bBASE\b\s*/, "").toLowerCase());
          return {
            atStart: false,
            yes: `If you wear or hold any ${listed(kinds, "or")}`,
            no: null,
          };
        }
        return names.length === 0 ? "unread" : { atStart: false, yes: `If you wear ${listed(names, "or")}`, no: null }; // prettier-ignore
      }
      default:
        return "unread";
    }
  }
}

const isVariable = ({ kind }: Check) => kind === "graphVariable" || kind === "questVariable";
const isSetting = ({ kind }: Action) => kind === "setGraphVariable" || kind === "setQuestVariable";
/** A variable belongs to the conversation or to a quest, and two of them can share a name. */
const variableOf = ({ name, questPart }: Pick<Check, "name" | "questPart">) => `${questPart?.quest.id ?? ""} ${name}`; // prettier-ignore

const clock = (hour: number) => hour % 24 === 0 ? "midnight" : `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, "0")}`; // prettier-ignore

/** Whether a variable with this value passes, without the negation. */
function compares({ comparison, value, amount }: Check, has: string | null): boolean {
  if (value !== null) return (has ?? "False").toLowerCase() === value.toLowerCase();
  const number = Number(has ?? 0);
  if (amount === null || Number.isNaN(number)) return false;
  if (comparison === "GreaterThan") return number > amount;
  if (comparison === "GreaterOrEqualTo") return number >= amount;
  if (comparison === "LessThan") return number < amount;
  if (comparison === "LessOrEqualTo") return number <= amount;
  return number === amount;
}

function negate(truth: Truth, isNegated: boolean): Truth {
  if (!isNegated || truth === "unread") return truth;
  if (typeof truth === "boolean") return !truth;
  return { atStart: !truth.atStart, yes: truth.no, no: truth.yes };
}

function allOf(parts: readonly Truth[]): Truth {
  if (parts.some((part) => part === false)) return false;
  if (parts.some((part) => part === "unread")) return "unread";
  const open = parts.filter((part) => typeof part === "object");
  if (open.length === 0) return true;
  if (open.length === 1) return open[0]!;
  // What a plain character passes needs no word.
  const isLater = open.some(({ yes, no }) => isMarked(yes ?? no ?? ""));
  const special = open.filter(({ atStart, yes }) => !atStart || (isLater && yes !== null && isMarked(yes))); // prettier-ignore
  const refusals = open.flatMap(({ no }) => (no !== null && isMarked(no) ? [no] : []));
  const words = special.map(({ yes }) => yes);
  return {
    atStart: open.every(({ atStart }) => atStart),
    ...(special.length === 1 && special[0]!.needs !== undefined && { needs: special[0]!.needs }),
    yes: words.includes(null) || words.length === 0 ? null : joined(words as string[], "and"), // prettier-ignore
    // Any of them can fail, but only a quest needs no word about which.
    no:
      refusals.length === 0 ? null : refusals.length === 1 ? refusals[0]! : joined(refusals, "or"),
  };
}

function anyOf(parts: readonly Truth[]): Truth {
  if (parts.some((part) => part === true)) return true;
  const open = unique(parts.filter((part) => typeof part === "object"), (part) => JSON.stringify(part)); // prettier-ignore
  if (open.length === 0) return parts.some((part) => part === "unread") ? "unread" : false;
  if (open.length === 1) return open[0]!;
  const words = open.map(({ yes }) => yes);
  return {
    atStart: open.some(({ atStart }) => atStart),
    yes: words.includes(null) ? null : joined(words as string[], "or"), // prettier-ignore
    no: open.every(({ no }) => no !== null && isMarked(no)) ? joined(open.map(({ no }) => no!), "and") : null, // prettier-ignore
  };
}

/** What a check asks of a quest. `False` is what a new game gives, so its opposite is the deed. */
function laterOf(
  quest: string,
  { kind, name, value, amount, questPart }: Check,
  is: boolean,
): Later {
  // prettier-ignore
  if (kind === "questState") return { quest, state: value ?? "", is };
  if (kind !== "questVariable") return { quest, deed: `${kind === "questPhase" ? "phase" : "task"} ${[questPart?.phase, questPart?.objective].filter((one) => one != null).join(".")}`, is }; // prettier-ignore
  const isNot = value?.toLowerCase() === "false";
  const wanted = isNot || value?.toLowerCase() === "true" ? "" : ` is ${value ?? amount}`;
  return { quest, deed: `${name}${wanted}`, is: is !== isNot };
}

/** Lines that follow each other as one beat. */
function merged(beats: readonly Beat[]): Beat[] {
  const all: Beat[] = [];
  for (const beat of beats) {
    const last = all.at(-1);
    if (beat.kind === "says" && last?.kind === "says")
      all[all.length - 1] = { kind: "says", lines: [...last.lines, ...beat.lines] };
    else if (beat.kind === "effects" && last?.kind === "effects")
      all[all.length - 1] = { kind: "effects", effects: [...last.effects, ...beat.effects] };
    else all.push(beat);
  }
  return all;
}

/** The cases with the lines that all of them end with once below them. */
function factored(cases: readonly TalkCase[]): Beat[] {
  if (cases.length === 0) return [];
  const ends: TalkLine[] = [];
  const bodies = cases.map(({ beats }) => [...beats]);
  const lastOf = (beats: readonly Beat[]) => {
    const last = beats.at(-1);
    return last?.kind === "says" ? last.lines : null;
  };
  while (bodies.length > 1) {
    const last = bodies.map((beats) => lastOf(beats)?.at(-1));
    if (last.some((line) => line === undefined || JSON.stringify(line) !== JSON.stringify(last[0]))) break; // prettier-ignore
    if (bodies.some((beats) => beats.length === 1 && lastOf(beats)!.length === 1)) break;
    ends.unshift(last[0]!);
    for (const beats of bodies) {
      const lines = lastOf(beats)!.slice(0, -1);
      beats.splice(-1, 1, ...(lines.length > 0 ? [{ kind: "says" as const, lines }] : []));
    }
  }
  // An answer can itself be one of several, such as one for each of three races. A reader sees one list of them all.
  const told = cases.flatMap(({ when }, at): TalkCase[] => {
    const [only, ...more] = bodies[at]!;
    if (only?.kind !== "cases") return [{ when, beats: bodies[at]! }];
    return only.cases.map((one) => ({
      when:
        when === null || one.when === null
          ? (when ?? one.when)
          : joined(
              [when, one.when].toSorted((a, b) => a.length - b.length),
              "and",
            ),
      beats: merged([...one.beats, ...more]),
    }));
  });
  const [first] = told;
  const own: Beat[] = told.length === 1 && first!.when === null ? [...first!.beats] : [{ kind: "cases", cases: told }]; // prettier-ignore
  return [...own, ...(ends.length > 0 ? [{ kind: "says" as const, lines: ends }] : [])];
}

/** The writers note at some lines who hears them, which the page says itself. */
const NOTE = /^\s*\((?:Old|Accepted|Honored|Low (?:\w+ )?Reputation)\)\s*/;

/** Shorter ones, such as "Hm.", are no news wherever they stand. */
const NEWS = 60;
const wordsIn = ({ parts }: TalkLine): string => parts.map(({ text }) => text).join(" ");

/**
 * Leaves every answer at the place where a player finds it first. People have several copies of one answer, for
 * players who ask in another order, and a reader takes the second one for a mistake.
 */
function onlyOnce(talk: Told): Told {
  const answers = new Map(talk.topics.map(({ asks, beats }) => [asks[0]!.text, beats]));
  /** The long lines so far, each with what a player says for it. */
  const known = new Map<string, TalkAsk[]>();
  const told = (beats: readonly Beat[], asks: TalkAsk[], isKept: boolean): Beat[] => {
    // "Mhm." before an answer that stands elsewhere is no answer of its own.
    const isAgain = beats.some(({ kind }) => kind === "asked");
    const said = beats.flatMap((beat) => (beat.kind === "says" ? beat.lines : [])).map(wordsIn);
    if (isAgain && said.join("").length < NEWS) return [];
    return beats.flatMap((beat): Beat[] => {
      switch (beat.kind) {
        case "says": {
          const isNews = (line: TalkLine) => !known.has(wordsIn(line));
          const news = beat.lines.filter(isNews);
          const rest = news.reduce((sum, line) => sum + wordsIn(line).length, 0);
          // "My family's house, yes." says nothing without the answer that follows it.
          const isOld = news.length < beat.lines.length && rest < NEWS;
          const lines = isKept ? beat.lines : isOld ? [] : news;
          for (const line of beat.lines) {
            const words = wordsIn(line);
            if (words.length >= NEWS && !known.has(words)) known.set(words, asks);
          }
          return lines.length === 0 ? [] : [{ kind: "says", lines }];
        }
        case "replies": {
          const replies = beat.replies.flatMap((reply): TalkReply[] => {
            const own = [...reply.asks];
            const rest = told(reply.beats, own, false);
            if (rest.length > 0) return [{ asks: own, beats: rest }];
            joinTo(reply.beats, own);
            return [];
          });
          return replies.length === 0 ? [] : [{ kind: "replies", replies }];
        }
        case "cases":
        case "chance": {
          // Each of them has to be whole, because a reader hears only one.
          const before = new Set(known.keys());
          const isOld = beat.cases.some(({ beats }) => {
            const lines = beats
              .flatMap((one) => (one.kind === "says" ? one.lines : []))
              .map(wordsIn);
            const long = lines.filter(({ length }) => length >= NEWS);
            return long.length > 0 && long.every((line) => before.has(line));
          });
          const cases = beat.cases
            .map((one) => ({ ...one, beats: told(one.beats, asks, true) }))
            .filter(({ beats }) => beats.length > 0);
          return isOld || cases.length === 0 ? [] : [{ kind: beat.kind, cases }];
        }
        case "asked":
          // The whole answer, so that nobody has to look for the rest of it elsewhere.
          return told(answers.get(beat.ask) ?? [], asks, true);
        case "effects":
          return [beat];
      }
    });
  };
  /** What takes a trait or a skill is worth knowing, also when it only brings what anyone can hear. */
  const joinTo = (beats: readonly Beat[], asks: readonly TalkAsk[]): void => {
    const [line] = beats.flatMap((beat) => (beat.kind === "says" ? beat.lines : []));
    const first = line === undefined ? undefined : known.get(wordsIn(line));
    first?.push(...asks.filter(({ needs, text }) => needs.length > 0 && !first.some((one) => one.text === text))); // prettier-ignore
  };
  const first = told(talk.first, [], false);
  // Questions that everyone can ask keep their answers.
  const order = talk.topics.toSorted((a, b) => Number(isAsked(b)) - Number(isAsked(a)));
  const done = new Map(
    order.map((topic) => {
      const asks = [...topic.asks];
      const beats = told(topic.beats, asks, false);
      if (beats.length === 0) joinTo(topic.beats, asks);
      return [topic, { ...topic, asks, beats }];
    }),
  );
  const topics = talk.topics
    .map((topic) => done.get(topic)!)
    .filter(({ beats }) => beats.length > 0);
  const left = new Set(topics.map(({ asks }) => asks[0]!.text));
  return {
    ...talk,
    first,
    topics: topics.map((topic) => ({ ...topic, after: topic.after !== null && left.has(topic.after) ? topic.after : null })), // prettier-ignore
  };
}

const isAsked = ({ asks }: TalkTopic): boolean => asks.some(({ needs }) => needs.length === 0);

/** A line with all that leads to it, for whoever looks for what people say about something. */
export interface SaidLine {
  /** Null for the person on whose page the talk stands. */
  readonly speaker: string | null;
  readonly text: string;
  /** What a player says for it, from the first question to the last reply. Empty for a greeting. */
  readonly asks: readonly string[];
  /** What it takes, such as `Mystic` or `If you're a Karu Elf`. Empty for what everyone hears. */
  readonly needs: readonly string[];
}

export function linesOf({ first, others, topics }: Talk): SaidLine[] {
  const found: SaidLine[] = [];
  const add = (lines: readonly TalkLine[], asks: readonly string[], needs: readonly string[]) => {
    for (const line of lines)
      found.push({ speaker: line.speaker, text: wordsIn(line), asks, needs });
  };
  const read = (
    beats: readonly Beat[],
    asks: readonly string[],
    needs: readonly string[],
  ): void => {
    for (const beat of beats) {
      if (beat.kind === "says") add(beat.lines, asks, needs);
      if (beat.kind === "cases" || beat.kind === "chance")
        for (const { when, beats } of beat.cases)
          read(beats, asks, when === null ? needs : [...needs, when]);
      if (beat.kind === "replies")
        for (const reply of beat.replies) {
          const [ask] = reply.asks;
          read(reply.beats, [...asks, ask!.text], [...needs, ...askedOf(reply.asks)]);
        }
    }
  };
  read(first, [], []);
  for (const { when, lines } of others) add(lines, [], [when]);
  for (const { asks, beats } of topics) read(beats, [asks[0]!.text], askedOf(asks));
  return found;
}
/** What it takes to say something, when nobody can say it without that. */
const askedOf = (asks: readonly TalkAsk[]) => asks.every(({ needs }) => needs.length > 0) ? asks[0]!.needs : []; // prettier-ignore

/** What someone says once a quest goes on, by the quest. `known` holds what they say before. */
function laterIn(
  { first, others, topics }: Told,
  known: ReadonlySet<string>,
  wording: Wording,
): TalkLater[] {
  // prettier-ignore
  const found = new Map<string, { ask: string | null; when: string; beats: readonly Beat[] }[]>();
  const keep = (when: string, ask: string | null, beats: readonly Beat[]): void => {
    if (!beatLines(beats).some((line) => !known.has(wordsIn(line)))) return;
    const [quest] = questsIn(when);
    if (quest === undefined) return;
    const answers = found.get(quest) ?? [];
    const other = besidesQuests(when);
    const heard = (all: readonly Beat[]) => beatLines(all).map(wordsIn).join(" ");
    // The writers copy a greeting and shorten it for a later point of the quest.
    const same = answers.filter((one) => one.ask === ask && besidesQuests(one.when) === other);
    if (same.some((one) => heard(one.beats).includes(heard(beats)))) return;
    const rest = answers.filter(
      (one) => !same.includes(one) || !heard(beats).includes(heard(one.beats)),
    );
    found.set(quest, [...rest, { ask, when, beats }]);
  };
  const read = (beats: readonly Beat[], ask: string | null): void => {
    for (const beat of beats) {
      if (beat.kind === "cases" || beat.kind === "chance")
        for (const { when, beats } of beat.cases)
          if (when !== null && isMarked(when)) keep(when, ask, beats);
          else read(beats, ask);
      if (beat.kind === "replies") for (const reply of beat.replies) readReply(reply);
    }
  };
  const readReply = ({ asks, beats }: TalkReply): void => {
    const [{ text, needs }] = asks as readonly [TalkAsk];
    const later = needs.filter(isMarked);
    if (later.length > 0) keep(joined(later, "and"), text, beats);
    else read(beats, text);
  };
  read(first, null);
  for (const { when, lines } of others)
    if (isMarked(when)) keep(when, null, [{ kind: "says", lines }]);
  for (const topic of topics) readReply(topic);
  return [...found].map(([quest, answers]) => ({
    quest,
    answers: answers.map(({ ask, when, beats }) => {
      const words = (text: string) => whenLater(text, quest, wording);
      return { ask, when: words(when), beats: beats.map((beat) => worded(beat, words)) };
    }),
  }));
}

/** The same with words for what it asks of a quest. */
function worded(beat: Beat, words: (marked: string) => string): Beat {
  if (beat.kind === "cases" || beat.kind === "chance")
    return { kind: beat.kind, cases: beat.cases.map(({ when, beats }) => ({ when: when !== null && isMarked(when) ? words(when) : when, beats: beats.map((one) => worded(one, words)) })) }; // prettier-ignore
  if (beat.kind === "replies")
    return { kind: "replies", replies: beat.replies.map(({ asks, beats }) => ({ asks: asks.map(({ text, needs }) => ({ text, needs: needs.map((need) => (isMarked(need) ? words(need) : need).replace(/\.?$/, ".")) })), beats: beats.map((one) => worded(one, words)) })) }; // prettier-ignore
  return beat;
}

function beatLines(beats: readonly Beat[]): TalkLine[] {
  return beats.flatMap((beat): readonly TalkLine[] => {
    if (beat.kind === "says") return beat.lines;
    if (beat.kind === "cases" || beat.kind === "chance") return beat.cases.flatMap(({ beats }) => beatLines(beats)); // prettier-ignore
    if (beat.kind === "replies") return beat.replies.flatMap(({ beats }) => beatLines(beats));
    return [];
  });
}
const linesIn = ({ first, others, topics }: Told): string[] =>
  [...beatLines(first), ...others.flatMap(({ lines }) => lines), ...topics.flatMap(({ beats }) => beatLines(beats))].map(wordsIn); // prettier-ignore

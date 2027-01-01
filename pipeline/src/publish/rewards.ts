import type { Action, Check, Graph, Reply } from "../../../contract/generated/snapshot.ts";
import type { CastLink, Range, Reward, RewardNeed, StatOpening } from "./document.ts";
import { amountOf, grouped, spanOf } from "./numbers.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import { choiceOf } from "./races.ts";
import type { Published } from "./site.ts";
import { CheckWording, coinOf, needsOf, type Step, type Story } from "./stories.ts";
import { type Ask, askOf, type DemandSet, textOf, together as allOf, wordsOf } from "./asks.ts";
import { listed, said, shownText, unique, withArticle } from "./text.ts";

/** The most useful first. */
export const ORDER: readonly Reward["kind"][] = ["money", "item", "shortcut", "object", "lock", "standing", "experience", "reputation", "way", "reply"]; // prettier-ignore
/** What moves a quest on, so a reply that leads there is another way through it. */
const MOVES = /^(?:setObjective|setQuestState|setQuestPhase|triggerQuestEvent|enableRewards)$/;

/** What replies bring that only some characters have. */
interface Rewards {
  /** For a trait or a race under any of its names, the most useful first. */
  of(names: readonly string[]): readonly Reward[];
  /** For the points of an attribute or a skill, in the order of the game and then from the lowest. */
  readonly openings: readonly StatOpening[];
}

/** Whom a requirement is for. The rest of it does as well, such as `Agility 6`. */
interface Choice {
  /** Each with the way of the requirement that names it. */
  readonly names: readonly { readonly name: string; readonly way: DemandSet }[];
  readonly instead: readonly RewardNeed[];
}

/** How much of it there is, by which the lists are sorted. */
interface Sized {
  readonly size: number;
}
type Gain = Pick<Reward, "kind" | "text" | "item"> & Sized;
/** With the replies whose check opens it. */
type Found = Reward & Sized & { readonly asking: readonly Reply[] };

export function rewardsOf(site: Published): Rewards {
  const { context, pageOf } = site.items;
  const { loaded, stories, world } = context;
  const { snapshot, rows } = loaded;
  const { characterCreation: creation } = snapshot.balance;
  const pages = new Map<string, CastLink>(
    [...site.cast.creatures, ...site.cast.people].map(({ kind, name, address }) => [
      name,
      { kind, name, address },
    ]),
  );

  const published = new Map(
    site.places.documents.map(({ name, address }) => [
      address,
      { kind: "place", name, address } as const,
    ]),
  );
  const placesOf = (speakers: Step["speakers"]) => [
    ...new Set(
      (speakers ?? []).flatMap(
        ({ position }) => published.get(context.world.place(position).address) ?? [],
      ),
    ),
  ];

  const collected = new Map<string, Map<string, Found>>();
  const add = (choice: string, reward: Found) => {
    const own = collected.get(choice) ?? new Map<string, Found>();
    const key = reward.kind === "way" ? `way ${reward.quest}` : `${reward.kind} ${reward.text} ${reward.from}`; // prettier-ignore
    const known = own.get(key);
    if (known && isSame(known, reward)) own.set(key, joined(known, reward));
    // The same thing can wait at the end of several replies, and the one that takes the least counts.
    else if (!known || known.also.length > reward.also.length) own.set(key, reward);
    collected.set(choice, own);
  };
  const known = new Set(
    [...creation.traitChoices.map(({ id }) => rows.trait.get(id)?.name), ...snapshot.playableRaces.flatMap(({ name, races }) => [name, ...races.map(({ id }) => rows.race.get(id)?.name)])] // prettier-ignore
      .flatMap((name) => shownText(name ?? null) ?? []),
  );
  const stats = snapshot.stats
    .filter(({ used }) => used)
    .flatMap(({ gameId, name }) => {
      const shown = shownText(name);
      return shown === null ? [] : [{ id: gameId, name: shown }];
    });
  /** Whether a way asks for nothing but points of an attribute or a skill. */
  const statIn = ([demand, second]: DemandSet): string | null => {
    if (demand === undefined || second !== undefined || demand.of.kind !== "stat") return null;
    const { id, points } = demand.of;
    return stats.some((stat) => stat.id === id) ? statKey(id, points) : null;
  };
  /** The traits or peoples of the character creation of which a way asks for any one. */
  const madeIn = ([demand, second]: DemandSet): readonly string[] => {
    if (demand === undefined || second !== undefined) return [];
    const { of } = demand;
    return of.kind === "trait" || of.kind === "race" ? of.names.filter((name) => known.has(name)) : []; // prettier-ignore
  };
  /** The page of an item by the name of each of its versions. */
  const heads = new Map(
    site.items.documents.flatMap(({ name, versions }) =>
      versions.map((version) => [version.name, name] as const),
    ),
  );
  /** The words of all that a character has by itself, such as a skill or a trait. */
  const ownWords = new Set<string>();
  const ownFirst = (needs: readonly RewardNeed[]): RewardNeed[] =>
    unique(needs, ({ text }) => text).toSorted((a, b) => Number(ownWords.has(b.text)) - Number(ownWords.has(a.text))); // prettier-ignore
  const statsOf = (ways: readonly DemandSet[]): RewardNeed["stats"] =>
    ways.flat().flatMap(({ words, of }) => (of.kind === "stat" ? { words, stat: of.id } : []));
  const needIn = (ask: Ask): RewardNeed => ({ text: textOf(ask), stats: statsOf(ask.ways) });
  /**
   * Says once what several strengths of an item do as well, and leaves out what nobody gets. What a character has
   * stands before what it brings.
   */
  const othersOf = (ways: readonly DemandSet[]): RewardNeed[] => {
    const all = ways.flatMap((way): RewardNeed | RewardNeed[] => {
      const [demand, second] = way;
      const text = wordsOf(way);
      if (statIn(way) !== null || madeIn(way).length > 0) ownWords.add(text);
      if (demand?.of.kind !== "item" || demand.of.count > 1 || second)
        return { text, stats: statsOf([way]) };
      return demand.of.names.flatMap((name) => {
        const head = heads.get(name);
        return head === undefined ? [] : { text: withArticle(head), stats: [] };
      });
    });
    return ownFirst(all);
  };
  const makingIn = ({ ways }: Ask): Choice | null => {
    const names = ways.flatMap((way) => madeIn(way).map((name) => ({ name, way })));
    const instead = othersOf(ways.filter((way) => madeIn(way).length === 0));
    return names.length === 0 ? null : { names, instead };
  };
  /** The words of a requirement for what `collected` is about. */
  const labelOf = (choice: string): RewardNeed => {
    const stat = stats.find(({ id }) => pointsIn(choice, id) !== null);
    if (stat) {
      const words = `${stat.name} ${pointsIn(choice, stat.id)}`;
      return { text: words, stats: [{ words, stat: stat.id }] };
    }
    const isRace = !creation.traitChoices.some(({ id }) => shownText(rows.trait.get(id)?.name ?? null) === choice); // prettier-ignore
    return {
      text: isRace ? `${withArticle(choiceOf(loaded, choice))} character` : `the ${choice} trait`,
      stats: [],
    };
  };
  /** Each attribute and each skill stands alone, because another one that does as well is news on its page. */
  const statsIn = ({ ways }: Ask): Choice[] =>
    ways.flatMap((way) => {
      const name = statIn(way);
      if (name === null) return [];
      return { names: [{ name, way }], instead: othersOf(ways.filter((other) => other !== way)) };
    });
  /**
   * The replies that a player has to choose, in the words of the game: the one that asks for this, and the one that
   * brings the reward when that comes later. The game marks a reply for a trait, because a plain one can read the same.
   */
  const replyTo = (
    { graph, speakers }: Story,
    nodeId: number,
    way: DemandSet,
  ): { readonly said: string | null; readonly asking: Reply | null } => {
    const words = wordsOf(way);
    const whom = speakers?.[0]?.name ?? null;
    const wording = new CheckWording(loaded, speakers?.[0]?.level ?? 1);
    const isAsked = (check: Check | null) =>
      check !== null && wording.of(check).ways.some((other) => wordsOf(other) === words);
    const replies = graph.nodes.flatMap(({ id, replies: own }) => own.map((reply) => ({ id, reply }))); // prettier-ignore
    const choices = new Set(replies.map(({ id }) => id));
    const isStraight = ({ id, reply }: (typeof replies)[number]) =>
      id === nodeId || leads(graph, id, reply.port, nodeId, choices);
    const all = replies.filter(
      ({ id, reply }) =>
        (isAsked(reply.condition) || isAsked(reply.check)) &&
        (id === nodeId || leads(graph, id, reply.port, nodeId)),
    );
    const first = all.find(isStraight) ?? all[0];
    const text = first === undefined ? null : spoken(first.reply.text, whom, graph);
    if (first === undefined || text === null) return { said: null, asking: first?.reply ?? null };
    const asking = first.reply;
    const marked = markedFor(way, text);
    if (isStraight(first)) return { said: marked, asking };
    const [last, other] = replies.filter(
      (each) =>
        each.id !== nodeId && isStraight(each) && leads(graph, first.id, first.reply.port, each.id),
    );
    const then =
      last === undefined || other !== undefined ? null : spoken(last.reply.text, whom, graph);
    return { said: then === null ? marked : `${marked}, then ${then}`, asking };
  };
  const collect = (
    { story, speakers, nodeId }: Pick<Step, "story" | "speakers" | "nodeId">,
    asks: readonly Ask[],
    rewards: readonly Gain[],
  ) => {
    const [speaker] = speakers ?? [];
    const from = speaker?.name ?? null;
    const give = ({ names, instead }: Choice, also: readonly RewardNeed[]) => {
      for (const { name, way } of names)
        for (const reward of rewards) {
          const isPlace = /^(?:shortcut|object|lock)$/.test(reward.kind);
          const { said: words, asking } = replyTo(story, nodeId, way);
          add(name, {
            ...reward,
            from,
            reply: words,
            asking: asking === null ? [] : [asking],
            experience: null,
            page: from === null ? null : (pages.get(from) ?? null),
            // Neither a person nor a quest names what a body or a rock hides, so the place has to say where it is.
            places:
              isPlace || (from === null && world.questName(story.quest) === null)
                ? placesOf(speakers)
                : [],
            quest: world.questName(story.quest),
            spot: speaker && /^(?:object|lock)$/.test(reward.kind) ? world.spot(speaker.position) : null, // prettier-ignore
            also,
            instead,
          });
        }
    };
    const choices = asks.flatMap((each) => makingIn(each) ?? []);
    // Two traits together are rarer than what one of them gets alone.
    const [choice, second] = choices;
    const others = (isOther: (ask: Ask) => boolean) => asks.filter(isOther).map(needIn);
    if (choice && !second) give(choice, others((each) => makingIn(each) === null)); // prettier-ignore
    for (const ask of asks)
      for (const stat of statsIn(ask)) give(stat, others((each) => each !== ask)); // prettier-ignore
  };
  /** Whose opinion a reply changes. It can be somebody else than the one who hears it. */
  function withWhom(who: Action["who"], speakers: Step["speakers"]): string {
    const row = who?.ref?.kind === "person" ? rows.person.get(who.ref.id) : undefined;
    const name = row ? shownText(row.facts.name) : who?.role === "speaker" ? speakers?.[0]?.name : null; // prettier-ignore
    if (!name) return "";
    return ` with ${pages.get(name)?.kind === "creature" ? "the " : ""}${name}`;
  }
  function rewardsIn(
    { kind, amount, subjects, who, questPart, value }: Action,
    { story, speakers }: Pick<Step, "story" | "speakers">,
  ): Gain[] {
    const item = (id: string, count: number): Gain[] => {
      const page = pageOf.get(id);
      if (page === undefined) return [];
      const { version, document } = page;
      const link = { name: document.name, address: document.address };
      return [{ kind: "item", text: amountOf(version.name, count), item: link, size: count }];
    };
    const plain = (own: Reward["kind"], text: string, size: number): Gain[] => [
      { kind: own, text, item: null, size },
    ];
    // A way through a quest that no page may name says nothing.
    if (MOVES.test(kind))
      return world.questName(story.quest) === null ? [] : plain("way", "Another reply", 1);
    switch (kind) {
      case "changeMoney":
        return amount !== null && amount > 0
          ? plain("money", `${grouped(amount)} ${coinOf(loaded).name}`, amount)
          : [];
      case "giveItem":
        return who?.role === "player" ? subjects.flatMap(({ id }) => item(id, amount ?? 1)) : [];
      case "giveExperience":
        return amount !== null ? plain("experience", `${amount} XP`, amount) : [];
      case "changeRelationship":
        return amount !== null && amount > 0
          ? plain("reputation", `+${amount} reputation${withWhom(who, speakers)}`, amount)
          : [];
      case "changeFactionStanding":
        return amount !== null && amount > 0
          ? subjects.flatMap(({ id }) => {
              const name = shownText(rows.faction.get(id)?.name ?? null);
              return name === null
                ? []
                : plain("standing", `+${amount} reputation with ${name}`, amount);
            })
          : [];
      case "teleport":
        return plain("shortcut", "Shortcut", 1);
      case "changeScene":
      case "changeLock": {
        // What a reply changes about a thing with a name, such as a door or a blocked well.
        const [thing] = speakers ?? [];
        const isOpened = kind === "changeScene" || value === "Unlock";
        const own = kind === "changeLock" ? "lock" : "object";
        return thing?.name && !thing.isPerson && isOpened ? plain(own, thing.name, 1) : [];
      }
      case "giveRewards": {
        const set = story.quest?.rewardSets.find(({ number }) => number === questPart?.rewardSet);
        if (!story.quest || !set) return [];
        return paidBy(story.quest, set).flatMap((paid) => {
          switch (paid.kind) {
            case "items":
              return paid.items.flatMap(({ ref, count }) => item(ref.id, count));
            case "money":
              return plain("money", `${grouped(paid.amount)} ${coinOf(loaded).name}`, paid.amount);
            // Whoever completes the quest gets these, whatever their character is like.
            case "experience":
            case "faction":
            case "person":
              return [];
          }
        });
      }
      default:
        return [];
    }
  }

  // The points and the XP of a check follow the level of who hears it, so one reply can ask for more in another place.
  const told = stories.flatMap(byLevel);
  for (const story of told) {
    for (const step of story.steps) {
      const needs = needsOf(loaded, step);
      if (needs) collect(step, needs, rewardsIn(step.action, step));
    }
    objects(story);
  }
  for (const story of told) checks(story);
  // Two replies to the same person can bring the same thing, one for a trait and one for a skill.
  const all = [...collected].flatMap(([choice, own]) => [...own].map(([key, reward]) => ({ choice, key, reward }))); // prettier-ignore
  for (const { choice, key, reward } of all) {
    const statsIn = (one: string) => stats.filter(({ id }) => pointsIn(one, id) !== null).map(({ id }) => id); // prettier-ignore
    const [stat] = statsIn(choice);
    const asked = new Set(reward.also.map(({ text }) => text));
    const isAt = ({ places }: Found, at: string) => places.length === 0 || places.some(({ address }) => address === at); // prettier-ignore
    const isHere = (other: Found) => other.places.length === 0 || reward.places.some(({ address }) => isAt(other, address)); // prettier-ignore
    const others = all
      .filter(
        (other) =>
          other.choice !== choice && other.key === key && other.reward.quest === reward.quest,
      ) // prettier-ignore
      // Two chests of one name can ask for different points, and each reply can ask for something more.
      .filter(
        (other) => isHere(other.reward) && other.reward.also.every(({ text }) => asked.has(text)),
      ) // prettier-ignore
      .filter((other) => stat === undefined || statsIn(other.choice)[0] !== stat);
    // With more points in the same skill, a player has the fewer ones too. The number has to do in every place.
    const enough = (own: string) => {
      const points = (at: string | null) => Math.min(...others.filter((other) => at === null || isAt(other.reward, at)).map((other) => pointsIn(other.choice, own) ?? Infinity)); // prettier-ignore
      const each = reward.places.length === 0 ? [points(null)] : reward.places.map(({ address }) => points(address)); // prettier-ignore
      return Math.max(...each.filter(Number.isFinite));
    };
    const least = others.filter(({ choice: one }) => {
      const [own] = statsIn(one);
      return own === undefined || pointsIn(one, own) === enough(own);
    });
    const labels = least.map((other) => labelOf(other.choice));
    for (const { text } of labels) ownWords.add(text);
    // What it needs anyway is no other way to it.
    const instead = ownFirst([...reward.instead, ...labels]).filter(({ text }) => !asked.has(text));
    // A reply can ask for the same trait again in its own condition.
    const own = labelOf(choice).text;
    const also = reward.also.filter(({ text }) => text !== own);
    collected.get(choice)!.set(key, { ...reward, also, instead });
  }

  /** A gap, a tunnel or a thing that opens. Each reply that does it is a start of its own, so no step has to pass one of them. */
  function objects(story: Story) {
    const { graph, speakers } = story;
    const wording = new CheckWording(loaded, speakers?.[0]?.level ?? 1);
    const waysOf = (checks: readonly (Check | null)[]): readonly DemandSet[] | null => {
      const asked = checks.flatMap((check) => (check && wording.ask(check)) ?? []);
      return asked.length === 0 ? null : allOf(unique(asked, textOf).map(({ ways }) => ways));
    };
    for (const target of graph.nodes) {
      const action = target.actions.find(({ kind, who }) =>
        kind === "teleport"
          ? who?.role === "player"
          : kind === "changeScene" || kind === "changeLock",
      );
      if (!action) continue;
      const starts = graph.nodes.flatMap(({ id, condition, replies }) =>
        replies.flatMap((reply) =>
          leads(graph, id, reply.port, target.id)
            ? [waysOf([condition, reply.condition, reply.check])]
            : [],
        ),
      );
      if (starts.length === 0 || starts.includes(null)) continue;
      const ways = unique(starts.flatMap((way) => way ?? []), wordsOf); // prettier-ignore
      const step = { story, speakers, nodeId: target.id };
      collect(step, [askOf(ways, listed(ways.map(wordsOf), "or"), [])], rewardsIn(action, step));
    }
  }

  /** Every passed check of a conversation gives XP, also where the reply brings nothing else. */
  function checks(story: Story) {
    const { graph, speakers, quest } = story;
    const heard = speakers ?? [];
    const [speaker] = heard;
    if (speaker === undefined) return;
    for (const { id: nodeId, replies } of graph.nodes)
      for (const reply of replies) {
        const { check } = reply;
        if (check === null || (check.kind !== "stat" && check.kind !== "trait" && check.kind !== "race")) continue; // prettier-ignore
        const text = spoken(reply.text, speaker.name, graph);
        const wording = new CheckWording(loaded, speaker.level);
        const asked = wording.ask(check);
        const before = needsOf(loaded, { story, nodeId });
        if (text === null || asked === null || before === null) continue;
        const opened = reply.condition && wording.ask(reply.condition);
        const also = opened ? [...before, opened] : before;
        const amount = experienceOf(check, speaker.level);
        const experience = { from: amount, to: amount };
        for (const way of asked.ways) {
          const stat = statIn(way);
          for (const choice of stat === null ? madeIn(way) : [stat]) {
            const own = collected.get(choice) ?? new Map<string, Found>();
            const known = [...own].filter(([, { asking }]) => asking.includes(reply));
            for (const [key, reward] of known) own.set(key, { ...reward, experience: both(reward.experience, experience) }); // prettier-ignore
            const { name: from } = speaker;
            const said = markedFor(way, text);
            // The game holds the same reply for several courses of one conversation.
            const key = `reply ${said} ${from}`;
            const row: Found = {
              kind: "reply",
              text: "",
              item: null,
              from,
              reply: said,
              asking: [reply],
              experience,
              page: from === null ? null : (pages.get(from) ?? null),
              places: speaker.isPerson ? [] : placesOf(heard),
              quest: world.questName(quest),
              spot: null,
              also: unique(also.map(needIn), ({ text: words }) => words),
              instead: [],
              size: amount,
            };
            const same = own.get(key);
            if (same?.asking.includes(reply)) own.set(key, joined(same, row));
            else if (known.length === 0) own.set(key, row);
            collected.set(choice, own);
          }
        }
      }
  }
  function experienceOf({ kind, value, subjects }: Check, level: number): number {
    if (kind !== "stat") return loaded.rules.checkExperience({ level, stat: null });
    const difficulty = value?.toLowerCase();
    const stat = rows.stat.get(subjects[0]?.id ?? "");
    if (
      stat === undefined ||
      (difficulty !== "low" &&
        difficulty !== "medium" &&
        difficulty !== "high" &&
        difficulty !== "custom")
    )
      // prettier-ignore
      throw new Error(`The check of a reply has the difficulty ${value}, which nobody has read.`);
    return loaded.rules.checkExperience({
      level,
      stat: { difficulty, isAttribute: stat.isAttribute },
    });
  }

  const sorted = (rewards: Iterable<Found>): Reward[] =>
    [...rewards]
      .toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.size - a.size)
      .map(({ size: _, asking: __, ...reward }) =>
        reward.kind === "reply" && reward.experience !== null
          ? { ...reward, text: `${spanOf(reward.experience)} XP` }
          : reward,
      );
  return {
    of: (names) => sorted(names.flatMap((name) => [...(collected.get(name)?.values() ?? [])])),
    openings: stats.flatMap(({ id }) =>
      [...collected]
        .flatMap(([key, rewards]) => {
          const points = pointsIn(key, id);
          return points === null ? [] : { stat: id, points, rewards: sorted(rewards.values()) };
        })
        .toSorted((a, b) => a.points - b.points),
    ),
  };
}
/** The story once for each level of those who hear it, each with its own hearers. */
function byLevel(story: Story): Story[] {
  const levels = Map.groupBy(story.speakers ?? [], ({ level }) => level);
  if (levels.size < 2) return [story];
  return [...levels.values()].map((speakers) => {
    const steps: Step[] = [];
    const own: Story = { ...story, speakers, steps };
    for (const step of story.steps) {
      const doing = step.speakers?.filter((one) => speakers.includes(one)) ?? null;
      const isTheirs = doing === null || doing.length > 0 || step.speakers?.length === 0;
      if (isTheirs) steps.push({ ...step, story: own, speakers: doing });
    }
    return own;
  });
}

const both = (one: Range | null, other: Range | null): Range | null =>
  one && other
    ? { from: Math.min(one.from, other.from), to: Math.max(one.to, other.to) }
    : (one ?? other);

/** Whether two replies are one to a player: the same words for the same need, which bring the same. */
const isSame = (one: Found, other: Found): boolean =>
  one.reply === other.reply &&
  one.quest === other.quest &&
  one.also.map(({ text }) => text).join() === other.also.map(({ text }) => text).join();

/** One row for the same reply in several places. What does as well has to do in all of them. */
const joined = (one: Found, other: Found): Found => ({
  ...one,
  asking: [...one.asking, ...other.asking],
  instead: one.instead.filter(({ text }) => other.instead.some((each) => each.text === text)),
  experience: both(one.experience, other.experience),
  places: unique([...one.places, ...other.places], ({ address }) => address),
  size: Math.max(one.size, other.size),
});

/** Whether a conversation can go on from a way out of one node to another node, without passing some of them. */
function leads(
  { edges }: Graph,
  nodeId: number,
  port: string | null,
  to: number,
  avoided: ReadonlySet<number> = new Set(),
): boolean {
  const seen = new Set<number>();
  const open = edges.flatMap((edge) => (edge.from === nodeId && edge.port === port ? edge.to : []));
  for (let id = open.pop(); id !== undefined; id = open.pop()) {
    if (id === to) return true;
    if (seen.has(id) || avoided.has(id)) continue;
    seen.add(id);
    for (const edge of edges) if (edge.from === id) open.push(edge.to);
  }
  return false;
}
/** A reply for a trait or a race begins with it, as the game has it. */
function markedFor(way: DemandSet, text: string): string {
  const of = way.length === 1 ? way[0]?.of : undefined;
  return of?.kind === "trait" || of?.kind === "race" ? `(${listed(of.names, "or")}) ${text}` : text;
}
/** What a player says in quotes, and what they do as the game writes it, such as `[Pet the creature]`. */
function spoken(text: string, to: string | null, graph: Graph): string | null {
  const whole = filled(text, graph);
  if (whole === null) return null;
  const own = said(to === null ? whole : whole.replaceAll("[npc]", to));
  return own === null || own.startsWith("[") ? own : `"${own}"`;
}

/**
 * A reply with the texts that its conversation puts into its places (`SetDialogArgumentNode`), such as `[0]`. Of several,
 * the one without a condition counts, because it is what most players read. Null when the game calculates one.
 */
function filled(text: string, { nodes, edges }: Graph): string | null {
  let isKnown = true;
  const whole = text.replaceAll(/\[\d+\]/g, (place) => {
    const stored = nodes.flatMap(
      ({ id, actions }) =>
      actions.flatMap(({ kind, name, value }) => kind === "storeValue" && name === place ? [{ id, value }] : []), // prettier-ignore
    );
    const isOrdinary = ({ id }: { readonly id: number }) =>
      edges
        .filter(({ to }) => to === id)
        .every(({ from, port }) => {
          const branch = nodes.find((node) => node.id === from)?.branches.find((one) => one.port === port); // prettier-ignore
          return branch === undefined || branch.condition === null;
        });
    const values = new Set((stored.length > 1 ? stored.filter(isOrdinary) : stored).map(({ value }) => value)); // prettier-ignore
    const [value = null] = values.size === 1 ? values : [];
    isKnown &&= value !== null;
    return value ?? "";
  });
  return isKnown ? whole : null;
}

/** No name of a trait or a race holds a tab. */
const statKey = (id: string, points: number) => `${id}\t${points}`;
function pointsIn(key: string, id: string): number | null {
  const [stat, points] = key.split("\t");
  return stat === id && points !== undefined ? Number(points) : null;
}

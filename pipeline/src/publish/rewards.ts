import type { Action, Check, Graph } from "../../../contract/generated/snapshot.ts";
import type { CastLink, Reward, StatOpening } from "./document.ts";
import { amountOf, grouped } from "./numbers.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import type { Published } from "./site.ts";
import { CheckWording, coinOf, needsOf, type Step, type Story } from "./stories.ts";
import { said, shownText, withArticle } from "./text.ts";

/** The most useful first. */
export const ORDER: readonly Reward["kind"][] = ["money", "item", "shortcut", "object", "lock", "standing", "experience", "reputation", "way"]; // prettier-ignore
/** What moves a quest on, so a reply that leads there is another way through it. */
const MOVES = /^(?:setObjective|setQuestState|setQuestPhase|triggerQuestEvent|enableRewards)$/;

/** What `CheckWording` says for a trait or a race, such as `the Brute trait`. */
const OWN = /^(?:the (.+) trait|an? (.+) character)$/;

/** What replies bring that only some characters have. */
export interface Rewards {
  /** For a trait or a race under any of its names, the most useful first. */
  of(names: readonly string[]): readonly Reward[];
  /** For the points of an attribute or a skill, in the order of the game and then from the lowest. */
  readonly openings: readonly StatOpening[];
}

/** Whom a requirement is for. The rest of it does as well, such as `Agility 6`. */
interface Choice {
  /** Each with its words in the requirement, such as `the Brute trait`. */
  readonly names: readonly { readonly name: string; readonly part: string }[];
  readonly instead: readonly string[];
}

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
    site.places.documents
      .filter(({ unconfirmed }) => unconfirmed === null)
      .map(({ name, address }) => [address, { kind: "place", name, address } as const]),
  );
  const placesOf = (speakers: Step["speakers"]) => [
    ...new Set(
      (speakers ?? []).flatMap(
        ({ position }) => published.get(context.world.place(position).address) ?? [],
      ),
    ),
  ];

  const collected = new Map<string, Map<string, Reward>>();
  const add = (choice: string, reward: Reward) => {
    const own = collected.get(choice) ?? new Map<string, Reward>();
    const key = reward.kind === "way" ? `way ${reward.quest}` : `${reward.kind} ${reward.text} ${reward.from}`; // prettier-ignore
    const known = own.get(key);
    // The same thing can wait at the end of several replies, and the one that takes the least counts.
    if (!known || known.also.length > reward.also.length) own.set(key, reward);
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
  /** What `CheckWording` says for an attribute or a skill, such as `Strength 12`. */
  const statIn = (part: string): string | null => {
    const [, name, points] = /^(.+) (\d+)$/.exec(part) ?? [];
    const stat = stats.find((each) => each.name === name);
    return stat === undefined ? null : statKey(stat.id, Number(points));
  };
  /** The page of an item by the name of each of its versions. */
  const heads = new Map(
    site.items.documents.flatMap(({ name, versions }) =>
      versions.map((version) => [version.name, name] as const),
    ),
  );
  const itemNames = new Set(snapshot.items.flatMap(({ name }) => shownText(name) ?? []));
  /**
   * Says once what several strengths of an item do as well, and leaves out what nobody gets. What a character has
   * stands before what it brings.
   */
  const othersOf = (parts: readonly string[]): string[] => {
    const all = parts.flatMap((part) => {
      const names = part.split(", ");
      if (!names.every((name) => itemNames.has(name))) return part;
      return names.flatMap((name) => {
        const head = heads.get(name);
        return head === undefined ? [] : withArticle(head);
      });
    });
    const isOwn = (part: string) => statIn(part) !== null || madeIn(part) !== null;
    return [...new Set(all)].toSorted((a, b) => Number(isOwn(b)) - Number(isOwn(a)));
  };
  const choiceIn = (need: string, nameIn: (part: string) => string | null): Choice | null => {
    const parts = need.split(" or ").map((part) => ({ part, name: nameIn(part) }));
    const names = parts.flatMap(({ part, name }) => (name === null ? [] : { name, part }));
    const instead = othersOf(parts.flatMap(({ part, name }) => (name === null ? part : [])));
    return names.length === 0 ? null : { names, instead };
  };
  /** The words of a requirement for what `collected` is about. */
  const labelOf = (choice: string): string => {
    const stat = stats.find(({ id }) => pointsIn(choice, id) !== null);
    if (stat) return `${stat.name} ${pointsIn(choice, stat.id)}`;
    const isRace = !creation.traitChoices.some(({ id }) => shownText(rows.trait.get(id)?.name ?? null) === choice); // prettier-ignore
    return isRace ? `${withArticle(choice)} character` : `the ${choice} trait`;
  };
  const madeIn = (part: string): string | null => {
    const [, trait, race] = OWN.exec(part) ?? [];
    const name = trait ?? race;
    return name !== undefined && known.has(name) ? name : null;
  };
  /** Each attribute and each skill stands alone, because another one that does as well is news on its page. */
  const statsIn = (need: string): Choice[] =>
    need.split(" or ").flatMap((part, at, all) => {
      const name = statIn(part);
      if (name === null) return [];
      const instead = othersOf(all.filter((_, other) => other !== at));
      return { names: [{ name, part }], instead };
    });
  /**
   * The replies that a player has to choose, in the words of the game: the one that asks for this, and the one that
   * brings the reward when that comes later. The game marks a reply for a trait, because a plain one can read the same.
   */
  const replyTo = ({ graph, speakers }: Story, nodeId: number, part: string): string | null => {
    const wording = new CheckWording(loaded, speakers?.[0]?.level ?? 1);
    const isAsked = (check: Check | null) =>
      check !== null && (wording.of(check).text?.split(" or ").includes(part) ?? false);
    const replies = graph.nodes.flatMap(({ id, replies: own }) => own.map((reply) => ({ id, reply }))); // prettier-ignore
    const choices = new Set(replies.map(({ id }) => id));
    const isStraight = ({ id, reply }: (typeof replies)[number]) =>
      id === nodeId || leads(graph, id, reply.port, nodeId, choices);
    const asking = replies.filter(
      ({ id, reply }) =>
        (isAsked(reply.condition) || isAsked(reply.check)) &&
        (id === nodeId || leads(graph, id, reply.port, nodeId)),
    );
    const first = asking.find(isStraight) ?? asking[0];
    const text = first === undefined ? null : spoken(first.reply.text);
    if (first === undefined || text === null) return null;
    const mark = OWN.exec(part)?.slice(1).find(Boolean);
    const marked = mark ? `(${mark}) ${text}` : text;
    if (isStraight(first)) return marked;
    const [last, other] = replies.filter(
      (each) =>
        each.id !== nodeId && isStraight(each) && leads(graph, first.id, first.reply.port, each.id),
    );
    const then = last === undefined || other !== undefined ? null : spoken(last.reply.text);
    return then === null ? marked : `${marked}, then ${then}`;
  };
  const collect = (
    { story, speakers, marks, nodeId }: Pick<Step, "story" | "speakers" | "marks" | "nodeId">,
    texts: readonly string[],
    rewards: readonly Pick<Reward, "kind" | "text" | "item">[],
  ) => {
    if (marks.length > 0) return;
    const [speaker] = speakers ?? [];
    const from = speaker?.name ?? null;
    const give = ({ names, instead }: Choice, also: readonly string[]) => {
      for (const { name, part } of names)
        for (const reward of rewards) {
          const isPlace = /^(?:shortcut|object|lock)$/.test(reward.kind);
          add(name, {
            ...reward,
            from,
            reply: replyTo(story, nodeId, part),
            page: from === null ? null : (pages.get(from) ?? null),
            places: isPlace ? placesOf(speakers) : [],
            quest: shownText(story.quest?.name ?? null),
            spot: speaker && /^(?:object|lock)$/.test(reward.kind) ? world.spot(speaker.position) : null, // prettier-ignore
            also,
            instead,
          });
        }
    };
    const choices = texts.flatMap((each) => choiceIn(each, madeIn) ?? []);
    // Two traits together are rarer than what one of them gets alone.
    const [choice, second] = choices;
    if (choice && !second) give(choice, texts.filter((each) => choiceIn(each, madeIn) === null)); // prettier-ignore
    for (const [at, text] of texts.entries())
      for (const stat of statsIn(text)) give(stat, texts.filter((_, other) => other !== at)); // prettier-ignore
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
  ): Pick<Reward, "kind" | "text" | "item">[] {
    const item = (id: string, count: number): Pick<Reward, "kind" | "text" | "item">[] => {
      const page = pageOf.get(id);
      const name = page?.version.name ?? shownText(rows.item.get(id)?.name ?? null);
      return name === null
        ? []
        : [
            {
              kind: "item",
              text: amountOf(name, count),
              item: page ? { name: page.document.name, address: page.document.address } : null,
            },
          ];
    };
    const plain = (own: Reward["kind"], text: string) => [{ kind: own, text, item: null }];
    if (MOVES.test(kind)) return story.quest === null ? [] : plain("way", "Another way");
    switch (kind) {
      case "changeMoney":
        return amount !== null && amount > 0
          ? plain("money", `${grouped(amount)} ${coinOf(loaded).name}`)
          : [];
      case "giveItem":
        return who?.role === "player" ? subjects.flatMap(({ id }) => item(id, amount ?? 1)) : [];
      case "giveExperience":
        return amount !== null ? plain("experience", `${amount} XP`) : [];
      case "changeRelationship":
        return amount !== null && amount > 0
          ? plain("reputation", `+${amount} reputation${withWhom(who, speakers)}`)
          : [];
      case "changeFactionStanding":
        return amount !== null && amount > 0
          ? subjects.flatMap(({ id }) => {
              const name = shownText(rows.faction.get(id)?.name ?? null);
              return name === null ? [] : plain("standing", `+${amount} reputation with ${name}`);
            })
          : [];
      case "teleport":
        return plain("shortcut", "Shortcut");
      case "changeScene":
      case "changeLock": {
        // What a reply changes about a thing with a name, such as a door or a blocked well.
        const [thing] = speakers ?? [];
        const isOpened = kind === "changeScene" || value === "Unlock";
        const own = kind === "changeLock" ? "lock" : "object";
        return thing?.name && !thing.isPerson && isOpened ? plain(own, thing.name) : [];
      }
      case "giveRewards": {
        const set = story.quest?.rewardSets.find(({ number }) => number === questPart?.rewardSet);
        if (!story.quest || !set) return [];
        return paidBy(story.quest, set).flatMap((paid) => {
          switch (paid.kind) {
            case "items":
              return paid.items.flatMap(({ ref, count }) => item(ref.id, count));
            case "money":
              return plain("money", `${grouped(paid.amount)} ${coinOf(loaded).name}`);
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

  for (const story of stories) {
    for (const step of story.steps) {
      const needs = needsOf(loaded, step);
      if (needs) collect(step, needs.texts, rewardsIn(step.action, step));
    }
    objects(story);
  }
  // Two replies to the same person can bring the same thing, one for a trait and one for a skill.
  const all = [...collected].flatMap(([choice, own]) => [...own].map(([key, reward]) => ({ choice, key, reward }))); // prettier-ignore
  for (const { choice, key, reward } of all) {
    const others = all.filter((other) => other.choice !== choice && other.key === key && other.reward.quest === reward.quest); // prettier-ignore
    const instead = othersOf([...reward.instead, ...others.map((other) => labelOf(other.choice))]);
    collected.get(choice)!.set(key, { ...reward, instead });
  }

  /** A gap, a tunnel or a thing that opens. Each reply that does it is a start of its own, so no step has to pass one of them. */
  function objects(story: Story) {
    const { graph, speakers } = story;
    const wording = new CheckWording(loaded, speakers?.[0]?.level ?? 1);
    const asks = (checks: readonly (Check | null)[]): string | null => {
      const texts = checks.flatMap((check) => (check && wording.of(check).text) ?? []);
      return texts.length === 0 ? null : [...new Set(texts)].join(" and ");
    };
    for (const target of graph.nodes) {
      const action = target.actions.find(({ kind, who }) =>
        kind === "teleport"
          ? who?.role === "player"
          : kind === "changeScene" || kind === "changeLock",
      );
      if (!action) continue;
      const words = graph.nodes.flatMap(({ id, condition, replies }) =>
        replies.flatMap((reply) =>
          leads(graph, id, reply.port, target.id)
            ? [asks([condition, reply.condition, reply.check])]
            : [],
        ),
      );
      if (words.length === 0 || words.includes(null)) continue;
      const step = { story, speakers, nodeId: target.id, marks: speakers?.[0]?.marks ?? [] };
      collect(step, [[...new Set(words)].join(" or ")], rewardsIn(action, step));
    }
  }

  const sorted = (rewards: Iterable<Reward>) =>
    [...rewards].toSorted(
      (a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || sizeOf(b) - sizeOf(a),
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
/** What a player says in quotes, and what they do as the game writes it, such as `[Pet the creature]`. */
function spoken(text: string): string | null {
  const own = said(text);
  return own === null || own.startsWith("[") ? own : `"${own}"`;
}

/** No name of a trait or a race holds a tab. */
const statKey = (id: string, points: number) => `${id}\t${points}`;
function pointsIn(key: string, id: string): number | null {
  const [stat, points] = key.split("\t");
  return stat === id && points !== undefined ? Number(points) : null;
}
const sizeOf = ({ text }: Reward) => Number(/[\d,]+/.exec(text)?.[0].replaceAll(",", "") ?? 0);

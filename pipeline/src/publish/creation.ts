import type { Action } from "../../../contract/generated/snapshot.ts";
import type { CastLink, CreationDocument, Reward } from "./document.ts";
import { amountOf, grouped } from "./numbers.ts";
import type { Published } from "./site.ts";
import { CheckWording, coinOf, needsOf, type Step, type Story } from "./stories.ts";
import { shownText, slug } from "./text.ts";

const ORDER: readonly Reward["kind"][] = ["money", "item", "shortcut", "standing", "experience", "reputation", "way"]; // prettier-ignore
/** What moves a quest on, so a reply that leads there is another way through it. */
const MOVES = /^(?:setObjective|setQuestState|setQuestPhase|triggerQuestEvent|enableRewards)$/;

/** What `CheckWording` says for a trait or a race, such as `the Brute trait`. */
const OWN = /^(?:the (.+) trait|an? (.+) character)$/;

export function publishCreation(site: Published): CreationDocument {
  const { context, pageOf } = site.items;
  const { loaded, stories } = context;
  const { snapshot, rows } = loaded;
  const { characterCreation: creation } = snapshot.balance;
  const text = (value: string | null, what: string): string => {
    const shown = shownText(value);
    if (shown === null) throw new Error(`The export has no name for ${what}.`);
    return shown;
  };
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

  const found = new Map<string, Map<string, Reward>>();
  const add = (names: readonly string[], reward: Reward) => {
    for (const name of names) {
      const own = found.get(name) ?? new Map<string, Reward>();
      const key = reward.kind === "way" ? `way ${reward.quest}` : `${reward.kind} ${reward.text} ${reward.from}`; // prettier-ignore
      const known = own.get(key);
      // The same thing can wait at the end of several replies, and the one that takes the least counts.
      if (!known || known.also.length > reward.also.length) own.set(key, reward);
      found.set(name, own);
    }
  };
  const known = new Set(
    [...creation.traitChoices.map(({ id }) => rows.trait.get(id)?.name), ...snapshot.playableRaces.flatMap(({ name, races }) => [name, ...races.map(({ id }) => rows.race.get(id)?.name)])] // prettier-ignore
      .flatMap((name) => shownText(name ?? null) ?? []),
  );
  /** Whom a requirement is for, and what does as well, such as `Agility 6`. Null when it is for everyone. */
  const choiceIn = (need: string): { names: string[]; instead: string[] } | null => {
    const parts = need.split(" or ").map((part) => {
      const [, trait, race] = OWN.exec(part) ?? [];
      const name = trait ?? race;
      return name !== undefined && known.has(name) ? { name } : { part };
    });
    const names = parts.flatMap(({ name }) => name ?? []);
    return names.length === 0 ? null : { names, instead: parts.flatMap(({ part }) => part ?? []) };
  };
  const collect = (step: Step, texts: readonly string[], actions: readonly Action[]) => {
    const choices = texts.flatMap((each) => choiceIn(each) ?? []);
    // Two traits together are rarer than what one of them gets alone.
    const [choice, second] = choices;
    if (!choice || second || step.marks.length > 0) return;
    const { names, instead } = choice;
    const also = texts.filter((each) => choiceIn(each) === null);
    const [speaker] = step.speakers ?? [];
    const from = speaker?.name ?? null;
    for (const action of actions)
      for (const reward of rewardsIn(action, step))
        add(names, {
          ...reward,
          from,
          page: from === null ? null : (pages.get(from) ?? null),
          places: reward.kind === "shortcut" ? placesOf(step.speakers) : [],
          quest: shownText(step.story.quest?.name ?? null),
          also,
          instead,
        });
  };
  function rewardsIn(
    { kind, amount, subjects, who, questPart }: Action,
    { story }: Step,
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
    const plain = (own: Reward["kind"], said: string) => [{ kind: own, text: said, item: null }];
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
        return amount !== null && amount > 0 ? plain("reputation", `+${amount} reputation`) : [];
      case "changeFactionStanding":
        return amount !== null && amount > 0
          ? subjects.flatMap(({ id }) => {
              const name = shownText(rows.faction.get(id)?.name ?? null);
              return name === null ? [] : plain("standing", `+${amount} reputation with ${name}`);
            })
          : [];
      case "teleport":
        return plain("shortcut", "Shortcut");
      case "giveRewards": {
        const set = story.quest?.rewardSets.find(({ number }) => number === questPart?.rewardSet);
        return (set?.rewards ?? []).flatMap((reward) =>
          reward.items.length > 0
            ? reward.items.flatMap(({ ref, count }) => item(ref.id, count))
            : /Money|Gold|Currency/.test(reward.gameClass) && reward.amount !== null
              ? plain("money", `${grouped(reward.amount)} ${coinOf(loaded).name}`)
              : [],
        );
      }
      default:
        return [];
    }
  }

  for (const story of stories) {
    for (const step of story.steps) {
      const needs = needsOf(loaded, step);
      if (needs) collect(step, needs.texts, [step.action]);
    }
    shortcuts(story);
  }
  /** A gap or a tunnel. Each reply that leads through it is a start of its own, so no step has to pass one of them. */
  function shortcuts(story: Story) {
    const { graph, speakers } = story;
    const wording = new CheckWording(loaded, speakers?.[0]?.level ?? 1);
    const next = Map.groupBy(graph.edges, ({ from }) => from);
    const leads = (node: number, port: string | null, to: number): boolean => {
      const seen = new Set<number>();
      const open = (next.get(node) ?? []).flatMap((edge) => (edge.port === port ? edge.to : []));
      for (let id = open.pop(); id !== undefined; id = open.pop()) {
        if (id === to) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        open.push(...(next.get(id) ?? []).map((edge) => edge.to));
      }
      return false;
    };
    for (const target of graph.nodes) {
      const action = target.actions.find(({ kind, who }) => kind === "teleport" && who?.role === "player"); // prettier-ignore
      if (!action) continue;
      const checks = graph.nodes.flatMap(({ id, replies }) =>
        replies.flatMap(({ port, check }) => (leads(id, port, target.id) ? [check] : [])),
      );
      const words = checks.map((check) => (check === null ? null : wording.of(check).text));
      if (words.length === 0 || words.includes(null)) continue;
      const need = [...new Set(words)].join(" or ");
      const step = { story, nodeId: target.id, action, speakers, marks: speakers?.[0]?.marks ?? [] }; // prettier-ignore
      collect(step, [need], [action]);
    }
  }
  const rewardsOf = (names: readonly string[]) =>
    names
      .flatMap((name) => [...(found.get(name)?.values() ?? [])])
      .toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || sizeOf(b) - sizeOf(a));

  const statOf = (id: string) => rows.stat.get(id)?.gameId ?? id;
  return {
    picks: creation.traits,
    majorSkills: creation.majorSkills,
    attributePoints: creation.attributePoints,
    traits: creation.traitChoices
      .map(({ id }) => {
        const trait = rows.trait.get(id);
        if (trait === undefined) throw new Error(`The export has no trait ${id}.`);
        const name = text(trait.name, `the trait ${id}`);
        return {
          name,
          address: slug(name),
          description: ended(text(trait.description, `the description of ${name}`)),
          icon: trait.icon,
          needs: trait.requirement?.stat
            ? { stat: statOf(trait.requirement.stat.id), points: trait.requirement.minimum }
            : null,
          rewards: rewardsOf([name]),
        };
      })
      .toSorted((a, b) => rank(a.rewards) - rank(b.rewards) || a.name.localeCompare(b.name, "en")),
    races: snapshot.playableRaces.map((race) => {
      const name = text(race.name, `the race ${race.id}`);
      const called = race.races.flatMap(({ id }) => shownText(rows.race.get(id)?.name ?? null) ?? []); // prettier-ignore
      return {
        name,
        address: slug(name),
        description: ended(
          text(race.description, `the description of ${name}`).replace(/[{}]/g, ""),
        ),
        skills: race.skillModifiers.map(({ stat, value }) => ({
          stat: statOf(stat.id),
          points: value,
        })),
        // A conversation can know the race by another name than the character creation.
        rewards: rewardsOf([...new Set([name, ...called])]),
      };
    }),
    levelPoints: snapshot.levelPoints,
  };
}
const ended = (said: string) => (/[.!?]$/.test(said) ? said : `${said}.`);
const sizeOf = ({ text }: Reward) => Number(/[\d,]+/.exec(text)?.[0].replaceAll(",", "") ?? 0);
const rank = ([best]: readonly Reward[]) => (best ? ORDER.indexOf(best.kind) : ORDER.length);

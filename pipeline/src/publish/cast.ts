import type {
  CharacterFacts,
  Check,
  Faction,
  Graph,
  Position,
  Quest,
  Ref,
} from "../../../contract/generated/snapshot.ts";
import type { Figure } from "../reach/figures.ts";
import { movesOf, peopleIn, stepsTo } from "../reach/moves.ts";
import { fact } from "../reach/solver.ts";
import type { Carried } from "../rules/contents.ts";
import type { LoadedSnapshot, RowIndex } from "../snapshot/load.ts";
import type { Drawn } from "./chances.ts";
import {
  broughtBy as bringing,
  laterBy,
  momentCondition,
  notUntil,
  type QuestNames,
  until,
} from "./conditions.ts";
import type { CastLink, Condition } from "./document.ts";
import { doubtIn, together } from "./gate.ts";
import { atPlace } from "./at-place.ts";
import { counted, percent, shownText, slug, withArticle } from "./text.ts";
import { chanceEachDay, tryAgain } from "./daily.ts";
import { strangerOf } from "./nameless.ts";
import { isRole } from "./roles.ts";
import { pronounsOf, toldGender } from "./pronouns.ts";
import type { World } from "./world.ts";
import { UNNAMED } from "./unnamed.ts";

/** Someone whom a player can meet in one spot. */
export interface Appearance {
  readonly figure: Figure;
  readonly name: string;
  readonly facts: CharacterFacts;
  readonly position: Position;
  readonly level: number;
  readonly carries: Carried;
  /** The chance that they are there. */
  readonly chance: number;
  /** The scene of an encounter that brings them. Null for everyone else. */
  readonly drawn: Drawn | null;
  /** How many equal ones there are at least. */
  readonly count: number;
  readonly most: number;
  readonly conditions: readonly Condition[];
  readonly shop: Ref | null;
  /** A further spot of someone who is in the list already. */
  readonly isElsewhere: boolean;
}

/** Everyone who shares a page. */
export interface CastPage {
  readonly link: CastLink;
  readonly appearances: readonly Appearance[];
}

const DAY = 86_400;

export class Cast {
  /** By the id of the person. */
  readonly people = new Map<string, Appearance>();
  readonly appearances: readonly Appearance[];
  readonly #enemies: ReadonlySet<string>;
  /** By the id of a person, the conversations that nobody else has. */
  readonly #talks = new Map<string, Graph[]>();
  readonly #pages: Readonly<Record<CastLink["kind"], ReadonlyMap<string, CastPage>>>;

  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly world: World,
  ) {
    this.#enemies = enemiesOf(loaded.snapshot.factions);
    for (const [id, holders] of world.chain.holders) {
      const people = new Set(holders.map(({ figure }) => figure?.origin.kind === "person" ? figure.origin.id : null)); // prettier-ignore
      const [person] = people;
      const graph = loaded.rows.dialogue.get(id)?.graph;
      if (people.size === 1 && person != null && graph !== undefined)
        this.#talks.set(person, [...(this.#talks.get(person) ?? []), graph]);
    }
    const others: Appearance[] = [];
    const moved: Appearance[] = [];
    for (const figure of world.chain.figures) {
      const { origin } = figure;
      const conditions = this.#conditionsOf(figure);
      if (conditions === null) continue;
      const appearance = this.#appearance(figure, conditions);
      if (origin.kind !== "person") {
        others.push(appearance);
        continue;
      }
      // Quests bring in people whose record waits in a room that nobody can enter. One proven spot is enough.
      if (origin.isMoved) moved.push(appearance);
      const known = this.people.get(origin.id);
      if (
        known === undefined ||
        (doubtIn(known.conditions) !== null && doubtIn(conditions) === null)
      )
        this.people.set(origin.id, appearance);
    }
    const first = [...this.people.values()];
    const elsewhere = moved
      .filter((one) => !first.includes(one))
      .map((one) => ({ ...one, isElsewhere: true }));
    this.appearances = [...first, ...others, ...elsewhere];
    this.#pages = {
      person: pagesOf(this.appearances, "person"),
      creature: pagesOf(this.appearances, "creature"),
    };
  }

  get pages(): readonly CastPage[] {
    return [...this.#pages.person.values(), ...this.#pages.creature.values()];
  }

  /** Whether someone leaves a new character alone. Creatures count as wild. */
  isPeaceful({ humanoid, factions }: Pick<CharacterFacts, "humanoid" | "factions">): boolean {
    return humanoid && !factions.some(({ id }) => this.#enemies.has(id));
  }

  /** Whether several people share a page, such as the villagers of a place. */
  isCommon(link: CastLink | null): boolean {
    const page = link?.kind === "person" ? this.#pages.person.get(link.address) : undefined;
    return (page?.appearances.filter(({ isElsewhere }) => !isElsewhere).length ?? 0) > 1;
  }

  /** Someone in the middle of a sentence: `Ann`, `the Dock Hermit` or `a Dock Guard`, of whom there are several. */
  called(name: string, link: CastLink | null = this.linkOf(name)): string {
    if (link?.kind !== "creature" && !isRole(name)) return name;
    return link?.kind === "creature" || this.isCommon(link) ? withArticle(name) : `the ${name}`;
  }

  /** The page of someone by their name. Null for an object and for people with a random name. */
  linkOf(name: string | null, kind?: CastLink["kind"]): CastLink | null {
    const address = slug(name ?? "");
    const { person, creature } = this.#pages;
    const page =
      kind === undefined
        ? (person.get(address) ?? creature.get(address))
        : this.#pages[kind].get(address);
    return page?.link ?? null;
  }

  /** Set when a quest moves someone because a player talked to them where they were. */
  #firstTalk(personId: string, quest: Quest | null): Condition | null {
    const { snapshot, rows } = this.loaded;
    const person = rows.person.get(personId);
    const graph = quest?.graph;
    if (person === undefined || quest === null || graph == null) return null;
    const before = new Set(
      movesOf([quest]).flatMap(({ nodeId, action }) =>
        peopleIn(action.who, quest).includes(personId) ? [nodeId] : [],
      ),
    );
    // A set also visits what is added while it is walked.
    for (const id of before)
      for (const { from, to } of graph.edges) if (to === id) before.add(from);
    const asked = new Set<string>();
    const ask = (check: Check | null): void => {
      if (check === null || check.negated) return;
      if (check.kind === "questVariable" && check.name !== null && check.value === "True")
        asked.add(check.name);
      check.checks.forEach(ask);
    };
    for (const { id, condition, trigger, branches } of graph.nodes) {
      if (before.has(id))
        [condition, trigger, ...branches.map((one) => one.condition)].forEach(ask);
    }
    const isSaid = snapshot.dialogues.some(
      ({ id, graph: { nodes } }) =>
        person.facts.dialogues.some((ref) => ref.id === id) &&
        nodes.some(({ actions }) =>
          actions.some(
            ({ kind, name, questPart }) =>
              kind === "setQuestVariable" &&
              questPart?.quest.id === quest.id &&
              asked.has(name ?? ""),
          ),
        ),
    );
    if (!isSaid) return null;
    const { name } = this.world.place(person.position);
    const them = pronounsOf(
      toldGender(person.facts.gender, this.#talks.get(personId) ?? []),
    ).object;
    const clause = `you have talked to ${them} ${atPlace(name)}`;
    const moment = { relation: "after", clause, secret: null } as const;
    return momentCondition("later", moment, null, {
      ...UNNAMED,
      short: `After you talk to ${them}`,
    });
  }

  #genderOf({ origin, facts }: Figure): string | null {
    const own = origin.kind === "person" ? (this.#talks.get(origin.id) ?? []) : [];
    return toldGender(facts.gender, own);
  }

  #appearance(figure: Figure, conditions: readonly Condition[]): Appearance {
    const { position, level, carries, presence, shop } = figure;
    const facts = { ...figure.facts, gender: this.#genderOf(figure) };
    return {
      figure,
      name: nameOfCharacter(this.loaded.rows, facts),
      facts,
      position,
      level,
      carries,
      chance: presence.chance,
      drawn:
        figure.origin.kind === "encounter"
          ? { point: figure.origin.id, scene: figure.origin.scene }
          : null,
      count: presence.least,
      most: presence.most,
      conditions,
      shop,
      isElsewhere: false,
    };
  }

  /** How often a day brings someone with this name to the point of an encounter, whatever scene they are in. */
  #daily({ origin, facts, presence }: Figure): number {
    if (origin.kind !== "encounter") return 1;
    const name = nameOfCharacter(this.loaded.rows, facts);
    const others = new Map<number, number>();
    for (const { origin: other, presence: at, facts: who } of this.world.chain.figures) {
      if (other.kind !== "encounter" || other.id !== origin.id || other.scene === origin.scene)
        continue;
      if (other.checks.length === 0 && nameOfCharacter(this.loaded.rows, who) === name)
        others.set(other.scene, at.chance);
    }
    const elsewhere = [...others.values()].reduce((sum, chance) => sum + chance, 0);
    // A scene that has to be unlocked takes its share from the others, which don't count it in theirs.
    return presence.chance + elsewhere * (origin.checks.length === 0 ? 1 : 1 - presence.chance);
  }

  /** Null when no page must show them. */
  #conditionsOf(figure: Figure): readonly Condition[] | null {
    const { key, origin, position } = figure;
    const marks = this.world.marksOf(fact(key));
    if (marks === null) return null;
    const { rows } = this.loaded;
    switch (origin.kind) {
      case "person": {
        const { id, broughtBy } = origin;
        // Where a quest keeps someone is a part of its story, so only the page of the quest tells it.
        if (origin.keptBy !== null) return null;
        const talk = origin.isMoved ? this.#firstTalk(id, broughtBy) : null;
        if (talk !== null) return [talk, ...marks];
        if (broughtBy === null) return marks;
        const deeds = this.world.moments.beforeStep(broughtBy, stepsTo(broughtBy, id, position));
        const nameOf: QuestNames = (quest) => this.world.questName(quest);
        return [
          notUntil(
            until(deeds, nameOf, this.world.moments.wording) ?? bringing([broughtBy], nameOf),
          ),
          ...marks,
        ];
      }
      case "encounter": {
        const row = rows.encounter.get(origin.id);
        if (row === undefined) throw new Error(`There is no encounter ${origin.id}.`);
        const share = percent(Math.round(this.#daily(figure) * 100) / 100);
        // `RandomEncounterPoint.Update` draws again a day later, once the player was away in between.
        const random: Condition = {
          kind: "appears",
          text: `${chanceEachDay(share)} ${tryAgain(!figure.facts.humanoid)}`,
          short: `${share} each day`,
          ...UNNAMED,
          hours: null,
          share,
        };
        const needed =
          origin.checks.length === 0
            ? []
            : [laterBy(this.world.moments, origin.checks, (quest) => this.world.questName(quest))];
        return together([random], this.world.conditionsOf("encounter", row) ?? [], needed, marks);
      }
      case "spawner": {
        const row = rows.spawner.get(origin.id);
        if (row === undefined) throw new Error(`There is no spawner ${origin.id}.`);
        const { gameClass, respawnTime, respawns, isLater } = origin;
        const found = [...(this.world.conditionsOf("spawner", row) ?? [])];
        if (gameClass === "WazumoEgg") {
          found.push({
            kind: "appears",
            text: "Hatches from an egg when you get close.",
            short: "Hatches nearby",
            ...UNNAMED,
            hours: null,
            share: null,
          });
        }
        if (isLater) {
          const text = "Appears once you have killed the first ones here and left for a while.";
          found.push({
            kind: "respawn",
            text,
            short: "Appears once you have killed the first ones there",
            ...UNNAMED,
          });
        }
        if (respawnTime !== null && respawns.length > 0) {
          const back = counted(Math.max(Math.round(respawnTime / DAY), 1), "day");
          found.push({
            kind: "respawn",
            // `NPCRandomSpawner.TryRespawn` waits for the last of them, for the time and for the player to leave.
            text: `Comes back ${back} after you kill all of them here, once you've left the area.`,
            short: `Comes back after ${back}`,
            ...UNNAMED,
          });
        }
        return together(found, marks);
      }
    }
  }
}

export function kindOf({ humanoid }: CharacterFacts): CastLink["kind"] {
  return humanoid ? "person" : "creature";
}

/** One page for everyone with a name, because nothing else tells a player two of them apart. */
function pagesOf(
  appearances: readonly Appearance[],
  kind: CastLink["kind"],
): ReadonlyMap<string, CastPage> {
  const named = appearances.filter(
    ({ facts }) => kindOf(facts) === kind && !facts.randomName && shownText(facts.name) !== null,
  );
  return new Map(
    [...Map.groupBy(named, ({ name }) => slug(name))].map(([address, same]) => {
      const name = same[0]?.name ?? "";
      return [address, { link: { kind, name, address }, appearances: same }];
    }),
  );
}

/** The name in the game. Many townspeople get another one in every game, so the page calls them strangers. */
export function nameOfCharacter(rows: RowIndex, facts: CharacterFacts): string {
  const name = facts.randomName ? null : shownText(facts.name);
  if (name !== null) return name;
  const faction = facts.factions
    .map(({ id }) => rows.faction.get(id))
    .find((row) => row?.shownToPlayer === true && shownText(row.name) !== null);
  return strangerOf(faction === undefined ? null : shownText(faction.name));
}

/** The factions whose people attack a player on sight. The game calls that of the player Player. */
function enemiesOf(factions: readonly Faction[]): Set<string> {
  const own = factions.find(({ name }) => name === "Player")?.id;
  if (own === undefined) throw new Error("The export has no faction of the player.");
  const isEnemy = ({ stances }: Faction) =>
    stances.some(({ faction, enemy }) => enemy && faction.id === own);
  return new Set(factions.filter(isEnemy).map(({ id }) => id));
}

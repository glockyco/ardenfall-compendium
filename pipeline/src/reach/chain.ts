import type {
  Action,
  Container,
  Door,
  Graph,
  Node,
  Position,
  Quest,
  Recipe,
  Shop,
  ShopStock,
} from "../../../contract/generated/snapshot.ts";
import { Contents } from "../rules/contents.ts";
import { startingItems } from "../rules/start.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Checks } from "./checks.ts";
import { type Figure, figuresOf, sceneKey } from "./figures.ts";
import { type Holder, holdersOf } from "./holders.ts";
import {
  itemKey,
  memberKey,
  personKey,
  questKey,
  recipeKey,
  rowKey,
  shopKey,
  switchKey,
  unlockedKey,
} from "./keys.ts";
import { isMove, isReturn, movesOf, peopleIn, placementsOf } from "./moves.ts";
import {
  eventKey,
  NeedReader,
  NEVER_CREATED,
  objectiveKey,
  phaseKey,
  SCENE,
  type Scope,
  type Surroundings,
  variableKey,
} from "./needs.ts";
import { Presences } from "./presence.ts";
import { all, any, cut, fact, type Need, NOTHING, type Solver, unread } from "./solver.ts";

/** A step of a graph: an action with the node that it belongs to. */
interface Step {
  readonly scope: Scope;
  readonly node: Node;
  readonly action: Action;
  readonly key: string;
}

/** Steps that `variableKey`, a shop, a reward or `#moves` asks for. */
type ReadElsewhere =
  | "setQuestVariable"
  | "setGraphVariable"
  | "setGlobalVariable"
  | "enableRewards"
  | "giveRewards"
  | "switchShopStock"
  | "openTravel"
  | "travel"
  | "teleport";
/** Steps after which a player has nothing and gets nowhere that they couldn't before, as far as we follow. */
type LeadsNowhere =
  | "addJournalEntry"
  | "changeRelationship"
  | "changeFactionStanding"
  | "changeFactionStance"
  | "changeFactionEnemy"
  | "changeHostility"
  | "changeAlly"
  | "leaveFaction"
  | "takeItem"
  | "changeMoney"
  | "giveExperience"
  | "changeHealth"
  | "applyEffect"
  | "removeEffect"
  | "switchDiscount"
  | "openTraining"
  | "openInventory"
  | "startFight"
  | "kill"
  | "despawn"
  | "spawn"
  | "changeRoutine"
  | "changeDialogue"
  | "changeAppearance"
  | "changeWeather"
  | "addMapMarker"
  | "giveAchievement"
  | "repair"
  | "imprison"
  | "changeBounty"
  | "unlockKnowledge"
  | "switchRumour"
  | "showMessage"
  | "showTutorial"
  | "passTime"
  | "startConversation"
  | "addConversationMember"
  | "tellRumour"
  | "storeValue"
  | "script"
  | "other";

/** Something that puts a player somewhere without a door. */
interface Landing {
  readonly to: Position;
  readonly need: Need;
}

/**
 * The rules by which one thing in the game leads to another. Each says what an item, a conversation, a step
 * of a quest or anything else takes, and the `Solver` follows them.
 */
export class Chain {
  readonly figures: readonly Figure[];
  readonly holders: ReadonlyMap<string, readonly Holder[]>;
  readonly needs: NeedReader;
  readonly presences: Presences;
  readonly landings: Landing[] = [];
  readonly #steps: readonly Step[];
  readonly #keys = new Map<Action, string>();
  /** The conversations of each figure, by its key. */
  readonly #talks = new Map<string, Set<string>>();
  /** The quests that no step ends. */
  readonly #endless = new Set<string>();

  constructor(
    private readonly loaded: LoadedSnapshot,
    checks: Checks,
    private readonly solver: Solver,
    private readonly spot: (position: Position) => Need,
    surroundings: Surroundings,
  ) {
    this.figures = figuresOf(loaded);
    this.holders = holdersOf(loaded, this.figures, spot);
    for (const [id, holders] of this.holders) {
      for (const { figure } of holders) {
        if (figure === null) continue;
        const known = this.#talks.get(figure.key);
        if (known === undefined) this.#talks.set(figure.key, new Set([graphKey("dialogue", id)]));
        else known.add(graphKey("dialogue", id));
      }
    }
    this.#steps = this.#allSteps();
    for (const { action, key } of this.#steps) this.#keys.set(action, key);
    this.needs = new NeedReader(loaded, checks, surroundings, this.#steps);
    this.presences = new Presences(loaded, checks, this.needs);
    this.#findMoves();
    this.#scenes();
    this.#people();
    this.#graphs();
    this.#moves();
    this.#quests();
    this.#shops();
    this.#items();
  }

  /** What a step of a quest or a conversation takes. */
  step(action: Action): Need {
    const key = this.#keys.get(action);
    if (key === undefined) throw new Error(`No graph has this ${action.kind} step.`);
    return fact(key);
  }

  /** That a player comes to a node of a conversation. */
  spoken(dialogueId: string, node: number): Need {
    return fact(nodeKey(node, graphKey("dialogue", dialogueId)));
  }

  /** The facts that come only with a move of someone, by the person and then by the spot. */
  readonly #movedBy = new Map<string, Map<Position, Set<string>>>();

  /** By the spot. Empty for a person whom nothing moves. */
  movesOf(personId: string): ReadonlyMap<Position, ReadonlySet<string>> {
    return this.#movedBy.get(personId) ?? new Map();
  }

  lockOf(locked: Door | Container): Need {
    const during = "lockedDuring" in locked ? locked.lockedDuring : null;
    return this.needs.lock(locked.lock, locked.id, during);
  }

  container(container: Container): Need {
    return all(fact(rowKey("container", container.id)), this.lockOf(container));
  }

  /** What it takes that a part of a shop's stock is for sale. */
  stock(shop: Shop, { switchId, enabledAtStart }: ShopStock): Need {
    if (enabledAtStart) return NOTHING;
    const switching = this.#steps.filter(
      ({ action }) =>
        action.kind === "switchShopStock" &&
        action.name === switchId &&
        action.value === "True" &&
        action.subjects.some(({ id }) => id === shop.id),
    );
    if (switching.length === 0) return cut("Nothing puts this part of the stock on sale.", shop.id);
    return any(...switching.map(({ key }) => fact(key)));
  }

  /** What it takes that someone offers the shop that they have. */
  merchant({ key, shop }: Figure): Need {
    if (shop === null) return cut("They have no shop.", null);
    const opening = this.#steps.filter(
      ({ action, scope }) =>
        action.kind === "openShop" &&
        action.subjects.length === 0 &&
        this.#talks.get(key)?.has(scope.key) === true,
    );
    if (opening.length === 0) return cut("They never offer their shop.", shop.id);
    return all(fact(key), any(...opening.map((step) => fact(step.key))));
  }

  /** That a player can start a quest and end it, whether it ends well or not. Some have no end at all. */
  quest({ id }: Quest): Need {
    const state = (name: "started" | "succeeded" | "failed") => fact(questKey(id, name));
    if (this.#endless.has(id)) return state("started");
    return all(state("started"), any(state("succeeded"), state("failed")));
  }

  reward(quest: Quest, { number, given, enabledAtStart }: Quest["rewardSets"][number]): Need {
    const steps = (kind: Action["kind"]) =>
      this.#steps.filter(
        ({ action }) =>
          action.kind === kind &&
          action.value !== "False" &&
          action.questPart?.rewardSet === number &&
          action.questPart.quest.id === quest.id,
      );
    const stepOf = (kind: Action["kind"]): Need[] => steps(kind).map(({ key }) => fact(key));
    if (quest.disabled) return cut(NEVER_CREATED, quest.id);
    const giving = stepOf("giveRewards");
    const enabling = enabledAtStart ? [NOTHING] : stepOf("enableRewards");
    const end = given === "OnSuccess" ? "succeeded" : given === "OnFailure" ? "failed" : null;
    const ways = [
      ...giving,
      ...(end === null ? [] : enabling.map((need) => all(need, fact(questKey(quest.id, end))))),
    ];
    return ways.length === 0 ? cut("No step of the quest gives it.", quest.id) : any(...ways);
  }

  recipe({ id, ingredients }: Recipe): Need {
    const { items } = this.loaded.snapshot;
    return all(
      fact(recipeKey(id)),
      ...ingredients.map(({ item, tag }) => {
        if (item !== null) return fact(itemKey(item.id));
        const fitting = items.filter(({ tags }) => tags.some((one) => one.id === tag?.id));
        return any(...fitting.map((one) => fact(itemKey(one.id))));
      }),
    );
  }

  /** The facts that come only once a quest lets someone go whom it keeps from the start of the game. */
  readonly #freedBy = new Map<string, Set<string>>();

  /** Empty for a person whom no quest keeps. */
  releasesOf(personId: string): ReadonlySet<string> {
    return this.#freedBy.get(personId) ?? new Set();
  }

  #findMoves(): void {
    const placements = placementsOf(this.loaded);
    for (const { quest, nodeId, action } of movesOf(this.loaded.snapshot.quests)) {
      const target = quest.objects.find(({ number }) => number === action.questPart?.questObject);
      if (target === undefined) continue;
      const { nodes, edges } = quest.graph ?? { nodes: [], edges: [] };
      const found = new Set([nodeId]);
      // What always leads to the move comes with it too, such as a variable that is set just before.
      for (const id of found) {
        for (const { from } of edges.filter(({ to }) => to === id)) {
          const node = nodes.find((one) => one.id === from);
          const isOnlyWay = edges.filter((edge) => edge.from === from).length === 1;
          if (isOnlyWay && node?.replies.length === 0 && node.branches.length === 0)
            found.add(from);
        }
      }
      for (const id of peopleIn(action.who, quest)) {
        if (isReturn(placements.get(id), quest)) {
          const known = this.#freedBy.get(id) ?? new Set();
          for (const one of found) known.add(nodeKey(one, graphKey("quest", quest.id)));
          this.#freedBy.set(id, known);
          continue;
        }
        const spots = this.#movedBy.get(id) ?? new Map<Position, Set<string>>();
        for (const { position } of target.places) {
          if (position === null) continue;
          const known = spots.get(position) ?? new Set();
          for (const one of found) known.add(nodeKey(one, graphKey("quest", quest.id)));
          spots.set(position, known);
        }
        this.#movedBy.set(id, spots);
      }
    }
  }

  #allSteps(): Step[] {
    const { snapshot, rows } = this.loaded;
    const graphs: { kind: "quest" | "dialogue"; id: string; quest: Quest | null; graph: Graph }[] =
      [];
    for (const quest of snapshot.quests)
      if (quest.graph !== null)
        graphs.push({ kind: "quest", id: quest.id, quest, graph: quest.graph });
    for (const { id, quest, graph } of snapshot.dialogues)
      graphs.push({
        kind: "dialogue",
        id,
        quest: quest === null ? null : (rows.quest.get(quest.id) ?? null),
        graph,
      });
    return graphs.flatMap(({ kind, id, quest, graph }) => {
      const scope = { key: graphKey(kind, id), quest, graph };
      return graph.nodes.flatMap((node) =>
        [...node.actions, ...node.replies.flatMap((reply) => reply.actions)].map((action, at) => ({
          scope,
          node,
          action,
          key: `step ${at} of node ${node.id} in ${scope.key}`,
        })),
      );
    });
  }

  /** What stands in the scenes from the start or once something brings it in. */
  #scenes(): void {
    const { snapshot } = this.loaded;
    const { solver } = this;
    const add = (
      kind: Parameters<typeof rowKey>[0],
      rows: readonly {
        readonly id: string;
        readonly position: Position;
        readonly presentAtStart: boolean;
      }[],
    ): void => {
      for (const row of rows) {
        const presence = this.presences.of(kind, row).need;
        const spot = this.spot(row.position);
        // What isn't there tells more than where it would be.
        solver.rule(rowKey(kind, row.id), all(presence, spot));
      }
    };
    add("placedItem", snapshot.placedItems);
    add("plant", snapshot.plants);
    add("container", snapshot.containers);
    add("door", snapshot.doors);
    add("spawner", snapshot.spawners);
    add("encounter", snapshot.encounters);
    add(
      "speaker",
      snapshot.dialogues.flatMap(({ speakers }) =>
        speakers.map((speaker) => ({ ...speaker, id: speaker.objectId })),
      ),
    );
    // A random encounter is a switch with the id of its row, and the game draws it anew each time.
    for (const { id } of snapshot.encounters)
      solver.rule(switchKey(id), fact(rowKey("encounter", id)));
    for (const { id, scenes } of snapshot.encounters) {
      for (const [number, { conditions }] of scenes.entries())
        solver.rule(
          sceneKey(id, number),
          all(fact(rowKey("encounter", id)), this.needs.every(conditions, SCENE)),
        );
    }
    for (const locked of [...snapshot.doors, ...snapshot.containers]) {
      const { id, lock } = locked;
      if (lock === null) continue;
      const nothing = cut("Nothing opens its lock.", id);
      solver.rule(unlockedKey("object", id), nothing);
      if (lock.dialogue !== null) solver.rule(unlockedKey("dialogue", lock.dialogue.id), nothing);
    }
  }

  #people(): void {
    const { solver, loaded } = this;
    const movesTo = Map.groupBy(
      this.#steps.filter(({ action }) => isMove(action)),
      ({ action: { questPart, from } }) => {
        const part = questPart ?? from?.questPart ?? null;
        return `${part?.quest.id} ${part?.questObject}`;
      },
    );
    for (const figure of this.figures) {
      const { key, origin, position } = figure;
      if (origin.kind === "spawner") solver.rule(key, fact(rowKey("spawner", origin.id)));
      else if (origin.kind === "encounter")
        solver.rule(key, fact(sceneKey(origin.id, origin.scene)));
      else {
        const row = loaded.rows.person.get(origin.id);
        if (row === undefined) throw new Error(`There is no person ${origin.id}.`);
        const quest = origin.broughtBy;
        if (quest === null) {
          const { need } = this.presences.of("person", { ...row, presentAtStart: true });
          solver.rule(rowKey("person", row.id), all(this.spot(position), need));
          solver.rule(key, fact(rowKey("person", row.id)));
        } else {
          const objects = quest.objects.filter(({ places }) =>
            places.some((place) => place.position === position),
          );
          const steps = objects.flatMap(({ number }) => movesTo.get(`${quest.id} ${number}`) ?? []);
          const bringing = steps.map((step) => fact(step.key));
          solver.rule(
            key,
            all(
              this.spot(position),
              quest.disabled
                ? cut(NEVER_CREATED, quest.id)
                : bringing.length === 0
                  ? unread("Time of appearance in the quest unknown.")
                  : any(...bringing),
            ),
          );
        }
        solver.rule(personKey(origin.id), fact(key));
      }
    }
  }

  #graphs(): void {
    const { snapshot, rows } = this.loaded;
    for (const quest of snapshot.quests) {
      if (quest.graph === null) continue;
      // The rules of a quest run from the start of the game, also before the quest starts.
      const start = quest.disabled ? cut(NEVER_CREATED, quest.id) : NOTHING;
      this.#graph({ key: graphKey("quest", quest.id), quest, graph: quest.graph }, start);
    }
    for (const { id, quest: ref, graph } of snapshot.dialogues) {
      const quest = ref === null ? null : (rows.quest.get(ref.id) ?? null);
      const holders = this.holders.get(id) ?? [];
      const start =
        quest?.disabled === true
          ? cut(NEVER_CREATED, quest.id)
          : holders.length === 0
            ? cut("Nobody in the game has this conversation.", id)
            : any(...holders.map(({ need }) => need));
      this.#graph({ key: graphKey("dialogue", id), quest, graph }, start);
    }
    for (const step of this.#steps) this.#does(step);
    for (const { id } of snapshot.factions)
      if (!this.solver.isDecided(memberKey(id)))
        this.solver.rule(memberKey(id), cut("Only a faction can do it that nobody can join.", id));
  }

  #graph(scope: Scope & { readonly graph: Graph }, start: Need): void {
    const { solver, needs } = this;
    const { key, graph } = scope;
    const node = (id: number) => nodeKey(id, key);
    solver.rule(key, start);
    const nodes = new Map(graph.nodes.map((one) => [one.id, one]));
    for (const { id, entry, condition, trigger } of graph.nodes) {
      const own = needs.of(condition, scope);
      if (entry) solver.rule(node(id), all(fact(key), own, needs.of(trigger, scope)));
    }
    for (const { from, to, port } of graph.edges) {
      const [source, target] = [nodes.get(from), nodes.get(to)];
      if (source === undefined || target === undefined) continue;
      const replies = source.replies.filter(
        (reply) => port !== null && (reply.port === port || reply.failurePort === port),
      );
      const branch = source.branches.find((one) => one.port === port);
      // A failed check leads on through its own port, and anyone can fail.
      const ways = replies.map((reply) =>
        all(
          needs.of(reply.condition, scope),
          reply.failurePort === port ? NOTHING : needs.of(reply.check, scope),
        ),
      );
      solver.rule(
        node(to),
        all(
          fact(node(from)),
          ...(ways.length === 0 ? [] : [any(...ways)]),
          needs.of(branch?.condition ?? null, scope),
          needs.of(target.condition, scope),
        ),
      );
    }
    for (const source of graph.nodes) {
      for (const action of source.actions)
        solver.rule(this.#keys.get(action) ?? "", fact(node(source.id)));
      for (const reply of source.replies) {
        const need = all(fact(node(source.id)), needs.of(reply.condition, scope));
        for (const action of reply.actions) solver.rule(this.#keys.get(action) ?? "", need);
      }
    }
  }

  /** What a step brings about besides moving someone. */
  #does({ scope, action, key }: Step): void {
    const { solver, needs, loaded } = this;
    const { kind, value, questPart, subjects } = action;
    const done = fact(key);
    const questId = questPart?.quest.id ?? scope.quest?.id;
    const set = variableKey(action, scope);
    if (set !== null) solver.rule(set, done);
    switch (kind) {
      case "setQuestState":
        if (questId === undefined) return;
        if (value === "started" || value === "succeeded" || value === "failed")
          solver.rule(questKey(questId, value), done);
        return;
      case "setQuestPhase":
        if (questId === undefined || questPart?.phase == null) return;
        solver.rule(phaseKey(questId, questPart.phase), done);
        // `QuestInstance.SetCurrentPhaseIndex` starts a quest that hasn't started.
        solver.rule(questKey(questId, "started"), done);
        return;
      case "setObjective": {
        if (questId === undefined || questPart === null) return;
        const { phase, objective } = questPart;
        const state = (value ?? "").toLowerCase();
        solver.rule(objectiveKey(questId, phase, objective, state), done);
        // `QuestPhase.OnQuestObjectiveStateChanged`: failing what has to be done fails the quest.
        const row = loaded.rows.quest
          .get(questId)
          ?.phases.find(({ number }) => number === phase)
          ?.objectives.find(({ number }) => number === objective);
        if (state === "failed" && row?.optional === false && phase !== null)
          solver.rule(questKey(questId, "failed"), all(done, fact(phaseKey(questId, phase))));
        return;
      }
      case "triggerQuestEvent":
      case "scheduleQuestEvent":
        if (questId !== undefined && questPart?.event != null && value !== "Cancel")
          solver.rule(eventKey(questId, questPart.event), done);
        return;
      case "learnRecipe":
        for (const { id } of subjects) solver.rule(recipeKey(id), done);
        return;
      case "changeScene":
        for (const { objectId } of needs.object(questPart)?.places ?? [])
          if (objectId !== null) solver.rule(switchKey(objectId), done);
        return;
      case "changeLock": {
        if (value !== "Unlock") return;
        const places = needs.object(questPart)?.places ?? [];
        for (const { objectId } of places)
          if (objectId !== null) solver.rule(unlockedKey("object", objectId), done);
        const dialogue = loaded.snapshot.dialogues.find(({ graph }) => graph === scope.graph);
        if (places.length === 0 && dialogue !== undefined)
          solver.rule(unlockedKey("dialogue", dialogue.id), done);
        return;
      }
      case "giveItem":
        for (const { id } of subjects) solver.rule(itemKey(id), this.gift(action));
        return;
      case "changeContainer":
        if (value === "Add")
          for (const { id } of subjects) solver.rule(itemKey(id), this.filled(action));
        return;
      case "openShop":
        for (const { id } of subjects) solver.rule(shopKey(id), done);
        return;
      case "joinFaction":
        if (action.who?.role === "player")
          for (const { id } of subjects) solver.rule(memberKey(id), done);
        return;
      default:
        // A new kind of step has to say here or above what it leads to.
        kind satisfies ReadElsewhere | LeadsNowhere;
    }
  }

  /** An item that a step hands to the player, or to someone who can be robbed of it. */
  gift(action: Action): Need {
    return all(this.step(action), this.needs.who(action.who));
  }

  /** An item that a step puts into a container of a quest. */
  filled(action: Action): Need {
    const { container } = this.loaded.rows;
    const places = this.needs.object(action.questPart)?.places ?? [];
    const open = places.flatMap(({ objectId }) => {
      const row = container.get(objectId ?? "");
      return row === undefined ? [] : [this.container(row)];
    });
    if (open.length === 0) return all(this.step(action), unread("Container unknown."));
    return all(this.step(action), any(...open));
  }

  /** Where rides and steps put a player. */
  #moves(): void {
    const { snapshot, rows } = this.loaded;
    for (const { key, facts } of this.figures) {
      if (facts.travelRoutes.length === 0) continue;
      const opening = this.#steps.filter(
        ({ action, scope }) =>
          (action.kind === "openTravel" || action.kind === "travel") &&
          this.#talks.get(key)?.has(scope.key) === true,
      );
      if (opening.length === 0) continue;
      const need = all(fact(key), any(...opening.map((step) => fact(step.key))));
      for (const { place } of facts.travelRoutes) {
        const row = rows.place.get(place.id);
        const to = row?.travelPosition ?? row?.position ?? null;
        if (to !== null) this.landings.push({ to, need });
      }
    }
    for (const { action, key } of this.#steps) {
      const { who, questPart, from } = action;
      if (!isMove(action) || (who !== null && who.role !== "player")) continue;
      const need =
        who === null
          ? all(fact(key), unread("Unclear whether the quest takes the player along."))
          : fact(key);
      const object = this.needs.object(questPart) ?? this.needs.object(from?.questPart ?? null);
      for (const { position, who: other } of object?.places ?? [])
        if (position !== null && other?.ref?.kind !== "person")
          this.landings.push({ to: position, need });
    }
    const crime = unread("Unclear which crime leads into this prison.");
    for (const { prisons } of snapshot.crimeRegions)
      for (const { position } of prisons)
        if (position !== null) this.landings.push({ to: position, need: crime });
    const sent = unread("Unclear whether an area moves the player here.");
    for (const { effects } of snapshot.entryAreas)
      for (const { targets } of effects)
        for (const to of targets) this.landings.push({ to, need: sent });
  }

  #quests(): void {
    const { solver, needs } = this;
    for (const quest of this.loaded.snapshot.quests) {
      const { id, disabled, startsByItself, requiredPeople } = quest;
      const states = ["started", "succeeded", "failed"] as const;
      if (disabled)
        for (const state of states) solver.rule(questKey(id, state), cut(NEVER_CREATED, id));
      else {
        if (startsByItself) solver.rule(questKey(id, "started"), NOTHING);
        // The rule sets behind the scenes run without ever starting.
        else if (!solver.isDecided(questKey(id, "started")))
          solver.rule(questKey(id, "started"), cut("Nothing starts the quest.", id));
        if (!states.slice(1).some((state) => solver.isDecided(questKey(id, state)))) {
          this.#endless.add(id);
          solver.rule(questKey(id, "succeeded"), cut("Nothing ends the quest.", id));
        }
        for (const { who, failsOnDeath } of requiredPeople)
          if (failsOnDeath) solver.rule(questKey(id, "failed"), needs.who(who));
      }
    }
  }

  #shops(): void {
    const held = new Set(this.figures.flatMap(({ shop }) => shop?.id ?? []));
    for (const figure of this.figures)
      if (figure.shop !== null) this.solver.rule(shopKey(figure.shop.id), this.merchant(figure));
    for (const { id } of this.loaded.snapshot.shops)
      if (!held.has(id))
        this.solver.rule(shopKey(id), cut("Nobody in the game has this shop.", id));
  }

  /** Every way to an item. */
  #items(): void {
    const { snapshot } = this.loaded;
    const { solver } = this;
    const contents = new Contents(this.loaded.rows, (id) => id);
    const give = (ids: Iterable<string>, need: Need): void => {
      for (const id of ids) solver.rule(itemKey(id), need);
    };
    for (const { id, item } of snapshot.placedItems)
      give([item.id], fact(rowKey("placedItem", id)));
    for (const { id, item } of snapshot.plants)
      if (item !== null) give([item.id], fact(rowKey("plant", id)));
    for (const container of snapshot.containers)
      give(possible(contents.ofContainer(container)), this.container(container));
    for (const { key, carries, level } of this.figures)
      give(possible(contents.ofPerson(carries, level)), fact(key));
    for (const shop of snapshot.shops) {
      for (const stock of shop.stock)
        give(
          possible(contents.ofStock(stock, shop.level)),
          all(fact(shopKey(shop.id)), this.stock(shop, stock)),
        );
    }
    for (const quest of snapshot.quests) {
      for (const set of quest.rewardSets) {
        const ids = set.rewards.flatMap(({ items }) => items.map(({ ref }) => ref.id));
        if (ids.length > 0) give(ids, this.reward(quest, set));
      }
    }
    const { demoRewardsEnabled, demoRewards } = snapshot.balance.characterCreation;
    give(
      startingItems(this.loaded).map(({ ref }) => ref.id),
      NOTHING,
    );
    if (demoRewardsEnabled === true)
      give(
        (demoRewards ?? []).map(({ item }) => item.ref.id),
        NOTHING,
      );
    for (const { id, teachesRecipe } of snapshot.items)
      if (teachesRecipe !== null) solver.rule(recipeKey(teachesRecipe.id), fact(itemKey(id)));
    for (const recipe of snapshot.recipes) {
      if (recipe.knownAtStart) solver.rule(recipeKey(recipe.id), NOTHING);
      give(
        recipe.products.map(({ item }) => item.id),
        this.recipe(recipe),
      );
    }
  }
}

const nodeKey = (id: number, graph: string) => `node ${id} of ${graph}`;
const graphKey = (kind: "quest" | "dialogue", id: string) => `graph of ${kind} ${id}`;

/** The items that can come up at all. */
function possible(
  amounts: ReadonlyMap<string, { readonly chance: number; readonly max: number }>,
): string[] {
  return [...amounts].flatMap(([id, { chance, max }]) => (chance > 0 && max > 0 ? [id] : []));
}

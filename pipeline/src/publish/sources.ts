import { since } from "./since.ts";
import type {
  CountedRef,
  Position,
  Quest,
  Shop,
  ShopStock,
} from "../../../contract/generated/snapshot.ts";
import { type Amount, Contents } from "../rules/contents.ts";
import { unitsOf } from "../rules/money.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import { startingItems } from "../rules/start.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { type Appearance, type Cast, kindOf } from "./cast.ts";
import { CERTAIN, chanceOf, type Drawn } from "./chances.ts";
import {
  behindDoors,
  containerName,
  LOCK_LEVELS,
  lockConditions,
  momentCondition,
  offerConditions,
  offerWays,
  sinceTalk,
  until,
  wayForItself,
  THEFT,
  theftOf,
} from "./conditions.ts";
import type {
  CastLink,
  Condition,
  Link,
  Place,
  RewardCondition,
  Source,
  SourceKind,
  Spot,
} from "./document.ts";
import { type FactReader, productsBySkill, worth } from "./facts.ts";
import { byEffort } from "./easiest.ts";
import { marksIn, together } from "./gate.ts";
import { sharedConditions, sharedKey } from "./hints.ts";
import { grouped } from "./numbers.ts";
import { merchantsOf } from "./merchants.ts";
import { type Step, type Story, stepsOf } from "./stories.ts";
import { eitherOf } from "./asks.ts";
import { isSeveralThings } from "./plural.ts";
import { theOwn } from "./roles.ts";
import { takeCondition, type Taking } from "./taking.ts";
import { counted, listed, withArticle } from "./text.ts";
import type { World } from "./world.ts";
import { UNNAMED } from "./unnamed.ts";

/** One find of an item, before equal ones in a place become one row. */
interface Find {
  readonly kind: SourceKind;
  readonly from: string | null;
  /** The page of that person or creature. */
  readonly page?: CastLink | null;
  readonly position: Position | null;
  readonly odds: Amount;
  readonly drawn?: Drawn | null;
  readonly ofDraw?: number | undefined;
  /** How many equal ones stand there. One without the number. */
  readonly count?: number;
  readonly price?: number;
  readonly conditions: readonly Condition[];
  /** How a player gets it from someone, and the gender of whoever that is. */
  readonly taking?: Taking & { readonly gender: string | null };
  readonly recipe?: Source["recipe"];
}

/** With what the closed doors on the way there ask for, which stands before everything else. */
interface Found extends Find {
  readonly doors: readonly Condition[];
}

const exactly = (count: number): Amount => ({
  chance: 1,
  min: count,
  least: count,
  max: count,
});

export interface SourceContext {
  readonly loaded: LoadedSnapshot;
  readonly world: World;
  readonly cast: Cast;
  readonly stories: readonly Story[];
  readonly facts: FactReader;
  readonly link: (itemId: string) => Link | null;
  /** The id that stands for all rows of one version. Rows without a page stand for themselves. */
  readonly versionOf: (itemId: string) => string;
}

/** The sources of each version by the id that stands for it. */
export function findSources(context: SourceContext): Map<string, Source[]> {
  const finder = new Finder(context);
  finder.lying();
  finder.plants();
  finder.containers();
  finder.carried();
  finder.shops();
  finder.storySteps();
  finder.rewards();
  finder.start();
  // Whether a recipe can be learned depends on every other source.
  finder.recipes();
  return finder.sources();
}

class Finder {
  readonly #finds = new Map<string, Found[]>();
  readonly #contents: Contents;
  readonly #steps: readonly Step[];

  constructor(private readonly context: SourceContext) {
    this.#contents = new Contents(context.loaded.rows, context.versionOf);
    this.#steps = stepsOf(context.stories);
  }

  sources(): Map<string, Source[]> {
    return new Map(
      [...this.#finds].map(([id, finds]) => [id, rowsOf(id, finds, this.context)] as const),
    );
  }

  /** So many things that are there for certain. */
  #exactly(itemId: string, count: number): Amount {
    return exactly(count * unitsOf(this.context.loaded.rows, itemId));
  }

  lying(): void {
    const { snapshot } = this.context.loaded;
    for (const placed of snapshot.placedItems) {
      const { item, position, count, droppedBy, owners } = placed;
      const there = this.context.world.conditionsOf("placedItem", placed);
      if (there === null) continue;
      const isDropped = droppedBy !== null;
      if (isDropped && droppedBy !== "Minko")
        throw new Error(`What is a ${droppedBy} to a player?`);
      this.#add(item.id, {
        kind: isDropped ? "minko" : "lying",
        from: isDropped ? droppedBy : null,
        position,
        odds: this.#exactly(item.id, count),
        conditions: [
          ...(owners.length > 0 ? [THEFT] : []),
          ...there,
          ...(isDropped
            ? [
                {
                  kind: "given",
                  text: "Drops it when you get close or hit it.",
                  short: "Drops it when near or hit",
                  ...UNNAMED,
                } as const,
              ]
            : []),
        ],
      });
    }
  }

  plants(): void {
    const { snapshot } = this.context.loaded;
    for (const plant of snapshot.plants) {
      const { item, position, count, regrowDays } = plant;
      const there = this.context.world.conditionsOf("plant", plant);
      if (item === null || there === null) continue;
      const days = regrowDays === null ? null : counted(regrowDays, "day");
      const regrows: Condition = {
        kind: "regrows",
        text:
          days === null
            ? "Picked plants don't grow back."
            : `Picked plants grow back after ${days}.`,
        short: days === null ? "Grows once" : `Back after ${days}`,
        ...UNNAMED,
      };
      this.#add(item.id, {
        kind: "plant",
        from: null,
        position,
        odds: exactly(count),
        conditions: [regrows, ...there],
      });
    }
  }

  containers(): void {
    const { snapshot, rows } = this.context.loaded;
    for (const container of snapshot.containers) {
      const { body, position, owners, lock } = container;
      const { world } = this.context;
      const there = world.conditionsOf("container", container);
      const marks = world.marksOf(world.chain.container(container));
      if (there === null || marks === null) continue;
      const conditions = [
        ...(lock === null ? [] : lockConditions(this.context, lock, null)),
        ...(owners.length > 0 ? [theftOf(lock)] : []),
        ...together(there, marks),
      ];
      const from = containerName(rows, container);
      for (const [id, odds] of this.#contents.ofContainer(container)) {
        this.#add(id, {
          kind: body === null ? "container" : "body",
          from,
          position,
          odds,
          conditions,
        });
      }
    }
  }

  /** What people and creatures have on them. */
  carried(): void {
    for (const appearance of this.context.cast.appearances) {
      // Moving somewhere doubles nobody's pockets.
      if (appearance.isElsewhere) continue;
      const { facts, position, chance, drawn, carries, level } = appearance;
      const isCreature = !facts.humanoid;
      const isPeaceful = this.context.cast.isPeaceful(facts);
      const carried = this.#contents.ofPerson(carries, level);
      const bounty = isPeaceful ? this.#bountyFor(appearance) : [];
      for (const [id, odds] of carried) {
        const taking: Taking = {
          isPeaceful,
          ...(isCreature || !facts.canBePickpocketed
            ? { inPockets: "never", isWorn: false }
            : this.#worn(id, [...carried.keys()])),
        };
        this.#add(id, {
          kind: isCreature ? "creature" : "person",
          from: appearance.name,
          page: facts.randomName ? null : this.context.cast.linkOf(appearance.name, kindOf(facts)),
          position,
          odds: { ...odds, chance: odds.chance * chance },
          drawn,
          ofDraw: chance,
          count: appearance.count,
          taking: { ...taking, gender: facts.gender },
          conditions: [...bounty, ...appearance.conditions],
        });
      }
    }
  }

  #bountyFor({ facts, position }: Appearance): Condition[] {
    const { rows, rules } = this.context.loaded;
    const cell = rows.cell.get(position.cell?.id ?? "");
    const hasCrimeRegion = cell !== undefined && cell.crimeRegion !== null;
    const bounty = rules.killBounty({ facts, hasCrimeRegion });
    if (bounty === null) return [];
    const cost = grouped(bounty);
    return [
      {
        kind: "bounty",
        text: `If anyone sees the kill, you get a bounty of ${cost}.`,
        short: `bounty of ${cost}`,
        ...UNNAMED,
      },
    ];
  }

  /**
   * Whether someone wears a thing or has it in their pockets. `CharacterBase.AutoEquipInventory` puts on the best thing for each slot, and
   * `PickpocketController.HidePickpocketItem` hides from a thief what is worn.
   */
  #worn(itemId: string, carried: readonly string[]): Pick<Taking, "inPockets" | "isWorn"> {
    const equipmentOf = (id: string) => this.context.loaded.rows.item.get(id)?.equipment ?? null;
    const own = equipmentOf(itemId);
    const slots: readonly string[] = own?.slots ?? [];
    if (slots.length === 0) return { inPockets: "always", isWorn: false };
    const taken = carried.reduce((sum, id) => {
      const other = id === itemId ? null : equipmentOf(id);
      const shared = other?.slots.filter((slot) => slots.includes(slot)).length ?? 0;
      return sum + (other?.usesAllSlots ? shared : Math.min(shared, 1));
    }, 0);
    const isWorn = taken + (own?.usesAllSlots ? slots.length : 1) <= slots.length;
    return { inPockets: isWorn ? "never" : "sometimes", isWorn };
  }

  shops(): void {
    const { rows, rules } = this.context.loaded;
    const { versionOf } = this.context;
    for (const { merchant, page, position, chance, drawn, shopId, conditions } of merchantsOf(
      this.context,
      this.#steps,
    )) {
      const shop = rows.shop.get(shopId);
      if (shop === undefined) continue;
      const days = rules.stockDays(shopId);
      const every = days === 1 ? "every day" : `every ${days} days`;
      for (const stock of shop.stock) {
        const enabled = this.#stockCondition(stock, shop);
        if (enabled === null) continue;
        const loot = this.#contents.ofStock(stock, shop.level);
        for (const [id, odds] of loot) {
          const row = rows.item.get(id);
          if (row === undefined) continue;
          const value = worth(row);
          const isCertain = odds.chance * chance >= CERTAIN;
          const limits = together(enabled, conditions);
          // Nothing is always in stock at a shop that isn't always there.
          const isLimited = limits.some((one) => one.kind !== "needs" || one.until !== null);
          this.#add(id, {
            kind: "shop",
            from: merchant,
            page,
            position,
            // On a day without the merchant, the goods aren't there either.
            odds: { ...odds, chance: odds.chance * chance },
            drawn,
            ofDraw: chance,
            price: rules.price(shopId, value, (other) => versionOf(other) === id),
            conditions: [
              ...(isLimited
                ? []
                : [
                    {
                      kind: "stock" as const,
                      text: isCertain ? "Always in stock." : `The stock changes ${every}.`,
                      short: isCertain
                        ? "Always in stock"
                        : days === 1
                          ? "New stock daily"
                          : `New stock ${every}`,
                      ...UNNAMED,
                    },
                  ]),
              ...limits,
              ...this.#onDisplay(shopId, value),
            ],
          });
        }
      }
    }
  }

  /** What conversations and quests give. */
  storySteps(): void {
    const { rows } = this.context.loaded;
    const { world } = this.context;
    for (const { story, speakers, nodeId, action, marks: doubts } of this.#steps) {
      const { kind, who, subjects, amount, value } = action;
      const isGift = kind === "giveItem" && who?.role === "player";
      const isForPerson =
        kind === "giveItem" && (who?.role === "questObject" || who?.role === "speaker");
      const fillsContainer = kind === "changeContainer" && value === "Add";
      if (!isGift && !isForPerson && !fillsContainer) continue;
      const offer = offerConditions(this.context.loaded, this.context.link, world, {
        story,
        nodeId,
        action,
      });
      if (offer === null) continue;
      const { needs, when: conditions } = offer;
      const count = Math.abs(amount ?? 1);
      for (const { id } of subjects) {
        // Some conversations hand back what they asked for.
        if (needs.some(({ itemIds }) => itemIds.includes(id))) continue;
        const odds = this.#exactly(id, count);
        if (isGift) {
          const givers = speakers ?? [];
          const ways = offerWays(this.context.loaded, this.context.link, world, { story, nodeId, action }) ?? []; // prettier-ignore
          for (const giver of givers.length > 0 ? givers : [null]) {
            this.#add(id, {
              kind: "gift",
              from: giver?.name ?? null,
              page: giver?.isPerson === true ? this.context.cast.linkOf(giver.name) : null,
              position: giver?.position ?? null,
              odds,
              conditions: together(ways, giver?.marks ?? [], doubts),
            });
          }
          continue;
        }
        const number = action.questPart?.questObject ?? who?.questObject;
        const object = this.#questOf(
          action.questPart?.quest.id ?? who?.quest?.id,
          story,
        )?.objects.find((candidate) => candidate.number === number);
        if (fillsContainer) {
          for (const { objectId } of object?.places ?? []) {
            const container = rows.container.get(objectId ?? "");
            if (container === undefined) continue;
            const from = containerName(this.context.loaded.rows, container);
            const { position } = container;
            const there = world.conditionsOf("container", container);
            const marks = world.marksOf(world.chain.filled(action));
            if (there === null || marks === null) continue;
            const all = together(conditions, there, marks);
            this.#add(id, { kind: "container", from, position, odds, conditions: all });
          }
          continue;
        }
        const holders =
          who?.role === "speaker"
            ? (speakers ?? [])
            : (object?.people ?? []).flatMap(
                (person) => this.context.cast.people.get(person.id) ?? [],
              );
        for (const holder of holders) {
          this.#add(id, {
            kind: "person",
            from: holder.name,
            page: this.context.cast.linkOf(holder.name),
            position: holder.position,
            odds,
            taking: { isPeaceful: false, inPockets: "always", isWorn: false, gender: null },
            conditions: together(
              conditions,
              "marks" in holder ? holder.marks : marksIn(holder.conditions),
              doubts,
            ),
          });
        }
      }
    }
  }

  rewards(): void {
    const { world } = this.context;
    for (const quest of this.context.loaded.snapshot.quests) {
      const name = world.questName(quest);
      if (quest.disabled || name === null) continue;
      for (const set of quest.rewardSets) {
        const { given: when, enabledAtStart } = set;
        const marks = world.marksOf(world.chain.reward(quest, set));
        if (marks === null) continue;
        const reward = rewardFor(
          when === "OnFailure"
            ? "failure"
            : when === "OnSuccess" && enabledAtStart
              ? "success"
              : "choice",
        );
        for (const paid of paidBy(quest, set)) {
          if (paid.kind !== "items") continue;
          for (const { ref, count } of paid.items) {
            this.#add(ref.id, {
              kind: "reward",
              from: name,
              position: null,
              odds: this.#exactly(ref.id, count),
              conditions: [reward, ...marks],
            });
          }
        }
      }
    }
  }

  start(): void {
    const { demoRewardsEnabled, demoRewards } =
      this.context.loaded.snapshot.balance.characterCreation;
    const add = ({ ref, count }: CountedRef, conditions: readonly Condition[]): void =>
      this.#add(ref.id, {
        kind: "start",
        from: null,
        position: null,
        odds: this.#exactly(ref.id, count),
        conditions,
      });
    for (const item of startingItems(this.context.loaded)) add(item, []);
    if (demoRewardsEnabled !== true) return;
    const text = "For new characters of players who played the Demo.";
    const reward: Condition = { kind: "given", text, short: "Demo reward", ...UNNAMED };
    for (const { item } of demoRewards ?? []) add(item, [reward]);
  }

  recipes(): void {
    const { snapshot, rows } = this.context.loaded;
    const found = new Set(this.#finds.keys());
    const learned = new Set(
      this.#steps.flatMap(({ action }) =>
        action.kind === "learnRecipe" ? action.subjects.map(({ id }) => id) : [],
      ),
    );
    for (const recipe of snapshot.recipes) {
      const teachers = snapshot.items.filter(
        ({ id, teachesRecipe }) =>
          teachesRecipe?.id === recipe.id && found.has(this.context.versionOf(id)),
      );
      if (!recipe.knownAtStart && teachers.length === 0 && !learned.has(recipe.id)) continue;
      const marks = this.context.world.marksOf(this.context.world.chain.recipe(recipe));
      if (marks === null) continue;
      const facts = this.context.facts.recipe(recipe);
      for (const { itemId, skill } of productsBySkill(recipe)) {
        const version = this.context.versionOf(itemId);
        // One recipe asks for the very thing that it makes.
        const asksForItself = recipe.ingredients.some(
          ({ item }) => item !== null && this.context.versionOf(item.id) === version,
        );
        if (asksForItself || rows.item.get(itemId) === undefined) continue;
        const conditions: Condition[] = [];
        if (skill !== null) {
          const range =
            skill.to === null
              ? `${skill.from} or more`
              : skill.from === 0
                ? `up to ${skill.to}`
                : `${skill.from} to ${skill.to}`;
          conditions.push({
            kind: "skill",
            text: `With ${facts.skill} ${range}.`,
            short: `${facts.skill} ${range}`,
            ...UNNAMED,
            isMet: skill.from === 0 && skill.to !== null,
          });
        }
        const items = teachers.flatMap(({ id }) => this.context.link(id) ?? []);
        const names = items.map(({ name }) => name);
        const how =
          names.length === 0 ? "in a conversation" : `from ${listed(names.map(theOwn), "or")}`;
        conditions.push({
          kind: "learn",
          how: recipe.knownAtStart ? null : how,
          text: recipe.knownAtStart ? "Recipe known from the start." : `You learn it ${how}.`,
          short: recipe.knownAtStart
            ? "Known from the start"
            : items.length === 0
              ? "Learned in a conversation"
              : "Needs the recipe",
          ...UNNAMED,
          items,
        });
        conditions.push(...marks);
        this.#add(itemId, {
          kind: "recipe",
          from: facts.name,
          position: null,
          odds: exactly(1),
          conditions,
          recipe: facts,
        });
      }
    }
  }

  #add(itemId: string, find: Find): void {
    if (find.odds.max <= 0 || find.odds.chance <= 0) return;
    const version = this.context.versionOf(itemId);
    const doors = find.position === null ? [] : this.context.world.doorsBefore(find.position);
    const own = this.context.link(itemId)?.name;
    // Whoever needs this very item to get there doesn't find the first one there.
    const conditions = find.conditions.map((condition) =>
      condition.kind === "way" &&
      own !== undefined &&
      condition.items.some(({ name }) => name === own)
        ? wayForItself(own)
        : condition,
    );
    const complete = { ...find, doors: behindDoors(this.context, doors), conditions };
    const finds = this.#finds.get(version);
    if (finds === undefined) this.#finds.set(version, [complete]);
    else finds.push(complete);
  }

  /** What has to happen before a shop offers a part of its stock. Null when it never does. */
  #stockCondition(stock: ShopStock, shop: Shop): Condition[] | null {
    const { switchId, enabledAtStart } = stock;
    if (enabledAtStart) return [];
    const { world } = this.context;
    const marks = world.marksOf(world.chain.stock(shop, stock));
    if (marks === null) return null;
    const switching = this.#steps.filter(
      ({ action }) =>
        action.kind === "switchShopStock" &&
        action.name === switchId &&
        action.value === "True" &&
        action.subjects.some(({ id }) => id === shop.id),
    );
    const names = new Set(
      switching.flatMap(({ speakers }) => (speakers ?? []).flatMap(({ name }) => name ?? [])),
    );
    const deeds = switching.map(({ story: { graph }, nodeId, action }) =>
      until(
        world.moments.beforeTalk(graph, nodeId, action),
        (quest) => world.questName(quest),
        world.moments.wording,
      ),
    );
    // One conversation that asks for nothing is enough.
    const before = deeds.includes(null) ? null : deeds[0];
    const who = listed([...names], "or");
    const partner = who === "" ? "" : ` with ${who}`;
    return [
      momentCondition(
        "later",
        {
          relation: "sale",
          clause:
            before == null
              ? `after a conversation${partner}`
              : who === ""
                ? since(before.text, before.secret)
                : sinceTalk(before, who),
          secret: before?.secret ?? null,
        },
        null,
        {
          short: before?.short ?? "After a conversation",
          quests: before?.quests ?? [],
          people: [...new Set([...(before?.people ?? []), ...names])],
        },
      ),
      ...marks,
    ];
  }

  #onDisplay(shopId: string, value: number): Condition[] {
    const displays = this.context.loaded.snapshot.containers.filter((container) => {
      const { shop } = container;
      if (shop?.shop.id !== shopId || value > shop.maxValue) return false;
      const there = this.context.world.conditionsOf("container", container);
      return there !== null && marksIn(there).length === 0;
    });
    if (displays.length === 0) return [];
    const names = [
      ...Map.groupBy(displays, (container) => containerName(this.context.loaded.rows, container)),
    ].map(([name, same]) => {
      const levels = new Set(
        same.flatMap(({ lock }) => (lock?.state === "Unlocked" ? [] : (lock?.levelName ?? []))),
      );
      const ordered = LOCK_LEVELS.filter((level) => levels.has(level));
      // "Crate" is a word, and "Large Crate" a name.
      if (ordered.length === 0 && /^\p{Lu}\p{Ll}+$/u.test(name))
        return withArticle(name.toLowerCase());
      return ordered.length === 0 ? name : `${name} (locked, ${listed(ordered, "or")})`;
    });
    // `ShopContainer` draws them from the stock, and with a new stock it draws again and closes its lock.
    const isLocked = displays.some(({ lock }) => lock !== null && lock.state !== "Unlocked");
    const text =
      `You can steal a few of the goods from ${listed(names, "or")}. ` +
      `Every new stock changes them${isLocked ? ", and then it is locked again" : ""}.`;
    return [{ kind: "display", text, short: "Some on display", ...UNNAMED }];
  }

  #questOf(id: string | undefined, story: Story): Quest | undefined {
    return id === undefined ? (story.quest ?? undefined) : this.context.loaded.rows.quest.get(id);
  }
}

const REWARDED = {
  success: { text: "When you complete the quest.", short: "On completion" },
  failure: { text: "When the quest fails.", short: "On failure" },
  choice: { text: "Possible reward, depending on your choices.", short: "Possible reward" },
} as const;

const rewardFor = (when: RewardCondition["when"]): RewardCondition => ({
  ...UNNAMED,
  ...REWARDED[when],
  kind: "reward",
  when,
});

/** One row for equal finds in one place, the easiest first. */
function rowsOf(
  itemId: string,
  finds: readonly Found[],
  { world, cast, link, loaded }: Pick<SourceContext, "world" | "cast" | "link" | "loaded">,
): Source[] {
  const item = {
    isPlural: isSeveralThings(link(itemId)?.name ?? "", ""),
    isWeapon: /^(?:Melee|Bow|Arrow|Throwing|StaveSpell)ItemData$/.test(
      loaded.rows.item.get(itemId)?.gameClass ?? "",
    ),
  };
  const groups = new Map<string, { place: Place | null; finds: Found[] }>();
  for (const find of finds) {
    const place = find.position === null ? null : world.place(find.position);
    const key = sharedKey([
      find.kind,
      find.from,
      place?.name,
      place?.address,
      place?.region,
      find.odds.chance >= CERTAIN,
      // Each of the things in a row gives the same, so that the amount of the row holds for every spot.
      find.odds.least,
      find.odds.max,
      find.price,
      find.doors,
      find.conditions,
      // Two people of one name share a row, whether they are men or women.
      { ...find.taking, gender: null },
      find.recipe,
    ]);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { place, finds: [find] });
    else group.finds.push(find);
  }
  return byEffort(
    mergeWays([...groups.values()].map(({ place, finds: equal }) => row(place, equal, world, cast, item))), // prettier-ignore
    world,
  );
}

function row(
  place: Place | null,
  finds: readonly Found[],
  world: World,
  cast: Cast,
  item: Parameters<typeof takeCondition>[3],
): Source {
  const [first] = finds;
  if (first === undefined) throw new Error("A source needs a find.");
  const spots = new Map<string, Spot>();
  for (const { position } of finds) {
    if (position === null) continue;
    const spot = world.spot(position);
    spots.set(JSON.stringify(spot), spot);
  }
  const page = first.page ?? null;
  const shared = sharedConditions(finds.map(({ conditions }) => conditions));
  const count = first.position === null ? 1 : finds.reduce((sum, one) => sum + (one.count ?? 1), 0);
  const { taking, from } = first;
  const owner =
    from === null || page?.kind !== "person" || count > 1 || spots.size > 1
      ? null
      : { name: cast.called(from, page), gender: taking?.gender ?? null };
  return {
    kind: first.kind,
    from,
    page,
    place,
    spots: [...spots.values()],
    count,
    amount: {
      from: Math.min(...finds.map(({ odds }) => odds.least)),
      to: Math.max(...finds.map(({ odds }) => odds.max)),
    },
    chance: chanceOf(
      finds.map(({ odds, drawn, ofDraw }) => ({
        chance: odds.chance,
        drawn: drawn ?? null,
        ofDraw,
      })),
    ),
    price: first.price ?? null,
    conditions: [
      // Its own lock stands beside its name, before the doors on the way.
      ...shared.filter(({ kind: what }) => what === "locked"),
      ...first.doors,
      ...(taking ? [takeCondition(taking, owner, from && cast.called(from, page), item)] : []),
      ...shared.filter(({ kind: what }) => !/^(?:locked|respawn|regrows)$/.test(what)),
      // How it comes back stands after what brings it at all.
      ...shared.filter(({ kind: what }) => /^(?:respawn|regrows)$/.test(what)),
    ],
    recipe: first.recipe ?? null,
  };
}

/** One gift can have several ways to it. Each way asks for something else, and one of them is enough. */
function mergeWays(sources: readonly Source[]): Source[] {
  const merged = new Map<string, Source>();
  for (const source of sources) {
    const needs = source.conditions.filter(({ kind }) => kind === "needs");
    const others = source.conditions.filter(({ kind }) => kind !== "needs");
    const key = JSON.stringify([source.kind, source.from, source.place, source.amount, others]);
    const known = merged.get(key);
    if (source.kind !== "gift" || known === undefined) {
      merged.set(source.kind === "gift" ? key : `${merged.size}`, source);
      continue;
    }
    const knownNeeds = known.conditions.filter(({ kind }) => kind === "needs");
    if (knownNeeds.length === 0 || needs.length === 0) {
      merged.set(key, { ...known, conditions: others });
      continue;
    }
    merged.set(key, {
      ...known,
      conditions: [eitherOf([knownNeeds, needs]), ...others],
    });
  }
  return [...merged.values()];
}

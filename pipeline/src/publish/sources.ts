import type {
  Container,
  CountedRef,
  Lock,
  Position,
  Quest,
  ShopStock,
} from "../../../contract/generated/snapshot.ts";
import { type Loot, LootOdds, type Odds } from "../rules/loot.ts";
import { buyingPrice, newCharacter } from "../rules/prices.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { type Appearance, type Cast, LATER } from "./cast.ts";
import type { Condition, Link, Place, Source, SourceKind, Spot } from "./document.ts";
import { type FactReader, productsBySkill, worth } from "./facts.ts";
import { questName } from "./quests.ts";
import { needsOf, type Step, type Story, stepsOf } from "./stories.ts";
import { capitalized, counted, listed, shownText, slug } from "./text.ts";
import type { World } from "./world.ts";

/** One find of an item, before equal ones in a place become one row. */
interface Find {
  readonly kind: SourceKind;
  readonly from: string | null;
  readonly position: Position | null;
  readonly odds: Pick<Odds, "chance" | "min" | "max">;
  /** How many equal ones stand there. One without the number. */
  readonly count?: number;
  readonly price?: number;
  readonly conditions: readonly Condition[];
  readonly recipe?: Source["recipe"];
}

const CERTAIN = 1 - 1e-9;
const LOCK_LEVELS = ["Very Easy", "Easy", "Medium", "Hard", "Very Hard"] as const;
const THEFT: Condition = {
  kind: "theft",
  text: "It has an owner. Taking it is theft.",
  short: "Theft",
  items: [],
};

const PICKPOCKET: Condition = {
  kind: "take",
  text: "Pickpocket or kill them to take it.",
  short: "Pickpocket or kill",
  items: [],
};

function duringQuest(name: string): Condition {
  return { kind: "quest", text: `During the quest "${name}".`, short: `Quest: ${name}`, items: [] };
}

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
  readonly #finds = new Map<string, Find[]>();
  readonly #loot: LootOdds;
  readonly #bodyLoot: LootOdds;
  readonly #steps: readonly Step[];

  constructor(private readonly context: SourceContext) {
    const { lootList, item } = context.loaded.rows;
    const countsAs = context.versionOf;
    this.#loot = new LootOdds(lootList, { countsAs });
    this.#bodyLoot = new LootOdds(lootList, {
      countsAs,
      offered: (id) => 1 - (item.get(id)?.notLootableChance ?? 0),
    });
    this.#steps = stepsOf(context.stories);
  }

  sources(): Map<string, Source[]> {
    return new Map(
      [...this.#finds].map(([id, finds]) => [id, rowsOf(finds, this.context.world)] as const),
    );
  }

  lying(): void {
    const { snapshot } = this.context.loaded;
    for (const {
      item,
      position,
      count,
      droppedBy,
      owners,
      presentAtStart,
    } of snapshot.placedItems) {
      const isDropped = droppedBy !== null;
      if (isDropped && droppedBy !== "Minko")
        throw new Error(`What is a ${droppedBy} to a player?`);
      this.#add(item.id, {
        kind: isDropped ? "minko" : "lying",
        from: isDropped ? droppedBy : null,
        position,
        odds: { chance: 1, min: count, max: count },
        conditions: [
          ...(owners.length > 0 ? [THEFT] : []),
          ...(presentAtStart ? [] : [LATER]),
          ...(isDropped
            ? [
                {
                  kind: "take",
                  text: "Drops it when you come near or hit it.",
                  short: "Drops it when near",
                  items: [],
                } as const,
              ]
            : []),
        ],
      });
    }
  }

  plants(): void {
    const { snapshot } = this.context.loaded;
    for (const { item, position, count, regrowDays, presentAtStart } of snapshot.plants) {
      if (item === null) continue;
      const days = regrowDays === null ? null : counted(regrowDays, "day");
      const regrows: Condition = {
        kind: "regrows",
        text: days === null ? "Doesn't grow back." : `Grows back after ${days}.`,
        short: days === null ? "Grows once" : `Back after ${days}`,
        items: [],
      };
      this.#add(item.id, {
        kind: "plant",
        from: null,
        position,
        odds: { chance: 1, min: count, max: count },
        conditions: [regrows, ...(presentAtStart ? [] : [LATER])],
      });
    }
  }

  containers(): void {
    const { snapshot, rows } = this.context.loaded;
    for (const container of snapshot.containers) {
      const { body, lootLists, items, position, owners, lock, presentAtStart } = container;
      if (!this.context.world.isReachable(position)) continue;
      const level = this.context.world.level(container.level, position);
      const loot = body === null ? this.#loot : this.#bodyLoot;
      const contents: Loot[] = [loot.rollAll(refs(lootLists), refs(items), level)];
      if (body !== null) {
        const facts = rows.character.get(body.character.id)?.facts;
        if (facts !== undefined) {
          const carried = loot.rollAll(refs(facts.lootLists), refs(facts.items), level);
          const isKept = (id: string) =>
            rows.item.get(id)?.gameClass === "ArmorItemData"
              ? body.keepsArmor
              : body.keepsOtherItems;
          contents.push(new Map([...carried].filter(([id]) => isKept(id))));
        }
      }
      const conditions = [
        ...(lock === null ? [] : this.#locked(lock)),
        ...(owners.length > 0 ? [THEFT] : []),
        ...(presentAtStart ? [] : [LATER]),
      ];
      const from = this.#containerName(container);
      for (const [id, odds] of together(contents)) {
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
      const { facts, position, chance } = appearance;
      const isCreature = !facts.humanoid;
      const take: Condition = {
        kind: "take",
        text: isCreature
          ? "Kill it to take the item."
          : facts.canBePickpocketed
            ? PICKPOCKET.text
            : "Kill them to take it.",
        short: isCreature ? "Kill it" : facts.canBePickpocketed ? PICKPOCKET.short : "Kill them",
        items: [],
      };
      for (const [id, odds] of this.#carriedBy(appearance)) {
        this.#add(id, {
          kind: isCreature ? "creature" : "person",
          from: appearance.name,
          position,
          odds: { ...odds, chance: odds.chance * chance },
          count: appearance.count,
          conditions: [take, ...appearance.conditions],
        });
      }
    }
  }

  shops(): void {
    const { snapshot, rows } = this.context.loaded;
    const buyer = newCharacter(snapshot.balance);
    for (const { merchant, position, shopId, conditions } of this.#merchants()) {
      const shop = rows.shop.get(shopId);
      if (shop === undefined) continue;
      for (const stock of shop.stock) {
        const enabled = this.#stockCondition(stock, shopId);
        if (enabled === null) continue;
        const loot = this.#loot.rollAll(refs(stock.lists), refs(stock.items), shop.level);
        for (const [id, odds] of loot) {
          const row = rows.item.get(id);
          if (row === undefined) continue;
          const value = worth(row);
          const isCertain = odds.chance >= CERTAIN;
          this.#add(id, {
            kind: "shop",
            from: merchant,
            position,
            odds,
            price: buyingPrice(snapshot.balance, buyer, value),
            conditions: [
              {
                kind: "stock",
                text: isCertain ? "Always in stock." : "The stock is drawn anew every day.",
                short: isCertain ? "Always in stock" : "New stock daily",
                items: [],
              },
              ...enabled,
              ...conditions,
              ...this.#onDisplay(shopId, value),
            ],
          });
        }
      }
    }
  }

  /** What conversations and quests give. */
  storySteps(): void {
    const { rows, snapshot } = this.context.loaded;
    for (const { story, nodeId, action } of this.#steps) {
      const { kind, who, subjects, amount, value } = action;
      const isGift = kind === "giveItem" && who?.role === "player";
      const isForPerson =
        kind === "giveItem" && (who?.role === "questObject" || who?.role === "speaker");
      const fillsContainer = kind === "changeContainer" && value === "Add";
      if (!isGift && !isForPerson && !fillsContainer) continue;
      const needs = needsOf(rows, snapshot.balance, story, nodeId);
      if (needs === null) continue;
      const name = questName(story.quest);
      const conditions: Condition[] = [];
      if (name !== null) {
        conditions.push(duringQuest(name));
      } else if (needs.isLater || story.quest !== null) {
        const text = "Only after certain events or answers.";
        conditions.push({ kind: "later", text, short: "Certain events or answers", items: [] });
      }
      const count = Math.abs(amount ?? 1);
      for (const { id } of subjects) {
        // Some conversations hand back what they asked for.
        if (needs.itemIds.some((asked) => asked === id)) continue;
        const odds = { chance: 1, min: count, max: count };
        if (isGift) {
          const asks = needs.texts.map((text): Condition => ({
            kind: "needs",
            text: `Needs ${text}.`.replace("Needs you hand over", "You hand over"),
            short: capitalized(text.replace("you hand over", "hand over").replace(/^the /, "")),
            items: needs.itemIds.flatMap((asked) => this.context.link(asked) ?? []),
          }));
          const givers = story.speakers ?? [];
          for (const giver of givers.length > 0 ? givers : [null]) {
            this.#add(id, {
              kind: "gift",
              from: giver?.name ?? null,
              position: giver?.position ?? null,
              odds,
              conditions: [...asks, ...conditions],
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
            const from = this.#containerName(container);
            const { position } = container;
            this.#add(id, { kind: "container", from, position, odds, conditions });
          }
          continue;
        }
        const holders =
          who?.role === "speaker"
            ? (story.speakers ?? [])
            : (object?.people ?? []).flatMap(
                (person) => this.context.cast.people.get(person.id) ?? [],
              );
        for (const holder of holders) {
          this.#add(id, {
            kind: "person",
            from: holder.name,
            position: holder.position,
            odds,
            conditions: [PICKPOCKET, ...conditions],
          });
        }
      }
    }
  }

  rewards(): void {
    const given = new Set(
      this.#steps.flatMap(({ action, story }) => {
        if (action.kind !== "giveRewards" && action.kind !== "enableRewards") return [];
        const quest = this.#questOf(action.questPart?.quest.id, story);
        return quest === undefined ? [] : [`${quest.id} ${action.questPart?.rewardSet}`];
      }),
    );
    for (const quest of this.context.loaded.snapshot.quests) {
      const name = questName(quest);
      if (quest.disabled || name === null) continue;
      for (const { number, given: when, enabledAtStart, rewards } of quest.rewardSets) {
        const isGiven = given.has(`${quest.id} ${number}`);
        if ((when === "Manual" || !enabledAtStart) && !isGiven) continue;
        const [text, short] =
          when === "OnFailure"
            ? ["When the quest fails.", "On failure"]
            : when === "OnSuccess" && enabledAtStart
              ? ["When you complete the quest.", "On completion"]
              : ["One of the possible rewards. It depends on what you do.", "Possible reward"];
        for (const { items } of rewards) {
          for (const { ref, count } of items) {
            this.#add(ref.id, {
              kind: "reward",
              from: name,
              position: null,
              odds: { chance: 1, min: count, max: count },
              conditions: [{ kind: "quest", text, short, items: [] }],
            });
          }
        }
      }
    }
  }

  start(): void {
    const { startingItems, demoRewardsEnabled, demoRewards } =
      this.context.loaded.snapshot.balance.characterCreation;
    const add = ({ ref, count }: CountedRef, text: string, short: string): void =>
      this.#add(ref.id, {
        kind: "start",
        from: null,
        position: null,
        odds: { chance: 1, min: count, max: count },
        conditions: [{ kind: "take", text, short, items: [] }],
      });
    for (const item of startingItems) add(item, "You start the game with it.", "From the start");
    if (!demoRewardsEnabled) return;
    for (const { item } of demoRewards)
      add(item, "A new character gets it for playing the Demo.", "Demo reward");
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
            text: `With Alchemy ${range}.`,
            short: `Alchemy ${range}`,
            items: [],
          });
        }
        const items = teachers.flatMap(({ id }) => this.context.link(id) ?? []);
        conditions.push({
          kind: "learn",
          text: recipe.knownAtStart
            ? "You know the recipe from the start."
            : items.length === 0
              ? "You learn the recipe in a conversation."
              : `You learn it from ${listed(
                  items.map(({ name }) => name),
                  "or",
                )}.`,
          short: recipe.knownAtStart
            ? "Known from the start"
            : items.length === 0
              ? "Learned in a conversation"
              : "Needs the recipe",
          items,
        });
        this.#add(itemId, {
          kind: "recipe",
          from: facts.name,
          position: null,
          odds: { chance: 1, min: 1, max: 1 },
          conditions,
          recipe: facts,
        });
      }
    }
  }

  #add(itemId: string, find: Find): void {
    if (find.odds.max <= 0 || find.odds.chance <= 0) return;
    if (find.position !== null && !this.context.world.isReachable(find.position)) return;
    const version = this.context.versionOf(itemId);
    const finds = this.#finds.get(version);
    if (finds === undefined) this.#finds.set(version, [find]);
    else finds.push(find);
  }

  #carriedBy({ carries, level }: Appearance): Loot | Map<string, Find["odds"]> {
    if ("lists" in carries) {
      // The seed is drawn once for a character, so a list that comes twice still gives the same roll.
      const lists = [...new Set(carries.lists.map(({ ref }) => ref.id))];
      return this.#loot.rollAll(
        lists.map((id) => ({ id, count: 1 })),
        refs(carries.always),
        level,
      );
    }
    const counts = new Map<string, Find["odds"]>();
    for (const { item, count } of carries.items) {
      const id = this.context.versionOf(item.id);
      const total = (counts.get(id)?.max ?? 0) + count;
      counts.set(id, { chance: 1, min: total, max: total });
    }
    return counts;
  }

  /** Everyone whose conversation opens a shop. Two merchants of the game have a shop and never offer it. */
  #merchants(): {
    readonly merchant: string;
    readonly position: Position;
    readonly shopId: string;
    readonly conditions: readonly Condition[];
  }[] {
    const opening = this.#steps.filter(({ action }) => action.kind === "openShop");
    const talks = (appearance: Appearance, story: Story) =>
      (story.speakers ?? []).some(
        ({ name, position }) => name === appearance.name && position === appearance.position,
      );
    const merchants = this.context.cast.appearances.flatMap((appearance) => {
      const { shop, name, position, conditions } = appearance;
      const sells =
        shop !== null &&
        opening.some(
          ({ story, action }) => action.subjects.length === 0 && talks(appearance, story),
        );
      const merchant = appearance.facts.randomName ? "A merchant with a random name" : name;
      return sells ? [{ merchant, position, shopId: shop.id, conditions }] : [];
    });
    const named = opening.flatMap(({ story, action }) => {
      const quest = questName(story.quest);
      const conditions: Condition[] = [quest === null ? LATER : duringQuest(quest)];
      return action.subjects.flatMap(({ id }) =>
        (story.speakers ?? [])
          .filter(
            ({ position }) =>
              !merchants.some((known) => known.shopId === id && known.position === position),
          )
          .map(({ name, position }) => ({
            merchant: name ?? "An unnamed merchant",
            position,
            shopId: id,
            conditions,
          })),
      );
    });
    return [...merchants, ...named];
  }

  /** What has to happen before a shop offers a part of its stock. Null when it never does. */
  #stockCondition({ switchId, enabledAtStart }: ShopStock, shopId: string): Condition[] | null {
    if (enabledAtStart) return [];
    const switching = this.#steps.filter(
      ({ action }) =>
        action.kind === "switchShopStock" &&
        action.name === switchId &&
        action.value === "True" &&
        action.subjects.some(({ id }) => id === shopId),
    );
    if (switching.length === 0) return null;
    const names = new Set(
      switching.flatMap(({ story }) => (story.speakers ?? []).flatMap(({ name }) => name ?? [])),
    );
    const partner = names.size === 0 ? "" : ` with ${listed([...names], "or")}`;
    return [
      {
        kind: "later",
        text: `The merchant adds it to the stock after a certain conversation${partner}.`,
        short: "After a conversation",
        items: [],
      },
    ];
  }

  #onDisplay(shopId: string, value: number): Condition[] {
    const displays = this.context.loaded.snapshot.containers.filter(
      ({ shop, position }) =>
        shop?.shop.id === shopId &&
        value <= shop.maxValue &&
        this.context.world.isReachable(position),
    );
    if (displays.length === 0) return [];
    const names = [...Map.groupBy(displays, (container) => this.#containerName(container))].map(
      ([name, same]) => {
        const levels = new Set(
          same.flatMap(({ lock }) => (lock?.state === "Unlocked" ? [] : (lock?.levelName ?? []))),
        );
        const ordered = LOCK_LEVELS.filter((level) => levels.has(level));
        return ordered.length === 0 ? name : `${name} (locked, ${listed(ordered, "or")})`;
      },
    );
    const text = `Part of the stock lies in the shop, in ${listed(names, "or")}. Taking it is theft.`;
    return [{ kind: "display", text, short: "Some on display", items: [] }];
  }

  #containerName({ name, body }: Container): string {
    const own = shownText(name);
    if (own !== null) return own;
    const { rows } = this.context.loaded;
    const facts = body === null ? undefined : rows.character.get(body.character.id)?.facts;
    const whose = facts?.randomName ? null : shownText(facts?.name ?? null);
    return whose === null ? "Dead body" : `Body of ${whose}`;
  }

  #locked(lock: Lock): Condition[] {
    if (lock.state === "Unlocked" && lock.dialogue === null) return [];
    const { rows } = this.context.loaded;
    const keys = lock.keys.flatMap(({ id }) => this.context.link(id) ?? []);
    const ways = keys.map(({ name }) => `with ${name}`);
    const short: string[] = [];
    if (lock.canBePicked) {
      ways.push(`with a lockpick (${lock.levelName})`);
      short.push(`${keys.length > 0 ? "Key or lockpick" : "Lockpick"}: ${lock.levelName}`);
    } else if (keys.length > 0) short.push("Key");
    if (lock.dialogue !== null) {
      const story = this.context.stories.find(
        ({ graph }) => graph === rows.dialogue.get(lock.dialogue?.id ?? "")?.graph,
      );
      const skills =
        story === undefined
          ? []
          : stepsOf([story])
              .filter(({ action }) => action.kind === "changeLock" && action.value === "Unlock")
              .flatMap(
                ({ nodeId }) =>
                  needsOf(rows, this.context.loaded.snapshot.balance, story, nodeId)?.texts ?? [],
              );
      const asked = [...new Set(skills)];
      if (asked.length > 0) ways.push(`with ${listed(asked, "or")}`);
      short.push(...asked);
    }
    const text =
      ways.length === 0
        ? "Locked. No key or lockpick opens it."
        : `Locked. Opens ${listed(ways, "or")}.`;
    return [
      {
        kind: "locked",
        text,
        short: short.length === 0 ? "Locked" : listed(short, "or"),
        items: keys,
      },
    ];
  }

  #questOf(id: string | undefined, story: Story): Quest | undefined {
    return id === undefined ? (story.quest ?? undefined) : this.context.loaded.rows.quest.get(id);
  }
}

function refs(counts: readonly CountedRef[]): { id: string; count: number }[] {
  return counts.map(({ ref, count }) => ({ id: ref.id, count }));
}

/** Independent contents of one container. */
function together(contents: readonly Loot[]): Map<string, Find["odds"]> {
  const sums = new Map<string, Find["odds"]>();
  for (const loot of contents) {
    for (const [id, { chance, min, max }] of loot) {
      const sum = sums.get(id) ?? { chance: 0, min: 0, max: 0 };
      sums.set(id, {
        chance: 1 - (1 - sum.chance) * (1 - chance),
        min: sum.min + min,
        max: sum.max + max,
      });
    }
  }
  return sums;
}

/** One row for equal finds in one place, the best first. */
function rowsOf(finds: readonly Find[], world: World): Source[] {
  const groups = new Map<string, { place: Place | null; finds: Find[] }>();
  for (const find of finds) {
    const place = find.position === null ? null : world.place(find.position);
    const key = JSON.stringify([
      find.kind,
      find.from,
      place?.name,
      place?.region,
      find.odds.chance >= CERTAIN,
      find.price,
      find.conditions,
      find.recipe,
    ]);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { place, finds: [find] });
    else group.finds.push(find);
  }
  return mergeWays(
    [...groups.values()].map(({ place, finds: equal }) => row(place, equal, world)),
  ).sort(compareSources);
}

function row(place: Place | null, finds: readonly Find[], world: World): Source {
  const [first] = finds;
  if (first === undefined) throw new Error("A source needs a find.");
  const chances = finds.map(({ odds }) => odds.chance);
  const spots = new Map<string, Spot>();
  for (const { position } of finds) {
    if (position === null) continue;
    const spot = world.spot(position);
    spots.set(JSON.stringify(spot), spot);
  }
  const isCertain = first.odds.chance >= CERTAIN;
  return {
    kind: first.kind,
    from: first.from,
    place,
    spots: [...spots.values()],
    count: first.position === null ? 1 : finds.reduce((sum, { count }) => sum + (count ?? 1), 0),
    amount: {
      from: Math.max(Math.min(...finds.map(({ odds }) => odds.min)), 1),
      to: Math.max(...finds.map(({ odds }) => odds.max)),
    },
    chance: isCertain
      ? { kind: "certain" }
      : {
          kind: "chance",
          each: { from: share(Math.min(...chances)), to: share(Math.max(...chances)) },
          // The containers of a place are filled one by one, whatever the others hold.
          any: share(1 - chances.reduce((none, chance) => none * (1 - chance), 1)),
        },
    price: first.price ?? null,
    conditions: first.conditions,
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
    const ways = [knownNeeds, needs];
    const texts = ways.map((way) => way.map(({ text }) => text).join(" "));
    const shorts = ways.map((way) => way.map(({ short }) => short).join(", "));
    merged.set(key, {
      ...known,
      conditions: [
        {
          kind: "needs",
          text: [...new Set(texts)].join(" Or: "),
          short: [...new Set(shorts)].join(" or "),
          items: [...knownNeeds, ...needs].flatMap(({ items }) => items),
        },
        ...others,
      ],
    });
  }
  return [...merged.values()];
}

/** Four digits are more than a player can notice, and tell a rare find from an impossible one. */
function share(chance: number): number {
  return Number(chance.toPrecision(4));
}

function compareSources(a: Source, b: Source): number {
  const group = ({ chance, kind }: Source) =>
    kind === "shop" ? 1 : chance.kind === "certain" ? 0 : 2;
  const best = ({ chance }: Source) => (chance.kind === "certain" ? 1 : chance.any);
  return (
    group(a) - group(b) ||
    best(b) - best(a) ||
    (a.price ?? 0) - (b.price ?? 0) ||
    effort(a) - effort(b) ||
    b.count * b.amount.to - a.count * a.amount.to ||
    slug(a.place?.name ?? "").localeCompare(slug(b.place?.name ?? ""), "en") ||
    (a.from ?? "").localeCompare(b.from ?? "", "en")
  );
}

/** What stands in the way, so that a cup on a table comes before one in a locked chest. */
function effort({ conditions, kind }: Source): number {
  const costs: Partial<Record<Condition["kind"], number>> = {
    locked: 2,
    theft: 2,
    take: kind === "person" ? 4 : 1,
    quest: 2,
    needs: 2,
    later: 3,
    appears: 1,
    skill: 1,
  };
  return conditions.reduce((sum, condition) => sum + (costs[condition.kind] ?? 0), 0);
}

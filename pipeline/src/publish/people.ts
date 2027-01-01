import type { Person, Ref, RequiredPerson } from "../../../contract/generated/snapshot.ts";
import { Contents } from "../rules/contents.ts";
import { nameOfCharacter, type CastPage } from "./cast.ts";
import type {
  CastItem,
  Condition,
  CreatureDocument,
  CreatureNotes,
  Drop,
  Habitat,
  Household,
  ItemDocument,
  MomentCondition,
  PersonDocument,
  PersonNeed,
  PlaceLink,
  Rest,
  Source,
  Version,
} from "./document.ts";
import { atPlace, isPlaceName } from "./at-place.ts";
import { closedHours } from "./closed.ts";
import { canRun, dayOf, householdOf } from "./days.ts";
import { armorOf, enemyOf, formsOf } from "./fights.ts";
import type { PublishedItems } from "./items.ts";
import { offersOf } from "./merchants.ts";
import type { PublishedPlaces } from "./places.ts";
import { chanceOf } from "./chances.ts";
import { servicesOf } from "./services.ts";
import { type Step, stepsOf } from "./stories.ts";
import { isBehindDoor } from "./conditions.ts";
import { isHouseKey } from "./keys.ts";
import { creatureOpening, personOpening, type Services } from "./openings.ts";
import { factionsThatTakeBounties } from "./bounties.ts";
import { shownText, capitalized } from "./text.ts";
import { pronounsOf } from "./pronouns.ts";
import { inSteps, pricesAfterQuests, pricesOf, purchasesOf, traderOf } from "./trade.ts";
import { namesApart, publishedTalks, type TalkPerson, type Untold } from "./talks.ts";
import { Voices } from "./voices.ts";
import { versionName } from "./version-name.ts";

export interface PublishedCast {
  readonly people: readonly PersonDocument[];
  readonly creatures: readonly CreatureDocument[];
  /** The lines of the people with a page that no page tells. */
  readonly untold: readonly Untold[];
}

/** The pages of people and creatures. What the pages of items and places know is taken from there. */
export function publishCast(items: PublishedItems, places: PublishedPlaces): PublishedCast {
  const publisher = new CastPublisher(items, places);
  const pages = [...items.context.cast.pages].sort((a, b) =>
    a.link.address.localeCompare(b.link.address, "en"),
  );
  return {
    people: pages
      .filter(({ link }) => link.kind === "person")
      .map((page) => publisher.person(page)),
    creatures: pages
      .filter(({ link }) => link.kind === "creature")
      .map((page) => publisher.creature(page)),
    untold: publisher.untold,
  };
}

/** So many people who share a name each have a day of their own on their page. */
const FEW = 4;

class CastPublisher {
  /** What each page gives, with the source on the page of the item. */
  readonly #given = new Map<string, { source: Source; item: CastItem }[]>();
  readonly #steps: readonly Step[];
  /** The factions whose members take a bounty. */
  readonly #bounties: ReadonlySet<string>;
  readonly #contents: Contents;
  readonly #voices: Voices;
  readonly untold: Untold[] = [];
  /** What sets a place with a page apart from its namesakes, by its address. */
  readonly #places: ReadonlyMap<string, string | null>;

  constructor(
    private readonly items: PublishedItems,
    private readonly places: PublishedPlaces,
  ) {
    const { loaded, stories, versionOf } = items.context;
    this.#steps = stepsOf(stories);
    this.#bounties = factionsThatTakeBounties(items.context.loaded);
    this.#places = new Map(places.documents.map(({ address, addition }) => [address, addition]));
    this.#voices = new Voices(loaded.snapshot.dialogues);
    this.#contents = new Contents(loaded.rows, versionOf);
    for (const document of items.documents) {
      for (const version of document.versions) {
        for (const source of version.sources) {
          if (source.page === null) continue;
          const key = keyOf(source.page);
          const { amount, chance, price, conditions } = source;
          const item = {
            ...identity(document, version),
            amount,
            chance,
            price,
            // The page says once what brings them to a spot, and which door is in the way.
            conditions: conditions.filter(
              (condition) => !isMove(condition) && !isBehindDoor(condition),
            ),
          };
          this.#given.set(key, [...(this.#given.get(key) ?? []), { source, item }]);
        }
      }
    }
  }

  person(page: CastPage): PersonDocument {
    const { rows } = this.items.context.loaded;
    const { facts } = page.appearances[0] ?? noOne(page);
    const groups = facts.factions.flatMap(({ id }) => {
      const row = rows.faction.get(id);
      return row?.shownToPlayer === true ? (shownText(row.name) ?? []) : [];
    });
    const someone = this.#someone(page);
    const quests = this.#quests(page);
    const rides = this.#rides(page);
    const sells = this.#listed(page, "shop");
    const gives = this.#listed(page, "gift");
    const teaches = this.#teaches(page);
    const services = servicesOf(this.items.context, this.#steps, page.appearances);
    const race = shownText(rows.race.get(facts.race?.id ?? "")?.name ?? null);
    return inOwnWords({
      kind: "person",
      ...someone,
      opening: personOpening(
        this.#toldApart(someone),
        { gender: facts.gender, housemates: this.#housemates(page) },
        {
          wares: this.#shops(page)[0]?.sells ?? [],
          shops: this.#shops(page).map(({ address }) => address),
          limit: limitOf(sells),
          skills: teaches.map(({ skill }) => skill),
          // What comes only with a quest stands on the page of the quest and in the part about services.
          services: services
            .filter(({ price, free }) => price !== 0 || free === null)
            .map(({ kind, from }) => ({ kind, from })),
          faction: groups[0] ?? null,
          quests: this.#starts(page),
          rides,
          hasHouse: gives.some(({ item }) => isHouseKey(item.name)),
        },
      ),
      race,
      gender: facts.gender,
      age: facts.age,
      groups,
      sells,
      priceChanges: this.#prices(page, sells),
      buys: sells.length === 0 ? null : this.#purchases(page),
      gives,
      takes: this.#takes(page),
      teaches,
      services,
      takesBounty: page.appearances.length > 0 && page.appearances.every((one) => this.items.context.cast.isPeaceful(one.facts) && one.facts.factions.some(({ id }) => this.#bounties.has(id))), // prettier-ignore
      rides,
      quests,
      fight: enemyOf(
        this.items.context,
        this.#contents,
        page.appearances.filter(({ facts }) => !this.items.context.cast.isPeaceful(facts)),
      ),
      canBePickpocketed: page.appearances.some((one) => one.facts.canBePickpocketed),
      carries: this.#listed(page, "person"),
      losses: this.#losses(page),
      ...this.#life(page, groups[0] ?? null),
    });
  }

  creature(page: CastPage): CreatureDocument {
    const someone = this.#someone(page);
    const isPlaced = page.appearances.every(({ figure }) => figure.origin.kind === "person");
    return {
      kind: "creature",
      ...someone,
      opening: creatureOpening(this.#toldApart(someone), isPlaced),
      notes: this.#notes(page),
      isPlaced,
      boss: page.appearances.some(({ facts }) => facts.boss),
      armor: armorOf(someone.forms),
      armorAt: this.#armorAt(someone),
      drops: this.#drops(page.appearances),
      dropsAt: this.#dropsAt(page),
      rest: this.#rest(page),
    };
  }

  /**
   * `KnowledgeManager.OnCharacterKill` counts the kills of a player and begins again at zero with each note. The notes
   * stand on the page of the creature that they name and not on those of the others that count, such as its variants.
   */
  #notes({ link, appearances }: CastPage): CreatureNotes | null {
    const { context } = this.items;
    const { snapshot, rows } = context.loaded;
    const isOf = (characterId: string, refs: readonly Ref[]) => {
      for (let id: string | undefined = characterId; id !== undefined;) {
        if (refs.some((one) => one.id === id)) return true;
        id = rows.character.get(id)?.parent?.id;
      }
      return false;
    };
    const about = snapshot.knowledge.filter(({ unlockedByDefeating }) =>
      unlockedByDefeating.some(({ id }) => {
        const name = shownText(rows.character.get(id)?.facts.name ?? null);
        const isHere = appearances.some(({ figure }) => isOf(figure.characterId, [{ kind: "character", id }])); // prettier-ignore
        return name === link.name && isHere;
      }),
    );
    const [only] = about;
    if (only === undefined) return null;
    if (about.length > 1) throw new Error(`The journal has two sets of notes about ${link.name}.`);
    const { entries, defeatsNeeded, unlockedByDefeating, exceptDefeating } = only;
    if (defeatsNeeded === null)
      throw new Error(`Nothing says what unlocks the notes about ${link.name}.`);
    const counts = ({ figure: { characterId } }: CastPage["appearances"][number]) =>
      isOf(characterId, unlockedByDefeating) && !isOf(characterId, exceptDefeating);
    return {
      texts: entries.flatMap((text) => shownText(text) ?? []),
      kills: defeatsNeeded,
      others: context.cast.pages
        .filter(
          (page) =>
            page.link !== link && page.link.kind === "creature" && page.appearances.some(counts),
        ) // prettier-ignore
        .map((page) => page.link),
    };
  }

  /** `IdleStackAIState` does nothing for a creature without a routine, so it stands where the game puts it. */
  #rest(page: CastPage): Rest {
    const { rows, snapshot } = this.items.context.loaded;
    const { appearances } = page;
    // `NPCSensors.GetViewDistance`
    const sights = new Set(
      appearances.map(({ facts, position }) => {
        const share = snapshot.maps.find(({ id }) => id === position.map.id)?.sightShare;
        const sight = rows.race.get(facts.race?.id ?? "")?.sight;
        return share === undefined || sight === undefined
          ? null
          : Math.round(sight.distance * share);
      }),
    );
    const sees = sights.size === 1 ? [...sights][0]! : null;
    const all = appearances.map(({ figure: { origin, characterId }, facts }) => {
      const own =
        origin.kind === "spawner"
          ? rows.spawner.get(origin.id)?.routines
          : origin.kind === "person"
            ? rows.person.get(origin.id)?.routines
            : null;
      const routines = (own ?? rows.character.get(characterId)?.routines ?? []).filter(canRun);
      const [first] = routines;
      if (first !== undefined && !/^(?:MonsterSleep|HoldPosition|Waypoint)Package$/.test(first.gameClass)) return null; // prettier-ignore
      const sleeps = first?.gameClass === "MonsterSleepPackage";
      return { sleeps, wakes: sleeps ? (facts.wakingBlow?.wakesWithin ?? null) : null };
    });
    const [first] = all;
    const isAlike = first != null && all.every((one) => one?.sleeps === first.sleeps);
    if (!isAlike) return { does: "mixed", wakes: null, sees };
    const isOne = all.every((one) => one?.wakes === first.wakes);
    return { does: first.sleeps ? "sleeps" : "stands", wakes: isOne ? first.wakes : null, sees };
  }

  /** Empty when the armor is the same in every place. */
  #armorAt({
    forms,
    places,
  }: Pick<CreatureDocument, "forms" | "places">): CreatureDocument["armorAt"] {
    const groups = new Map(places.map((place) => [JSON.stringify(place.forms), place.forms]));
    const all = [...groups.values()].map((own) => ({
      forms: own,
      armor: armorOf(forms.filter(({ label }) => own.includes(label))),
    }));
    return new Set(all.map(({ armor }) => armor)).size > 1 ? all : [];
  }

  /** Empty when those in every place drop the same. */
  #dropsAt({ appearances }: CastPage): CreatureDocument["dropsAt"] {
    const { world } = this.items.context;
    const places = Map.groupBy(appearances, ({ position }) => JSON.stringify(world.link(position)));
    const all = [...places].map(([place, here]) => ({
      place: JSON.parse(place) as PlaceLink,
      count: here.length,
      drops: this.#drops(here),
    }));
    return new Set(all.map(({ drops }) => JSON.stringify(drops.map(({ carriers: _, ...drop }) => drop)))).size > 1 ? all : []; // prettier-ignore
  }

  /** For the sentence about someone, in which `Traveling Caravan` alone could be any of several. */
  #toldApart<T extends { readonly places: readonly Habitat[] }>(someone: T): T {
    const named = ({ kind, name, address }: PlaceLink): PlaceLink => {
      const addition = this.#places.get(address) ?? null;
      const isWhole = addition !== null && isPlaceName(name);
      return { kind, name: isWhole ? `${name} ${addition}` : name, address };
    };
    const places = someone.places.map((home) => ({ ...home, place: named(home.place) }));
    return { ...someone, places };
  }

  #someone(page: CastPage) {
    const { address, name } = page.link;
    const places = this.#habitats(page);
    return {
      address,
      name,
      places,
      forms: formsOf(this.items.context, page.appearances),
    };
  }

  /** The rows of the pages of places. */
  #habitats({ link }: CastPage): Habitat[] {
    const found = this.places.documents.flatMap((place) =>
      [...place.people, ...place.creatures]
        .filter(({ page }) => page !== null && keyOf(page) === keyOf(link))
        .map(({ where, spots, count, most, level, forms, chance, conditions }): Habitat => ({
          place: { kind: "place", name: where ?? place.name, address: place.address },
          spots,
          count,
          most,
          level,
          forms,
          chance,
          conditions,
        })),
    );
    return found.sort(
      (a, b) => a.level.from - b.level.from || a.place.name.localeCompare(b.place.name, "en"),
    );
  }

  /** Where someone trades, with the kinds of things that they sell, the largest choice first. */
  #shops({ link }: CastPage): { readonly address: string; readonly sells: readonly string[] }[] {
    return this.places.documents.flatMap(({ address, shops }) =>
      shops
        .filter(({ page }) => page !== null && keyOf(page) === keyOf(link))
        .map(({ sells }) => ({ address, sells })),
    );
  }

  #purchases({ appearances }: CastPage) {
    const id = appearances.flatMap(({ shop }) => shop?.id ?? [])[0];
    return id === undefined ? null : purchasesOf(this.items.context.loaded, id);
  }

  #prices(
    { link, appearances }: CastPage,
    sells: readonly CastItem[],
  ): PersonDocument["priceChanges"] {
    const shops = new Set(appearances.flatMap(({ shop }) => shop?.id ?? []));
    const facts = appearances[0]?.facts;
    if (shops.size === 0 || facts === undefined) return [];
    const trader = traderOf(link.name);
    return inSteps(
      pricesAfterQuests(
        this.items.context,
        facts,
        new Set(
          appearances.flatMap(({ figure: { origin } }) =>
            origin.kind === "person" ? origin.id : [],
          ),
        ),
        trader,
        (title) => {
          // prettier-ignore
          return sells.every(({ conditions }) => conditions.some((one) => one.kind === "needs" && one.until === title));
        },
      ),
      [...shops].flatMap((id) =>
        pricesOf(this.items.context, this.#steps, id, trader, pronounsOf(facts.gender).object),
      ),
    );
  }

  #listed({ link }: CastPage, kind: Source["kind"]): CastItem[] {
    const rows = (this.#given.get(keyOf(link)) ?? [])
      .filter(({ source }) => source.kind === kind)
      .map(({ item }) => item);
    // The same person can stand in two places with the same things.
    return [...new Map(rows.map((row) => [sameOf(row), row])).values()].sort(compareItems);
  }

  /** What one of them leaves behind. The pages of items count in how often it is there at all. */
  #drops(appearances: CastPage["appearances"]): Drop[] {
    const found = new Map<Version, { item: CastItem; chances: number[] }>();
    for (const { carries, level } of appearances) {
      for (const [id, { chance, least, max }] of this.#contents.ofPerson(carries, level)) {
        const page = this.items.pageOf.get(id);
        if (page === undefined || max <= 0 || chance <= 0) continue;
        const known = found.get(page.version);
        const amount = known?.item.amount ?? { from: least, to: max };
        const chances = [...(known?.chances ?? []), chance];
        const whole = chanceOf([{ chance: Math.min(...chances), drawn: null }]);
        const to = chanceOf([{ chance: Math.max(...chances), drawn: null }]);
        const item: CastItem = {
          ...identity(page.document, page.version),
          amount: { from: Math.min(amount.from, least), to: Math.max(amount.to, max) },
          chance:
            whole.kind === "certain"
              ? whole
              : {
                  kind: "chance",
                  each: { from: whole.any, to: to.kind === "certain" ? 1 : to.any },
                  any: to.kind === "certain" ? 1 : to.any,
                },
          price: null,
          conditions: [],
        };
        found.set(page.version, { item, chances });
      }
    }
    // Two of one level can stand in different places and carry different things, so a level says nothing.
    return [...found.values()]
      .map(({ item, chances }) => ({
        ...item,
        isSure: chances.length === appearances.length && new Set(chances).size === 1,
        carriers: chances.length,
      }))
      .sort(compareItems);
  }

  #takes({ link }: CastPage): PersonNeed[] {
    const { world, cast, link: itemLink } = this.items.context;
    const found = new Map<string, PersonNeed>();
    for (const { story, action, speakers } of this.#steps) {
      if (action.kind !== "takeItem" || action.who?.role !== "player") continue;
      const isTheirs = (speakers ?? []).some(({ name, isPerson }) => {
        const page = isPerson ? cast.linkOf(name) : null;
        return page !== null && keyOf(page) === keyOf(link);
      });
      if (!isTheirs) continue;
      for (const { id } of action.subjects) {
        const item = itemLink(id);
        if (item === null || item.address === null) continue;
        const count = Math.abs(action.amount ?? 1);
        const need = { item, count, quest: world.questName(story.quest) };
        found.set(JSON.stringify(need), need);
      }
    }
    return [...found.values()].sort((a, b) => a.item.name.localeCompare(b.item.name, "en"));
  }

  #teaches({ appearances }: CastPage): PersonDocument["teaches"] {
    const { context } = this.items;
    const found = new Map<string, PersonDocument["teaches"][number]>();
    const { rules, snapshot } = context.loaded;
    const { trainingCosts } = snapshot.balance;
    const costs = trainingCosts.filter(({ isAttribute }) => !isAttribute).map(({ cost }) => cost);
    const price = costs.length === 0 ? null : Math.max(...costs);
    for (const appearance of appearances) {
      const { teachesStats } = appearance.facts;
      const conditions =
        teachesStats.length === 0
          ? null
          : offersOf(context, this.#steps, appearance, "openTraining");
      for (const { id } of conditions === null ? [] : teachesStats) {
        const skill = shownText(context.loaded.rows.stat.get(id)?.name ?? null);
        if (skill !== null && !found.has(skill))
          found.set(skill, {
            skill,
            price,
            // `TrainItemUI.TrainerCanTrain`
            upTo: rules.skillAt(appearance.level),
            conditions: conditions ?? [],
          });
      }
    }
    return [...found.values()].sort((a, b) => a.skill.localeCompare(b.skill, "en"));
  }

  #rides({ link }: CastPage): PersonDocument["rides"] {
    const rides = this.places.documents
      .flatMap((place) => place.rides)
      .filter(({ page }) => page !== null && keyOf(page) === keyOf(link))
      .map(({ to, price, arrival, conditions, refusal }) => ({ to, price, arrival, conditions, refusal })); // prettier-ignore
    return [...new Map(rides.map((ride) => [JSON.stringify(ride), ride])).values()];
  }

  #quests({ link }: CastPage): PersonDocument["quests"] {
    return this.places.documents
      .flatMap((place) => place.quests)
      .filter(({ page }) => page !== null && keyOf(page) === keyOf(link))
      .map(({ quest, conditions }) => ({ quest, conditions }))
      .sort((a, b) => a.quest.localeCompare(b.quest, "en"));
  }

  /** The quests that start with them, each with the spot. */
  #starts({ link }: CastPage): Services["quests"] {
    return this.places.documents
      .flatMap((place) => place.quests.map((row) => ({ ...row, where: row.where ?? place.name })))
      .filter(({ page }) => page !== null && keyOf(page) === keyOf(link))
      .map(({ quest, where }) => ({ quest, where }))
      .sort((a, b) => a.quest.localeCompare(b.quest, "en"));
  }

  /** What only a single person has, and not several of one name. */
  #life(
    { appearances, link }: CastPage,
    group: string | null,
  ): Pick<PersonDocument, "voice" | "talks" | "day" | "days" | "home" | "closed"> {
    const { loaded, world } = this.items.context;
    const ids = new Set(appearances.map(({ figure: { origin } }) => origin.id));
    const people = [...ids].flatMap((id) => loaded.rows.person.get(id) ?? []);
    const [person] = people;
    const isOne = ids.size === 1 && person !== undefined;
    const hours = people.map((each) => closedHours(each, loaded.rows.dialogue));
    const closed = hours.filter((each) => each !== null);
    const speakers = this.#speakers(people, appearances, isOne ? link.name : null, group);
    const daily = (each: Person) => dayOf(world, each, new Set(this.#places.keys()), loaded.snapshot.usableObjects); // prettier-ignore
    const isAlike = new Set(closed.map((each) => JSON.stringify(each))).size === 1;
    return {
      voice: isOne ? this.#voices.of(person) : null,
      talks: publishedTalks(this.items.context, speakers, this.untold),
      day: isOne ? daily(person) : null,
      days:
        people.length < 2 || people.length > FEW
          ? []
          : namesApart(speakers).flatMap((who, at) => {
              const day = daily(people[at]!);
              return day === null || day.parts.length < 2 ? [] : [{ who: who!, day }];
            }),
      home: isOne ? this.#homeOf(person) : null,
      // All who sell on one page keep the same hours, or the page can't tell any.
      closed: isAlike && people.length === ids.size ? (closed[0] ?? []) : [],
    };
  }

  #speakers(
    people: readonly Person[],
    appearances: CastPage["appearances"],
    name: string | null,
    group: string | null,
  ): TalkPerson[] {
    const { loaded, world } = this.items.context;
    return people.map((person) => {
      const own = appearances.find(({ figure }) => figure.origin.id === person.id);
      const { gender = null, age = null, race = null } = own?.facts ?? {};
      const place = own === undefined ? [] : [atPlace(world.link(own.position).name)];
      const sex = { Male: "man", Female: "woman" }[gender ?? ""];
      const called = shownText(loaded.rows.race.get(race?.id ?? "")?.name ?? null);
      const mates = this.#homeOf(person)?.others.map(({ called }) => `The one who lives with ${called}`) ?? []; // prettier-ignore
      const traits = [
        ...place.map((where) => `The one ${where}`),
        ...(sex === undefined ? [] : [age === "Old" ? `Old ${sex}` : capitalized(sex)]),
        ...(called === null ? [] : [called]),
        ...mates,
      ];
      return { person, name, gender, group, level: own?.level ?? 1, traits };
    });
  }

  #homeOf(person: Person): Household | null {
    const { loaded, world, cast } = this.items.context;
    return householdOf(world, person, loaded.snapshot.people, ({ facts }) => {
      const name = nameOfCharacter(loaded.rows, facts);
      return { name, called: cast.called(name) };
    });
  }

  /** With whom each of several people on one page lives, for those who don't live alone or among themselves. */
  #housemates({ appearances, link }: CastPage): string[][] {
    const { loaded } = this.items.context;
    const ids = new Set(appearances.map(({ figure: { origin } }) => origin.id));
    const people = [...ids].flatMap((id) => loaded.rows.person.get(id) ?? []);
    if (people.length < 2) return [];
    return people.flatMap((person) => {
      const others = (this.#homeOf(person)?.others ?? []).filter(({ name }) => name !== link.name);
      return others.length === 0 ? [] : [others.map(({ called }) => called)];
    });
  }

  /** The quests that fail when they die. The game says so itself, for each stage of a quest. */
  #losses({ appearances }: CastPage): PersonDocument["losses"] {
    const { loaded, world } = this.items.context;
    const ids = new Set(
      appearances.flatMap(({ figure: { origin } }) =>
        origin.kind === "person" ? [origin.id] : [],
      ),
    );
    return loaded.snapshot.quests.flatMap((quest) => {
      const name = quest.disabled ? null : world.questName(quest);
      if (name === null) return [];
      const failing = quest.requiredPeople.filter(
        ({ who, failsOnDeath }) =>
          failsOnDeath && who.ref?.kind === "person" && ids.has(who.ref.id),
      );
      const stages = STAGES.filter(([stage]) =>
        failing.some(({ needed }: RequiredPerson) => needed.includes(stage)),
      ).map(([, words]) => words);
      return stages.length === 0 ? [] : [{ quest: name, stages }];
    });
  }
}

/** A quest that is over can't fail any more, so the game's third stage says nothing to a player. */
const STAGES = [
  ["BeforeQuest", "before"],
  ["DuringQuest", "during"],
] as const;

/** What has to happen before anything of a shop is for sale. Null for one that is open from the start. */
function limitOf(sells: readonly CastItem[]): MomentCondition | null {
  const [first, ...others] = sells;
  const own = (first?.conditions ?? []).filter(isTimed);
  const isShared = ({ text }: Condition) =>
    others.every(({ conditions }) => conditions.some((other) => other.text === text));
  return own.find(isShared) ?? null;
}

const isTimed = (condition: Condition): condition is MomentCondition =>
  condition.kind === "later" || condition.kind === "quest";

/** Whether something only says that someone moves there. */
const isMove = (condition: Condition): boolean =>
  isTimed(condition) && condition.moment?.relation === "after";

/**
 * The page of someone calls them by he or she. Whom a quest brings to their first place, a player has met somewhere
 * else, which reads there as if they had to be found first.
 */
function inOwnWords(person: PersonDocument): PersonDocument {
  const { name, gender, places, opening } = person;
  const isBrought = places.every(({ conditions }) => conditions.some(({ kind }) => kind === "later")); // prettier-ignore
  const them = pronounsOf(gender).object;
  const say = (text: string) =>
    text
      .replaceAll(`talk to ${name}`, `${isBrought ? "find" : "talk to"} ${them}`)
      .replaceAll(`talked to ${name}`, `${isBrought ? "found" : "talked to"} ${them}`)
      .replaceAll(`when talking to ${name}`, `when talking to ${them}`)
      .replaceAll(` or ${name}`, ` or ${them}`);
  const told = <T extends { readonly conditions: readonly Condition[] }>(row: T): T => ({
    ...row,
    conditions: row.conditions.map((condition) => inWords(condition, say)),
  });
  return {
    ...person,
    opening: {
      ...opening,
      first: say(opening.first),
      others: opening.others.map(say),
      tells: opening.tells.map(say),
    },
    places: places.map(told),
    sells: person.sells.map(told),
    teaches: person.teaches.map(told),
  };
}

/** Equal for two rows that say the same, whoever of several people the words are about. */
const sameOf = (row: CastItem): string =>
  JSON.stringify({
    ...row,
    conditions: row.conditions.map((one) =>
      one.kind === "take" || one.kind === "kill" ? { ...one, text: "", also: "", who: null } : one,
    ),
  });

/** The same condition with its words changed, wherever it holds them. */
function inWords(condition: Condition, say: (text: string) => string): Condition {
  const text = say(condition.text);
  if (!isTimed(condition) || condition.moment === null) return { ...condition, text };
  const { relation, clause, secret } = condition.moment;
  const moment = { relation, clause: clause && say(clause), secret: secret && say(secret) };
  return { ...condition, text, moment };
}

const keyOf = ({ kind, address }: { readonly kind: string; readonly address: string }) =>
  `${kind} ${address}`;

function noOne({ link }: CastPage): never {
  throw new Error(`Nobody is on the page of ${link.name}.`);
}

function identity(
  document: ItemDocument,
  version: Version,
): Pick<CastItem, "item" | "version" | "type" | "value"> {
  return {
    item: { name: version.name, address: document.address },
    version: versionName(document, version),
    type: document.type,
    value: version.facts.value,
  };
}

/** The most likely first, then the dearest. */
function compareItems(a: CastItem, b: CastItem): number {
  const best = ({ chance }: CastItem) => (chance.kind === "certain" ? 1 : chance.each.to);
  return best(b) - best(a) || b.value - a.value || a.item.name.localeCompare(b.item.name, "en");
}

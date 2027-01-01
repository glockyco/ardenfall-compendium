import { strangerOf } from "./nameless.ts";
import type { Door, Position } from "../../../contract/generated/snapshot.ts";
import type { SceneKind } from "../reach/keys.ts";
import { byClass, type Reach } from "../reach/reach.ts";
import { type Appearance, kindOf } from "./cast.ts";
import {
  behindDoors,
  containerName,
  isBehindDoor,
  isCrimeToOpen,
  lockConditions,
  offerWays,
  THEFT,
} from "./conditions.ts";
import type {
  Condition,
  FindReason,
  ItemDocument,
  LockCondition,
  Passage,
  PlaceDocument,
  PlaceFind,
  PlaceLink,
  PlaceRow,
  PlaceShop,
  PlacesDocument,
  QuestStart,
  Resident,
  Ride,
  Source,
  Spot,
  Version,
  Way,
} from "./document.ts";
import { isFloating } from "./at-place.ts";
import { levelsOf } from "../rules/levels.ts";
import { sharedConditions, sharedKey } from "./hints.ts";
import { merchantsOf } from "./merchants.ts";
import type { PublishedItems } from "./items.ts";
import { eitherOf, needCondition } from "./asks.ts";
import { questName } from "./quests.ts";
import { formsByAppearance } from "./fights.ts";
import { chanceOf, meeting } from "./chances.ts";
import { homeNamed } from "./homes.ts";
import type { SourceContext } from "./sources.ts";
import { startsOf } from "./starts.ts";
import { stepsOf } from "./stories.ts";
import { atPlace } from "./at-place.ts";
import { pronounsOf } from "./pronouns.ts";
import { capitalized, counted, listed, shownText, uncapitalized } from "./text.ts";
import { versionName } from "./version-name.ts";
import type { PlacePage, World } from "./world.ts";
import type { Crossing } from "../reach/evidence.ts";
import { reasonsFor } from "./worthwhile.ts";
import { sparksIn, vinesIn } from "./vines.ts";
import type { Evidence } from "../reach/evidence.ts";
import { UNNAMED } from "./unnamed.ts";

const KINDS = [
  "places",
  "doors",
  "people",
  "spawners",
  "encounters",
  "shops",
  "quests",
  "containers",
] as const;
type CountedKind = (typeof KINDS)[number];

/** How many rows of the export the pages show, and why the others are left out. */
interface Coverage {
  readonly total: number;
  readonly shown: number;
  /** The ids by reason. For the person who runs the build, never for readers. */
  readonly leftOut: ReadonlyMap<string, readonly string[]>;
}

export interface PublishedPlaces {
  readonly index: PlacesDocument;
  readonly documents: readonly PlaceDocument[];
  readonly coverage: ReadonlyMap<CountedKind, Coverage>;
}

type Section =
  | "ways"
  | "rides"
  | "doors"
  | "people"
  | "creatures"
  | "quests"
  | "shops"
  | "finds"
  | "plants"
  | "containers"
  | "vines"
  | "sparks";
type Sections = { -readonly [S in Section]: PlaceDocument[S][number][] };

/** One spot of a row, before equal ones in a place become one. */
interface Seen {
  readonly name: string;
  readonly position: Position;
  readonly conditions: readonly Condition[];
}

export function publishPlaces(
  published: Pick<PublishedItems, "context" | "documents" | "evidence">,
): PublishedPlaces {
  return new PlacePublisher(published).publish();
}

class PlacePublisher {
  readonly #sections = new Map<string, Sections>();
  readonly #pages: ReadonlyMap<string, PlacePage>;
  readonly #shown = new Map<CountedKind, Set<string>>(KINDS.map((kind) => [kind, new Set()]));
  readonly #leftOut = new Map<CountedKind, Map<string, string[]>>(
    KINDS.map((kind) => [kind, new Map()]),
  );

  private readonly context: SourceContext;
  private readonly items: readonly ItemDocument[];
  private readonly evidence: Evidence;
  /** By the address of an interior, the doors that everyone has passed who is in it. */
  readonly #passed = new Map<string, readonly Door[]>();
  /** By the address of a place, who attacks a player there on sight without a quest. */
  readonly #attackers = new Map<string, Appearance[]>();

  constructor({ context, documents, evidence }: Parameters<typeof publishPlaces>[0]) {
    this.context = context;
    this.items = documents;
    this.evidence = evidence;
    this.#pages = new Map(context.world.pages.map((page) => [page.address, page]));
    for (const address of this.#pages.keys()) {
      this.#sections.set(address, {
        ways: [],
        rides: [],
        doors: [],
        people: [],
        creatures: [],
        quests: [],
        shops: [],
        finds: [],
        plants: [],
        containers: [],
        vines: [],
        sparks: [],
      });
    }
  }

  publish(): PublishedPlaces {
    const { snapshot } = this.context.loaded;
    this.#findPassed();
    this.#ways();
    this.#doors();
    this.#residents();
    this.#quests();
    this.#shops();
    this.#rides();
    this.#finds();
    this.#containers();
    this.#things("vines", vinesIn(this.context, this.evidence));
    this.#things("sparks", sparksIn(this.context, this.evidence));
    this.#named();
    const totals: Record<CountedKind, number> = {
      places: snapshot.places.length,
      doors: snapshot.doors.length,
      people: snapshot.people.length,
      spawners: snapshot.spawners.length,
      encounters: snapshot.encounters.length,
      shops: snapshot.shops.length,
      quests: snapshot.quests.length,
      containers: snapshot.containers.length,
    };
    const documents = [...this.#pages.values()].flatMap((page) => this.#document(page) ?? []);
    const written = new Set(documents.map(({ address }) => address));
    const { outdoors, interiors } = this.context.world.places();
    const isWritten = ({ address }: { readonly address: string }) => written.has(address);
    return {
      // The map names only what has a page.
      index: {
        outdoors: outdoors.filter(isWritten),
        interiors: interiors.filter(isWritten),
      },
      documents,
      coverage: new Map(
        KINDS.map((kind) => {
          const shown = this.#shown.get(kind)?.size ?? 0;
          return [
            kind,
            { total: totals[kind], shown, leftOut: this.#leftOut.get(kind) ?? new Map() },
          ];
        }),
      ),
    };
  }

  /** Null for a part of the world that has a name and nothing in it, not even a place. */
  #document(page: PlacePage): PlaceDocument | null {
    const { world } = this.context;
    const { address, name, addition, type, region, centre } = page;
    const sections = this.#of(address);
    const places = world.within(page);
    const isEmpty = Object.values(sections).every((rows) => rows.length === 0);
    if (isEmpty && places.length === 0 && centre === null) return null;
    const byName = (a: { readonly name: string }, b: { readonly name: string }) =>
      a.name.localeCompare(b.name, "en");
    const inside = ({ where }: { readonly where: string | null }) => (where === null ? 0 : 1);
    const ways = sections.ways.sort((a, b) => inside(a) - inside(b) || byName(a.to, b.to));
    const opening =
      type === "Interior"
        ? wayInOf(ways.filter(({ to }) => to.address !== address))
        : world.openingOf(page);
    return {
      kind: "place",
      address,
      name,
      addition,
      type,
      isDungeon: type === "Interior" && this.#attackers.has(address),
      enemies: this.#enemies([address, ...(type === "Region" ? places : []).map((place) => place.address)]), // prettier-ignore
      opening: opening.sentence,
      whereabouts: opening.line,
      // The written texts come in with the guides.
      about: [],
      spoilers: [],
      region: region === null ? null : world.region(region),
      centre,
      places,
      access:
        type === "Interior" ? accessOf(ways.filter(({ to }) => to.address !== address)) : null,
      ways,
      rides: sections.rides.sort((a, b) => a.price - b.price || byName(a.to, b.to)),
      doors: sections.doors.sort(
        (a, b) =>
          inside(a) - inside(b) ||
          Math.sign(b.conditions.length) - Math.sign(a.conditions.length) ||
          byName(a, b),
      ),
      people: sections.people.sort((a, b) => inside(a) - inside(b) || byName(a, b)),
      creatures: sections.creatures.sort((a, b) => inside(a) - inside(b) || byName(a, b)),
      quests: sections.quests.sort((a, b) => a.quest.localeCompare(b.quest, "en")),
      shops: sections.shops.sort((a, b) => a.merchant.localeCompare(b.merchant, "en")),
      finds: sections.finds.sort(compareFinds),
      plants: sections.plants.sort(
        (a, b) => inside(a) - inside(b) || byName(a.item, b.item) || b.count - a.count,
      ),
      containers: sections.containers.sort(
        (a, b) => inside(a) - inside(b) || byName(a, b) || b.count - a.count,
      ),
      vines: sections.vines.sort(byName),
      sparks: sections.sparks.sort(byName),
      nothing: isEmpty && places.length === 0 ? "No entries for this place." : null,
    };
  }

  #named(): void {
    for (const place of this.context.loaded.snapshot.places) {
      if (this.context.world.linkOf(place) !== null) this.#show("places", place.id);
      else {
        const isShown =
          shownText(place.name) !== null && (place.shownOnMap || place.announcedOnEntry);
        this.#skip(
          "places",
          isShown ? "where no known way leads" : "that the game never names",
          place.id,
        );
      }
    }
  }

  #ways(): void {
    const { world } = this.context;
    const { crossings } = world;
    const spot = (position: Position) => world.spot(position);
    const byPortal = new Map(crossings.map((crossing) => [crossing.portalId, crossing]));
    for (const crossing of crossings) {
      const { from, to, backId, portalId, doors } = crossing;
      for (const { id } of doors) this.#show("doors", id);
      const [here, there] = [this.#link(from), this.#link(to)];
      const back = byPortal.get(backId ?? "");
      const isInner = here.address === there.address;
      // The way back tells the same about two parts of one place.
      if (isInner && back !== undefined && back.portalId < portalId) continue;
      const out = this.#passage(crossing);
      this.#of(here.address).ways.push({
        to: there,
        where: this.#where(here),
        here: spot(from),
        there: spot(to),
        out,
        in: back === undefined ? null : this.#passage(back),
        oneWay: back !== undefined ? null : ONE_WAY[isInner ? "inner" : "out"],
      });
      if (isInner || back !== undefined) continue;
      this.#of(there.address).ways.push({
        to: here,
        where: this.#where(there),
        here: spot(to),
        there: spot(from),
        out: null,
        in: out,
        oneWay: ONE_WAY.in,
      });
    }
  }

  #findPassed(): void {
    const { world } = this.context;
    for (const { to } of world.crossings) {
      const { address } = this.#link(to);
      if (this.#pages.get(address)?.type !== "Interior") continue;
      const doors = world.doorsBefore(to);
      const known = this.#passed.get(address);
      this.#passed.set(address, known?.filter((door) => doors.includes(door)) ?? doors);
    }
  }

  /** What the closed doors on the way to a spot ask for. The page of an interior says once what its entrance does. */
  #behind(position: Position, own?: Door): Condition[] {
    const doors = this.context.world.doorsBefore(position).filter((door) => door !== own);
    return this.#pastEntrance(this.#link(position).address, behindDoors(this.context, doors));
  }

  #pastEntrance(address: string, conditions: readonly Condition[]): Condition[] {
    const passed = behindDoors(this.context, this.#passed.get(address) ?? []);
    return conditions.filter(
      (condition) =>
        !isBehindDoor(condition) || !passed.some(({ text }) => text === condition.text),
    );
  }

  /** The doors that lie before the way in itself. Whoever comes back out has passed them already. */
  #before({ from, to }: Crossing): Condition[] {
    const { world } = this.context;
    if (this.#pages.get(this.#link(to).address)?.type !== "Interior") return [];
    const [here, there] = [world.doorsBefore(from), world.doorsBefore(to)];
    return here.every((door) => there.includes(door)) ? behindDoors(this.context, here) : [];
  }

  #passage(crossing: Crossing): Passage {
    const { doors } = crossing;
    const [first] = doors;
    // Two doors can use one passage, and either will do.
    const open = doors.find((door) => this.#doorConditions(door).length === 0) ?? first;
    if (open === undefined) throw new Error("A passage needs a door.");
    const conditions = this.#doorConditions(open);
    return {
      door: shownText(open.name),
      conditions: [...conditions, ...this.#before(crossing)],
    };
  }

  #doors(): void {
    const { snapshot } = this.context.loaded;
    const used = this.#shown.get("doors");
    const seen: Seen[] = [];
    for (const door of snapshot.doors) {
      if (used?.has(door.id)) continue;
      const owners = this.context.owners.get(door.id);
      if (this.#there("doors", "door", door) === null) continue;
      const { position } = door;
      seen.push({
        name: owners ? homeNamed(owners) : (shownText(door.name) ?? "Door"),
        position,
        conditions: [...this.#doorConditions(door), ...this.#behind(position, door)],
      });
    }
    this.#addRows("doors", seen);
  }

  #doorConditions(door: Door): Condition[] {
    const { lock } = door;
    const conditions: Condition[] = lockConditions(this.context, lock, door);
    if (conditions.length > 0 && isCrimeToOpen(door)) {
      const hasKey = lock.keys.length > 0;
      conditions.push({
        kind: "theft",
        text: `Opening this lock is a crime${hasKey ? ", even with the key" : ""}.`,
        short: "Crime",
        ...UNNAMED,
      });
    }
    return [...conditions, ...(this.context.world.conditionsOf("door", door) ?? [])];
  }

  #residents(): void {
    const { loaded, cast } = this.context;
    for (const one of cast.appearances) {
      const { address, name } = this.#link(one.position);
      const isLater = one.conditions.some(({ kind }) => kind === "quest" || kind === "later");
      // Nobody meets what lives on an island in the sky on the way through the place below it.
      if (!cast.isHostile(one.facts) || isLater || isFloating(name)) continue;
      const others = this.#attackers.get(address);
      if (others === undefined) this.#attackers.set(address, [one]);
      else others.push(one);
    }
    for (const person of loaded.snapshot.people) {
      if (cast.people.has(person.id)) this.#show("people", person.id);
      else this.#there("people", "person", { ...person, presentAtStart: true });
    }
    const positions = new Set(cast.appearances.map(({ position }) => position));
    for (const kind of ["spawners", "encounters"] as const) {
      for (const row of loaded.snapshot[kind]) {
        if (positions.has(row.position)) this.#show(kind, row.id);
        else if (this.#there(kind, kind === "spawners" ? "spawner" : "encounter", row) !== null)
          this.#skip(kind, "bring nobody", row.id);
      }
    }
    const forms = new Map(
      cast.pages.flatMap(({ appearances }) => [...formsByAppearance(this.context, appearances)]),
    );
    for (const section of ["people", "creatures"] as const) {
      const all = cast.appearances
        .filter(({ facts }) => facts.humanoid === (section === "people"))
        .map((one) => ({
          ...one,
          form: forms.get(one)?.label,
          conditions: [...this.#behind(one.position), ...one.conditions],
        }));
      for (const [place, same] of this.#grouped(all, ({ name, conditions, chance }) => [
        name,
        conditions,
        chance >= 1,
      ])) {
        this.#of(place.address)[section].push({
          ...resident(this.#row(place, same), same),
          page: pageOf(this.context, same[0]),
          attacks: same.some(({ facts }) => cast.isHostile(facts)),
          forms: [...new Set(same.flatMap(({ form }) => form ?? []))].sort(),
        });
      }
    }
  }

  #quests(): void {
    const { loaded, stories, link } = this.context;
    for (const quest of loaded.snapshot.quests) {
      const name = questName(quest);
      if (quest.disabled || name === null) {
        this.#skip(
          "quests",
          quest.disabled ? "switched off" : "without a name in the journal",
          quest.id,
        );
        continue;
      }
      const starts = startsOf(loaded, stories, quest);
      if (starts.length === 0) {
        const reason = quest.startsByItself ? "start with the game" : "without a known start";
        this.#skip("quests", reason, quest.id);
        continue;
      }
      if (!this.context.world.isShown(this.context.world.chain.quest(quest))) {
        this.#skip("quests", reasonOf(this.context.world.questReach(quest.id)), quest.id);
        continue;
      }
      this.#show("quests", quest.id);
      const seen = starts.map(({ speaker, needs }) => ({
        name: speaker.name,
        page: speaker.isPerson ? this.context.cast.linkOf(speaker.name) : null,
        position: speaker.position,
        needs: needs.map((ask) => needCondition(ask, "Offers it", link)),
      }));
      for (const [place, same] of this.#grouped(seen, ({ name: who }) => who)) {
        // One way without a demand is enough.
        const isFree = same.some(({ needs }) => needs.length === 0);
        const ways = [...new Map(same.map(({ needs }) => [JSON.stringify(needs), needs])).values()];
        const row: QuestStart = {
          quest: name,
          from: same[0]?.name ?? null,
          page: same[0]?.page ?? null,
          where: this.#where(place),
          spots: this.#spots(same),
          conditions: isFree ? [] : either(ways),
        };
        this.#of(place.address).quests.push(row);
      }
    }
  }

  #shops(): void {
    const { loaded, stories } = this.context;
    const merchants = merchantsOf(this.context, stepsOf(stories));
    for (const { id } of loaded.snapshot.shops) {
      if (merchants.some(({ shopId }) => shopId === id)) this.#show("shops", id);
      else this.#skip("shops", "no merchant whom a player can meet offers them", id);
    }
    const sold = new Map<string, Map<string, { all: number; sure: number }>>();
    for (const { type, versions } of this.items) {
      for (const { kind, from, place, chance } of versions.flatMap(({ sources }) => sources)) {
        if (kind !== "shop" || place === null) continue;
        const key = `${from}\n${place.address}\n${place.name}`;
        const kinds = sold.get(key) ?? new Map<string, { all: number; sure: number }>();
        const { all, sure } = kinds.get(wares(type)) ?? { all: 0, sure: 0 };
        kinds.set(wares(type), { all: all + 1, sure: sure + Number(chance.kind === "certain") });
        sold.set(key, kinds);
      }
    }
    for (const [place, same] of this.#grouped(merchants, ({ merchant, conditions }) => [
      merchant,
      conditions,
    ])) {
      const [first] = same;
      if (first === undefined) continue;
      const kinds = sold.get(`${first.merchant}\n${place.address}\n${place.name}`) ?? new Map();
      const row: PlaceShop = {
        merchant: first.merchant,
        page: first.page,
        where: this.#where(place),
        spots: this.#spots(same),
        sells: [...kinds]
          .sort(
            ([a, x], [b, y]) =>
              Number(isSteady(y)) - Number(isSteady(x)) ||
              y.all - x.all ||
              a.localeCompare(b, "en"),
          ) // prettier-ignore
          .map(([kind]) => kind),
        conditions: sharedConditions(same.map(({ conditions }) => conditions)),
      };
      this.#of(place.address).shops.push(row);
    }
  }

  #rides(): void {
    const { loaded, stories, cast, world, link } = this.context;
    const steps = stepsOf(stories).filter(({ action }) => action.kind === "openTravel");
    const talks = new Set(stories.filter(({ graph }) => graph.nodes.some(({ actions, replies }) => [...actions, ...replies.flatMap((reply) => reply.actions)].some(({ kind }) => kind === "openTravel"))).flatMap(({ speakers }) => (speakers ?? []).map(({ figure: who }) => who))); // prettier-ignore
    for (const appearance of cast.appearances) {
      const { name, position, facts, figure } = appearance;
      if (facts.travelRoutes.length === 0) continue;
      const offers = steps
        .filter(({ speakers }) => speakers?.some((speaker) => speaker.figure === figure))
        .flatMap((step) => {
          const needed = offerWays(loaded, link, world, step);
          return needed === null ? [] : [needed];
        })
        .sort((a, b) => a.length - b.length);
      const [offer] = offers;
      if (offer === undefined && !talks.has(figure)) continue;
      const from = this.#link(position);
      const { subject, isPlural } = pronounsOf(facts.gender);
      const refusal = `${capitalized(subject)} ${isPlural ? "don't" : "doesn't"} take anyone along.`;
      for (const { place: ref, cost } of facts.travelRoutes) {
        const place = loaded.rows.place.get(ref.id);
        const to = place === undefined ? null : world.linkOf(place);
        if (to === null || place === undefined) continue;
        // `FastTravelNode` puts the player there.
        const end = place.travelPosition === null ? null : this.#link(place.travelPosition);
        const ride: Ride = {
          from,
          to,
          who: facts.randomName ? strangerOf(null) : name,
          page: pageOf(this.context, appearance),
          spot: world.spot(position),
          price: cost,
          arrival: end === null || end.name === to.name ? null : end,
          conditions: offer ?? [],
          refusal: offer === undefined ? refusal : null,
        };
        for (const address of new Set([from.address, to.address]))
          this.#of(address).rides.push(ride);
      }
    }
  }

  /** The chances and conditions are those of the item pages. */
  #finds(): void {
    for (const document of this.items) {
      for (const version of document.versions) {
        const worthwhile = version.sources.flatMap((source) => {
          const { place, kind } = source;
          if (place === null) return [];
          if (kind === "plant") {
            this.#of(place.address).plants.push(this.#find(document, version, [source], []));
          }
          const reasons = reasonsFor(document, version, source);
          return reasons.length === 0 ? [] : [{ source, reasons, address: place.address }];
        });
        // The sources come with the best one first, and that one stands for the others.
        for (const [address, same] of Map.groupBy(worthwhile, (one) => one.address)) {
          const reasons = same.flatMap((one) => one.reasons);
          const unique = [...new Map(reasons.map((reason) => [reason.kind, reason])).values()];
          const sources = same.map(({ source }) => source);
          this.#of(address).finds.push(this.#find(document, version, sources, unique));
        }
      }
    }
  }

  #find(
    document: ItemDocument,
    found: Version,
    [source, ...others]: readonly Source[],
    reasons: readonly FindReason[],
  ): PlaceFind {
    const { address, type } = document;
    const { name, facts } = found;
    if (source?.place == null) throw new Error(`${name} is found in no place.`);
    const { kind, from, place, count, amount, chance, spots } = source;
    const conditions = this.#pastEntrance(place.address, source.conditions);
    return {
      item: { name, address },
      version: versionName(document, found),
      type,
      value: facts.value,
      kind,
      from,
      where: this.#where({ kind: "place", address: place.address, name: place.name }),
      count,
      amount,
      chance,
      spots,
      conditions,
      more: others.length,
      reasons,
    };
  }

  #containers(): void {
    const { rows, snapshot } = this.context.loaded;
    const seen: Seen[] = [];
    for (const container of snapshot.containers) {
      const { position, lock, isOwned, shop } = container;
      const there = this.#there("containers", "container", container);
      if (there === null) continue;
      // Its own lock stands beside its name, before the doors on the way.
      const conditions: Condition[] = lock === null ? [] : lockConditions(this.context, lock, null);
      conditions.push(...this.#behind(position));
      if (shop !== null) conditions.push(DISPLAY);
      else if (isOwned) conditions.push(THEFT);
      conditions.push(...there);
      seen.push({ name: containerName(rows, container), position, conditions });
    }
    this.#addRows("containers", seen);
  }

  #things(section: "vines" | "sparks", seen: ReturnType<typeof vinesIn>): void {
    // A part of the world without a page has no row for them.
    const placed = seen.filter(({ position }) => this.#sections.has(this.#link(position).address));
    for (const [place, same] of this.#grouped(placed, ({ row }) => row))
      this.#of(place.address)[section].push({ ...same[0]!.row, spots: this.#spots(same) });
  }

  #addRows(section: "doors" | "containers", seen: readonly Seen[]): void {
    for (const [place, same] of this.#grouped(seen, ({ name, conditions }) => [name, conditions])) {
      this.#of(place.address)[section].push(this.#row(place, same));
    }
  }

  #row(place: PlaceLink, same: readonly Seen[]): PlaceRow {
    const [first] = same;
    if (first === undefined) throw new Error("A row needs something.");
    return {
      name: first.name,
      where: this.#where(place),
      count: same.length,
      spots: this.#spots(same),
      conditions: sharedConditions(same.map(({ conditions }) => conditions)),
    };
  }

  /** What is equal by its key and around one spot with a name. */
  #grouped<T extends { readonly position: Position }>(
    all: readonly T[],
    keyOf: (one: T) => unknown,
  ): [PlaceLink, T[]][] {
    const groups = new Map<string, [PlaceLink, T[]]>();
    for (const one of all) {
      const place = this.#link(one.position);
      const key = sharedKey([place, keyOf(one)]);
      const known = groups.get(key);
      if (known === undefined) groups.set(key, [place, [one]]);
      else known[1].push(one);
    }
    return [...groups.values()];
  }

  #spots(same: readonly { readonly position: Position }[]): Spot[] {
    const spots = same.map(({ position }) => this.context.world.spot(position));
    return [...new Map(spots.map((spot) => [JSON.stringify(spot), spot])).values()];
  }

  /** Null where nobody attacks a player on sight. */
  #enemies(addresses: readonly string[]): PlaceDocument["enemies"] {
    const all = addresses.flatMap((address) => this.#attackers.get(address) ?? []);
    return all.length === 0
      ? null
      : levelsOf(all.map(({ level, most, chance }) => ({ level, count: most * chance })));
  }

  #link(position: Position): PlaceLink {
    return this.context.world.link(position);
  }

  #where({ address, name }: PlaceLink): string | null {
    return this.#pages.get(address)?.name === name ? null : name;
  }

  #of(address: string): Sections {
    const sections = this.#sections.get(address);
    if (sections === undefined) throw new Error(`No place has the address ${address}.`);
    return sections;
  }

  /** Counts a row, and gives what has to happen for it, or null when no page must show it. */
  #there(
    counted: CountedKind,
    kind: SceneKind,
    row: Parameters<World["conditionsOf"]>[1],
  ): readonly Condition[] | null {
    const { world } = this.context;
    const conditions = world.conditionsOf(kind, row);
    if (conditions !== null) this.#show(counted, row.id);
    else {
      const reason = reasonOf(world.reachOf(kind, row.id));
      this.#skip(counted, reason, row.id);
    }
    return conditions;
  }

  #show(kind: CountedKind, id: string): void {
    this.#shown.get(kind)?.add(id);
  }

  #skip(kind: CountedKind, reason: string, id: string): void {
    const reasons = this.#leftOut.get(kind);
    reasons?.set(reason, [...(reasons.get(reason) ?? []), id]);
  }
}

/** Why a page leaves something out. */
function reasonOf(reach: Reach): string {
  return byClass(reach, {
    reachable: (proof) => {
      throw new Error(`No page shows something that a player can reach. ${proof}`);
    },
    unavailable: (cut) => `cut off. ${cut.reason}`,
  });
}

const DISPLAY: Condition = {
  kind: "display",
  text: "Shop stock, so taking it is stealing.",
  short: "Shop goods, theft",
  ...UNNAMED,
};

const ONE_WAY = {
  out: "You can leave through it, but not get back in.",
  in: "You can get in through it, but not out again.",
  inner: "You can't come back through it.",
};

function pageOf({ cast }: SourceContext, appearance: Appearance | undefined): Resident["page"] {
  return appearance === undefined || appearance.facts.randomName
    ? null
    : cast.linkOf(appearance.name, kindOf(appearance.facts));
}

function resident(
  row: PlaceRow,
  same: readonly Appearance[],
): Omit<Resident, "page" | "attacks" | "forms"> {
  const levels = same.map(({ level }) => level);
  const chance = chanceOf(same);
  const isCertain = chance.kind === "certain";
  const met = meeting(same);
  return {
    ...row,
    count: isCertain ? same.reduce((sum, { count }) => sum + count, 0) : met.least,
    most: met.most,
    level: { from: Math.min(...levels), to: Math.max(...levels) },
    chance,
  };
}

/** Books that raise a skill first, and things of one type together. */
function compareFinds(a: PlaceFind, b: PlaceFind): number {
  const isLast = ({ reasons }: PlaceFind) => Number(reasons[0]?.kind !== "raises");
  return (
    isLast(a) - isLast(b) ||
    a.type.localeCompare(b.type, "en") ||
    a.item.name.localeCompare(b.item.name, "en")
  );
}

/** Several sets of demands, one of which is enough. */
function either(ways: readonly (readonly Condition[])[]): Condition[] {
  const [first] = ways;
  if (first === undefined || ways.length === 1) return [...(first ?? [])];
  return [eitherOf(ways)];
}

/**
 * Where the ways into an interior are, and what the only one asks for. Null when none is known.
 */
function wayInOf(ways: readonly Way[]): { sentence: string | null; line: string | null } {
  const into = ways.filter((way) => way.in !== null);
  const spots = [...new Set(into.map(({ to }) => atPlace(to.name)))];
  if (spots.length === 0) return { sentence: null, line: null };
  if (spots.length > 1) {
    // "In Westford and west of it" names the place once.
    const inside = spots.find((spot) => spot.startsWith("in "));
    const own = inside?.slice("in ".length);
    const others = spots.filter((spot) => spot !== inside);
    const isNear = others.length === 1 && others[0]!.endsWith(` of ${own}`);
    const told = isNear ? [inside!, others[0]!.replace(` of ${own}`, " of it")] : spots;
    return {
      sentence: `There are entrances ${listed(told, "and")}.`,
      line: `Entrances ${listed(told, "and")}`,
    };
  }
  const lock =
    into.length > 1 ? undefined : into[0]?.in?.conditions.find(({ kind }) => kind === "locked");
  const locked = lock?.kind === "locked" ? ` ${lockedInSentence(lock)}` : "";
  return { sentence: `The entrance is ${spots[0]}.${locked}`, line: `Entrance ${spots[0]}` };
}

const lockedInSentence = ({ text }: LockCondition): string => `It is ${uncapitalized(text)}`;

/** How to get into an interior. */
function accessOf(ways: readonly Way[]): string {
  const names = (some: readonly Way[]) =>
    [...new Set(some.map(({ to }) => to.name))].map((name) =>
      atPlace(name).replace(/^(?:in|on|at) /, ""),
    );
  const into = ways.filter((way) => way.in !== null);
  const only = ways.filter((way) => way.in === null);
  if (into.length === 0) return "No known entrance.";
  const ins = `${counted(into.length, "entrance")}, from ${listed(names(into), "and")}.`;
  if (only.length === 0) return ins;
  return `${ins} ${counted(only.length, "exit-only way")}, to ${listed(names(only), "and")}.`;
}

/**
 * What a player can count on tells more about a merchant than the many versions of a ring of which one is there now and
 * then. Fewer than three things are no reason to come.
 */
const isSteady = ({ sure }: { readonly sure: number }): boolean => sure >= 3;

/** The kinds of the item pages in the plural, with those together that a player would look for together. */
function wares(type: string): string {
  const last = type.split(" ").at(-1) ?? type;
  const plural = WARES[type] ?? WARES[last];
  if (plural === undefined) throw new Error(`What does a shop with a ${type} sell?`);
  return plural;
}

const WARES: Record<string, string> = {
  Slate: "Slates",
  Scroll: "Scrolls",
  Stave: "Staves",
  Armor: "Armor",
  Clothing: "Clothing",
  Mask: "Clothing",
  Weapon: "Weapons",
  Shortbow: "Weapons",
  Longbow: "Weapons",
  Arrow: "Arrows",
  Star: "Throwing weapons",
  Blade: "Throwing weapons",
  weapon: "Throwing weapons",
  Potion: "Potions",
  potion: "Throwing potions",
  Recipe: "Recipes",
  Ingredient: "Ingredients",
  Food: "Food",
  Drink: "Drinks",
  Alcohol: "Drinks",
  Tea: "Drinks",
  Perfume: "Perfumes",
  Amulet: "Jewelry",
  Ring: "Jewelry",
  Earring: "Jewelry",
  Backpack: "Bags",
  Pouch: "Bags",
  Book: "Books",
  Note: "Books",
  Key: "Keys",
  Plush: "Miscellaneous",
  Money: "Miscellaneous",
  Miscellaneous: "Miscellaneous",
  "Quest item": "Miscellaneous",
};

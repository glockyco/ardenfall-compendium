import type { Wording } from "./wording.ts";
import type { Check, Item, Reply } from "../../../contract/generated/snapshot.ts";
import { Evidence } from "../reach/evidence.ts";
import type { Plays } from "../reach/plays.ts";
import { isMoney } from "../rules/money.ts";
import { shownItemName } from "../rules/names.ts";
import { isRef, type LoadedSnapshot } from "../snapshot/load.ts";
import { Cast } from "./cast.ts";
import type { CastLink, Facts, ItemDocument, Link, Source, Version } from "./document.ts";
import { easiestWay } from "./easiest.ts";
import { FactReader } from "./facts.ts";
import {
  groupItems,
  type GroupedPage,
  type GroupedVersion,
  type ItemRoles,
  leftOut,
} from "./grouping.ts";
import { findSources, type SourceContext } from "./sources.ts";
import { type SpellPage, spellPages } from "./spell-pages.ts";
import { merchantsOf } from "./merchants.ts";
import { dealersIn } from "./trade.ts";
import { liveStories, stepsOf, type Story } from "./stories.ts";
import { capitalized, listed, shownText, slug } from "./text.ts";
import { lockIdsOf, type UseContext, usesOf } from "./uses.ts";
import { World, isUnproven } from "./world.ts";

export interface PublishedItems {
  readonly evidence: Evidence;
  /** What the pages of places are built from too. */
  readonly context: SourceContext;
  readonly documents: readonly ItemDocument[];
  /** The versions of the Demo with sources that its pages leave out, because nobody has proven a way there. */
  readonly unproven: ReadonlySet<Version>;
  /** The page and version of each row on the pages, by its id. */
  readonly pageOf: ReadonlyMap<string, { document: ItemDocument; version: Version }>;
  /** The spells that the items on the pages cast, by their ids. */
  readonly spells: ReadonlyMap<string, SpellPage>;
  /** The ids of the rows on the pages that a player can get. */
  readonly shown: ReadonlySet<string>;
  /** Those of the rows that only the files of the game have. They have pages of their own, and no other page may name them. */
  readonly inFiles: ReadonlySet<string>;
  /** The asset names of what a player can get although no page says how, because nobody taught the pages that way yet. */
  readonly unread: readonly string[];
  /** One row of each version that the pages leave out, because nobody can get it. */
  readonly dropped: readonly Item[];
  /** The rows without a page, by their asset names. For the person who runs the build, never for readers. */
  readonly leftOut: ReadonlyMap<string, readonly string[]>;
  /** What lies in the world without a page, although a player can read its name there. For the same person. */
  readonly missing: readonly Missing[];
}

interface Missing {
  readonly name: string;
  readonly where: string;
}

export function publishItems(
  loaded: LoadedSnapshot,
  plays: Plays,
  wording: Wording,
): PublishedItems {
  const { snapshot, rows } = loaded;
  const evidence = new Evidence(loaded, plays);

  // The facts name other pages, whose addresses are known only after the grouping.
  const links = new Map<string, Link>();
  const link = (itemId: string) => links.get(itemId) ?? null;
  /** The same with what only the files of the game have, for the pages of such things. */
  const fileLinks = new Map<string, Link>();
  // A spell gets a page once an item on a page casts it.
  let spells: ReadonlyMap<string, SpellPage> = new Map();
  const unknown = new Set<string>();
  const readerWith = (linkOf: (itemId: string) => Link | null) =>
    new FactReader(
      loaded,
      linkOf,
      (id) => {
        const page = spells.get(id);
        return page === undefined ? null : { name: page.name, address: page.address };
      },
      (item, what) => unknown.add(`${item}: ${what}`),
    );
  const facts = readerWith(link);
  const fileFacts = readerWith((id) => fileLinks.get(id) ?? link(id));
  const contextOf = (takesUnproven: boolean) => {
    const world = new World(loaded, evidence, link, takesUnproven, wording);
    const cast = new Cast(loaded, world);
    const stories = liveStories(loaded, world, cast);
    return { loaded, world, cast, stories, facts, link };
  };
  const itself = (itemId: string) => itemId;
  const { onlyProven } = loaded.rules;
  const context = contextOf(false);
  // The rows are grouped alike, and then the pages of the Demo lose the versions that aren't proven.
  const wider = onlyProven ? contextOf(true) : context;
  const given = findSources({ ...wider, versionOf: itself });
  const roles: ItemRoles = { given: new Set(given.keys()), ...mentions(loaded, wider.stories) };

  const left = new Map<string, string[]>();
  const items = snapshot.items.filter((item) => {
    const reach = evidence.item(item.id);
    // The Demo groups only what it may have, so that its addresses stay as they are.
    const isCut = onlyProven && reach.kind === "unavailable" && !isUnproven(reach);
    const reason = leftOut(rows, item, roles) ?? (isCut ? `cut off. ${reach.cut.reason}` : null);
    if (reason !== null) left.set(reason, [...(left.get(reason) ?? []), item.assetName]);
    return reason === null;
  });
  const proven = onlyProven ? findSources({ ...context, versionOf: itself }) : null;
  const isObtainable = ({ id }: Item) => (proven ?? given).has(id);
  const unread = items
    .filter(
      (item) => !onlyProven && !isObtainable(item) && evidence.item(item.id).kind === "reachable",
    ) // prettier-ignore
    .map(({ assetName }) => assetName);

  const dropped: Item[] = [];
  const pages = groupItems(
    loaded,
    items,
    // Two looks of one cup differ in their description, and a player finds either where the other one is.
    (item) =>
      JSON.stringify([
        shownText(item.name),
        facts.type(item),
        { ...facts.facts(item), description: null, teaches: null },
      ]),
    (item) => identityOf(loaded, item),
  )
    .flatMap((page): PagePart[] => {
      const part = obtainablePart(page, isObtainable, left, onlyProven);
      if (part !== null) {
        const gone = page.versions.filter(({ rows }) => !rows.some(isObtainable));
        dropped.push(...gone.flatMap(({ rows: [first] }) => first ?? []));
        return [{ ...part, onlyInFiles: onlyProven ? 0 : gone.length, whyNot: null }];
      }
      // The site of the Demo stays as it is.
      return onlyProven ? [] : [unobtainablePart(loaded, page)];
    })
    .map((page) => ({ ...page, type: typeOf(page, facts) }));

  const versionIds = new Map<string, string>();
  const [shown, inFiles] = [new Set<string>(), new Set<string>()];
  for (const { versions, isObtainable: is } of pages) {
    for (const { rows: same } of versions) {
      for (const { id } of same) {
        versionIds.set(id, same[0]?.id ?? id);
        (is ? shown : inFiles).add(id);
      }
    }
  }
  spells = spellPages(
    loaded,
    items.filter(({ id }) => versionIds.has(id)),
    shown,
  );
  const versionOf = (itemId: string) => versionIds.get(itemId) ?? itemId;
  const setLinks = (addresses: ReadonlyMap<GroupedPage, NamedPage>): void => {
    for (const page of pages) {
      const address = addresses.get(page)?.address ?? null;
      for (const { rows: same, name } of page.versions) {
        // No sentence sends a player to something that nobody can get.
        for (const { id } of same)
          (page.isObtainable ? links : fileLinks).set(id, { name, address });
      }
    }
  };
  // Names first: what tells two pages apart can be the place of a source.
  setLinks(new Map());
  const named = namePages(loaded, pages, findSources({ ...context, versionOf }), context.world);
  setLinks(named);

  const sources = findSources({ ...context, versionOf });
  const uses: UseContext = {
    loaded,
    world: context.world,
    stories: context.stories,
    cast: context.cast,
    recipeLink: recipeLinks(loaded, sources, versionOf, link),
  };
  const all = onlyProven ? findSources({ ...wider, versionOf }) : sources;
  const merchants = merchantsOf(context, stepsOf(context.stories));
  const unproven = new Set<Version>();
  const pageOf = new Map<string, { document: ItemDocument; version: Version }>();
  const documents = pages.map((page): ItemDocument => {
    const { address, addition } = named.get(page) ?? unnamed(page);
    const versions = page.versions.map((version) => {
      const id = version.rows[0]?.id ?? "";
      const document = versionDocument(
        page,
        version,
        page.isObtainable ? facts : fileFacts,
        sources.get(id) ?? [],
        (item) => (page.isObtainable ? dealersIn(loaded, merchants, item) : []),
      );
      // Unproven ones beside proven ones only raise the count of their source.
      if (countOf(all.get(id) ?? []) > countOf(document.sources)) unproven.add(document);
      return document;
    });
    // A name without its strength stands for several. A single one is called what the game calls it. The address
    // stays without the strength, so that it holds when another one becomes known.
    const [only, ...others] = versions;
    const name = only !== undefined && others.length === 0 ? only.name : page.name;
    const used = usesOf(
      uses,
      new Set(page.versions.flatMap(({ rows: same }) => same.map(({ id }) => id))),
    );
    const document: ItemDocument = {
      kind: "item",
      address,
      name,
      addition,
      alsoCalled: namesOf(loaded, page).filter((other) => other !== name),
      type: page.type,
      icon: versions[0]?.icon ?? null,
      easiest: easiestWay({ name, type: page.type }, versions, context),
      versions,
      // A recipe names only ingredients that a player can get.
      uses: { ...used, ...(page.isObtainable ? {} : { ingredientOf: [] }) },
      obtainable: page.isObtainable,
      whyNot: page.whyNot,
      onlyInFiles: page.onlyInFiles,
    };
    for (const [at, { rows: same }] of page.versions.entries()) {
      const version = versions[at];
      if (version !== undefined) for (const { id } of same) pageOf.set(id, { document, version });
    }
    return document;
  });
  if (unknown.size > 0)
    throw new Error(
      `No rule tells whether these numbers of the game's texts follow the character:\n${[...unknown].join("\n")}`,
    );
  return {
    evidence,
    context: { ...context, versionOf },
    documents,
    unproven,
    pageOf,
    spells,
    shown,
    inFiles,
    unread,
    dropped: onlyProven ? [] : dropped,
    leftOut: left,
    missing: missingFinds(
      items
        .filter(({ id }) => !versionIds.has(id))
        .map((item) => ({ name: shownText(item.name), sources: given.get(item.id) ?? [] })),
    ),
  };
}

/**
 * The named items in containers or lying around that no page shows. Each can be the answer to a player's question, and
 * only a play that proves the way brings it back.
 */
export function missingFinds(
  items: readonly { readonly name: string | null; readonly sources: readonly Source[] }[],
): Missing[] {
  return items.flatMap(({ name, sources }) => {
    const finds = sources.filter(({ kind }) => kind === "lying" || kind === "container");
    const [first] = finds;
    if (name === null || first === undefined) return [];
    const places = [...new Set(finds.map(({ place }) => place?.name ?? "an unnamed place"))];
    return [{ name, where: places.join(", ") }];
  });
}

const countOf = (sources: readonly Source[]) => sources.reduce((sum, { count }) => sum + count, 0);

/** Every name under which a player can look for a page. Piles of money have names of their own in the game. */
const namesOf = ({ rows }: LoadedSnapshot, { versions }: GroupedPage): string[] => [
  ...new Set(
    versions.flatMap(({ name, rows: same }) => [
      name,
      ...same.filter(isMoney).flatMap((item) => shownText(shownItemName(rows, item)) ?? []),
    ]),
  ),
];

interface PagePart extends GroupedPage {
  readonly isObtainable: boolean;
  /** How many versions nobody can get, on a page of something that a player can get. */
  readonly onlyInFiles: number;
  /** What someone has to know who saw it or read about it, although nobody can get it. */
  readonly whyNot: string | null;
}

/** The versions that a player can get, or null when that is none of them. */
function obtainablePart(
  page: GroupedPage,
  isObtainable: (item: Item) => boolean,
  left: Map<string, string[]>,
  /** The Demo can't call a page by something that nobody has proven. */
  onlyProven: boolean,
): Omit<PagePart, "onlyInFiles" | "whyNot"> | null {
  const reason = "without a way to get it";
  const versions = page.versions.flatMap((version) => {
    const rows = version.rows.filter(isObtainable);
    const rest = version.rows.filter((item) => !rows.includes(item));
    if (rest.length > 0)
      left.set(reason, [...(left.get(reason) ?? []), ...rest.map(({ assetName }) => assetName)]);
    return rows.length === 0 ? [] : [{ ...version, rows }];
  });
  const [first] = versions;
  return first === undefined
    ? null
    : {
        ...page,
        name: page.stem ?? (onlyProven ? first.name : page.name),
        versions,
        isObtainable: true,
      };
}

/** A page of what nobody can get. It goes by the version that players come across, because they look for that one. */
function unobtainablePart(loaded: LoadedSnapshot, page: GroupedPage): PagePart {
  const reasons = page.versions.map((version) => [version, whyNot(loaded, version)] as const);
  const [known, reason = null] = reasons.find(([, why]) => why !== null) ?? [];
  const part = { ...page, isObtainable: false, onlyInFiles: 0, whyNot: reason };
  if (known === undefined) return part;
  return {
    ...part,
    name: page.stem ?? known.name,
    versions: [known, ...page.versions.filter((version) => version !== known)],
  };
}

/** What someone has to know who saw the thing in the game or read about it. Null when there is nothing to say. */
function whyNot({ snapshot }: LoadedSnapshot, { rows }: GroupedVersion): string | null {
  const ids = new Set(rows.map(({ id }) => id));
  const { demoRewards } = snapshot.balance.characterCreation;
  if (demoRewards?.some(({ item }) => ids.has(item.ref.id)) === true)
    return "It's meant as a gift for people who played the Demo, but even they don't get it.";
  // `CharacterData.fistItem` is what someone hits with, and it never comes into their inventory.
  const fighters = snapshot.people.flatMap(({ facts }) =>
    facts.fists !== null && ids.has(facts.fists.id) ? (shownText(facts.name) ?? []) : [],
  );
  return fighters.length === 0
    ? null
    : `${listed([...new Set(fighters)], "and")} ${fighters.length === 1 ? "fights" : "fight"} with it but ${fighters.length === 1 ? "doesn't" : "don't"} drop it.`;
}

function typeOf(page: GroupedPage, facts: FactReader): string {
  const [item] = page.versions[0]?.rows ?? [];
  if (item === undefined) throw new Error(`The page ${page.name} has no item.`);
  return facts.type(item);
}

function versionDocument(
  page: GroupedPage,
  version: GroupedVersion,
  reader: FactReader,
  sources: readonly Source[],
  dealersOf: (item: Item) => readonly CastLink[],
): Version {
  const [item] = version.rows;
  if (item === undefined) throw new Error(`${version.name} has no item.`);
  const facts = reader.facts(item);
  return {
    name: version.name,
    label: labelOf(page, version, facts, reader),
    icon: item.icon,
    facts,
    sources,
    dealers: dealersOf(item),
  };
}

/** The grade, `Plain` for the one without an enchantment, the full name, or for equal names what a player can tell them apart by. */
function labelOf(
  { name: pageName, versions }: GroupedPage,
  version: GroupedVersion,
  facts: Facts,
  reader: FactReader,
): string | null {
  if (versions.length === 1) return null;
  if (version.grade !== null) return version.grade;
  const same = versions.filter(({ name }) => name === version.name);
  if (same.length === 1) {
    const isPlain =
      version.name === pageName &&
      facts.enchantments.length === 0 &&
      versions.every(({ grade }) => grade === null);
    return isPlain ? "Plain" : version.name;
  }
  const others = same.flatMap(({ rows }) =>
    rows[0] === undefined ? [] : [traits(reader.facts(rows[0]))],
  );
  const own = traits(facts);
  const isTold = (names: readonly string[]) =>
    new Set(others.map((other) => names.map((name) => other.get(name)).join("\n"))).size ===
    others.length;
  const names = [...new Set(others.flatMap((other) => [...other.keys()]))];
  const differing = names.filter(
    (name) => new Set(others.map((other) => other.get(name))).size > 1,
  );
  const single = differing.find((name) => isTold([name]));
  const enough = differing.findIndex((_, last) => isTold(differing.slice(0, last + 1)));
  const telling =
    single !== undefined ? [single] : differing.slice(0, enough === -1 ? undefined : enough + 1);
  const words: string[] = [];
  // Those that the words so far don't tell apart from it.
  let left = others;
  for (const name of telling) {
    if (left.length === 1) break;
    const text = own.get(name);
    const texts = left.flatMap((other) => other.get(name) ?? []);
    if (text !== undefined) words.push(moreOrLess(name, text, texts) ?? apart(text, texts));
    left = left.filter((other) => other.get(name) === text);
  }
  return capitalized(words.join(", "));
}

/** Numbers that follow the character of the reader, who would take the one of the export for their own. */
const GROWING = new Map([["damage", "damage"], ["physical", "physical armor"], ["magic", "magic armor"]]); // prettier-ignore
/** `less damage` or `more damage`. Null for everything else, and where more than two numbers differ. */
function moreOrLess(name: string, text: string, all: readonly string[]): string | null {
  const called = GROWING.get(name);
  const numberOf = (one: string) => Number(/\d+(?:\.\d+)?/.exec(one)?.[0]);
  const [least, most, ...others] = [...new Set(all.map(numberOf))].toSorted((a, b) => a - b);
  if (called === undefined || most === undefined || others.length > 0) return null;
  return `${numberOf(text) === least ? "less" : "more"} ${called}`;
}

/** Of texts that differ in one number, that number with its unit, such as `15 seconds`. Any other text stays whole. */
function apart(text: string, all: readonly string[]): string {
  const shapeOf = (one: string) => one.replace(/\d+(?:\.\d+)?/g, "#");
  if (all.some((other) => shapeOf(other) !== shapeOf(text))) return text;
  const numbersOf = (one: string) => one.match(/\d+(?:\.\d+)?(?: seconds)?/g) ?? [];
  const differing = numbersOf(text).filter((number, at) => all.some((other) => numbersOf(other)[at] !== number)); // prettier-ignore
  const [number, ...more] = differing;
  return number?.endsWith(" seconds") && more.length === 0 ? number : text;
}

/** What versions with one name can differ in, with the easiest to notice first. */
function traits(facts: Facts): Map<string, string> {
  const { skill, addedMana, damage, physicalArmor, magicArmor, value, weight } = facts;
  const found = new Map([
    ["skill", skill === null || skill.minimum <= 0 ? "no skill" : `${skill.name} ${skill.minimum}`],
    ["mana", addedMana === null ? "no added mana" : `+${addedMana} Maximum Mana`],
  ]);
  if (damage !== null) found.set("damage", `${damage} damage`);
  if (physicalArmor !== null) found.set("physical", `physical armor ${physicalArmor}`);
  if (magicArmor !== null) found.set("magic", `magic armor ${magicArmor}`);
  const effects = facts.effects.map(({ text }) => text.replace(/\.$/, ""));
  found.set("effects", effects.length === 0 ? "without an effect" : effects.join(", "));
  found.set("value", `worth ${value}`).set("weight", `weighs ${weight}`);
  for (const { label, value: shown, note } of facts.details) {
    found.set(label, `${label.toLowerCase()} ${shown}`);
    // The last resort, for two versions that differ in nothing shorter.
    if (note !== null) found.set(`${label} note`, `${label.toLowerCase()} ${shown}, ${note}`);
  }
  return found;
}

interface NamedPage {
  readonly address: string;
  readonly addition: string | null;
}

function unnamed(page: GroupedPage): NamedPage {
  throw new Error(`The page ${page.name} has no address.`);
}

type TypedPage = GroupedPage & { readonly type: string };

/** Gives each page its address. Pages with one name need something that a player sees to tell them apart. */
function namePages(
  loaded: LoadedSnapshot,
  pages: readonly TypedPage[],
  sources: ReadonlyMap<string, readonly Source[]>,
  world: World,
): Map<GroupedPage, NamedPage> {
  const named = new Map<GroupedPage, NamedPage>();
  for (const [address, same] of Map.groupBy(pages, ({ name }) => slug(name))) {
    const [only] = same;
    if (same.length === 1 && only !== undefined) {
      named.set(only, { address, addition: null });
      continue;
    }
    const differences: ((page: TypedPage) => string | null)[] = [
      ({ type }) => type.toLowerCase(),
      (page) => slotWords(page),
      (page) => `${page.type.toLowerCase()}, ${slotWords(page)}`,
      (page) => firstWords(page),
      (page) => lockWords(loaded, page, world),
      (page) => {
        const [source] = sources.get(page.versions[0]?.rows[0]?.id ?? "") ?? [];
        const from = source?.from ?? source?.place?.name;
        return from === undefined ? null : `from ${from}`;
      },
    ];
    const difference = differences
      .map((read) => same.map(read))
      .find(
        (words) =>
          !words.includes(null) &&
          new Set(words.map((word) => slug(word ?? ""))).size === same.length,
      );
    if (difference === undefined) {
      const assets = same.map(({ versions }) => versions[0]?.rows[0]?.assetName);
      throw new Error(`Nothing that a player sees tells these items apart: ${assets.join(", ")}`);
    }
    same.forEach((page, position) => {
      const addition = difference[position] ?? null;
      named.set(page, { address: `${address}-${slug(addition ?? "")}`, addition });
    });
  }
  return named;
}

function slotWords({ versions }: GroupedPage): string | null {
  const slots = versions[0]?.rows[0]?.equipment?.slots ?? [];
  const words: Record<string, string> = {
    FeetArmor: "worn on the feet",
    HandArmor: "worn on the hands",
    LegsArmor: "worn on the legs",
    LegsClothing: "worn on the legs, under armor",
    ChestArmor: "worn on the chest",
    ChestClothing: "worn on the chest, under armor",
    HeadArmor: "worn on the head",
  };
  return words[slots[0] ?? ""] ?? null;
}

function firstWords({ versions }: GroupedPage): string | null {
  const text = shownText((versions[0]?.rows[0]?.book?.text ?? "").replace(/[*{}%]/g, ""));
  return text === null ? null : `begins with "${text.split(" ").slice(0, 5).join(" ")}"`;
}

function lockWords(loaded: LoadedSnapshot, { versions }: GroupedPage, world: World): string | null {
  const [item] = versions[0]?.rows ?? [];
  const [lockId] = item === undefined ? [] : lockIdsOf(loaded, item.id);
  const locked = loaded.rows.door.get(lockId ?? "") ?? loaded.rows.container.get(lockId ?? "");
  return locked === undefined || !world.isReached(locked.position)
    ? null
    : `for ${world.place(locked.position).name}`;
}

/** What makes a thing its own despite an equal name. */
function identityOf(loaded: LoadedSnapshot, item: Item): string {
  if (item.teachesRecipe !== null) return item.teachesRecipe.id;
  if (item.book !== null) {
    return `${(item.book.text ?? "").replace(/\s+/g, "")} ${item.book.imageSha256 ?? ""}`;
  }
  return lockIdsOf(loaded, item.id).sort().join();
}

/** The page that a recipe is known by: the item that teaches it, or what it makes. */
function recipeLinks(
  { snapshot }: LoadedSnapshot,
  sources: ReadonlyMap<string, readonly Source[]>,
  versionOf: (itemId: string) => string,
  link: (itemId: string) => Link | null,
): (recipeId: string) => Link | null {
  const made = new Set(
    [...sources.values()]
      .flat()
      .flatMap(({ kind, from }) => (kind === "recipe" ? (from ?? []) : [])),
  );
  const links = new Map<string, Link>();
  for (const { id, name, products } of snapshot.recipes) {
    const shown = shownText(name);
    const [product] = products;
    if (shown === null || !made.has(shown) || product === undefined) continue;
    const teacher = snapshot.items.find(
      (item) => item.teachesRecipe?.id === id && sources.has(versionOf(item.id)),
    );
    const page = link(teacher?.id ?? product.item.id);
    if (page !== null) links.set(id, { name: shown, address: page.address });
  }
  return (recipeId) => links.get(recipeId) ?? null;
}

/** Which items the game asks for, and which ones it only names. */
function mentions(
  { snapshot }: LoadedSnapshot,
  stories: readonly Story[],
): Pick<ItemRoles, "asked" | "listed" | "cut"> {
  const asked = new Set<string>();
  const listed = new Set<string>();
  const cut = new Set<string>();
  const add = (set: Set<string>, value: unknown): void => {
    if (Array.isArray(value)) for (const entry of value) add(set, entry);
    else if (typeof value === "object" && value !== null) {
      if (isRef(value)) {
        if (value.kind === "item") set.add(value.id);
      } else for (const entry of Object.values(value)) add(set, entry);
    }
  };
  add(listed, [snapshot.lootLists, snapshot.shops, snapshot.characters, snapshot.people]);
  add(asked, [
    [...snapshot.doors, ...snapshot.containers].map(({ lock }) => lock?.keys),
    snapshot.recipes.map(({ ingredients }) => ingredients),
  ]);
  const live = new Set(stories.map(({ graph }) => graph));
  for (const { graph } of [...snapshot.quests, ...snapshot.dialogues]) {
    if (graph === null) continue;
    if (!live.has(graph)) {
      add(cut, graph.nodes);
      continue;
    }
    for (const node of graph.nodes) {
      for (const { kind, subjects } of [
        ...node.actions,
        ...node.replies.flatMap((reply) => reply.actions),
      ]) {
        if (kind !== "giveItem" && kind !== "changeContainer") add(asked, subjects);
      }
      add(asked, [node.condition, node.trigger, node.replies.map(checksOf), node.branches]);
    }
  }
  for (const { disabled, rewardSets } of snapshot.quests) if (disabled) add(cut, rewardSets);
  return { asked, listed, cut };
}

function checksOf({ condition, check }: Reply): (Check | null)[] {
  return [condition, check];
}

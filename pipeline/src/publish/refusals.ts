import { itemKey } from "../reach/keys.ts";
import { fact } from "../reach/solver.ts";
import type { InteriorMap } from "../map/interiors.ts";
import type { WorldMap } from "../map/world.ts";
import type {
  CharacterDocument,
  CreationDocument,
  EnchantmentDocument,
  LoreDocument,
  ItemDocument,
  RecipeFacts,
  RulesDocument,
  Source,
  StateDocument,
  ClosedPlaceDocument,
  WordDocument,
} from "./document.ts";
import {
  ACHIEVEMENT_FIELDS,
  BUG_FIELDS,
  CHARACTER_FIELDS,
  CREATION_FIELDS,
  CREATURE_FIELDS,
  type Direction,
  ENCHANTMENT_FIELDS,
  LORE_FIELDS,
  FACTION_FIELDS,
  type Fields,
  INDEX_FIELDS,
  INTERIOR_FIELDS,
  ITEM_FIELDS,
  MAP_FIELDS,
  GROUPS_FIELDS,
  PERSON_FIELDS,
  PLACE_FIELDS,
  QUEST_FIELDS,
  RULES_FIELDS,
  type Shape,
  SPELL_FIELDS,
  STANDINGS_FIELDS,
  WRITTEN_FIELDS,
  STATE_FIELDS,
  type Target,
  type TextRule,
  CLOSED_FIELDS,
  WORD_FIELDS,
} from "./fields.ts";
import { HiddenNames } from "./hidden-names.ts";
import { walk, walkValue } from "./shape.ts";
import type { Published } from "./site.ts";

const isAddress = (value: unknown): boolean =>
  typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

const INTERNAL: readonly (readonly [RegExp, string])[] = [
  [/_/, "an underscore"],
  [/\{[^}]*\}|\[\d+\]/, "a place that nothing filled"],
  [/<\/?[a-z]/i, "markup"],
  [/[0-9a-f]{12,}|\.11400000/i, "an id"],
  [/\b(?:undefined|null|NaN)\b/, "a missing value"],
  [/\bBASE\b|PLACEHOLDER|\bCONSUMABLE\b/, "a placeholder"],
  [/^\s|\s$/, "a space at the end"],
];

/**
 * Why the documents must not be written, each reason with the page and the member. It looks at the finished
 * documents and not at how they came about, so it also catches what the code that fills them got wrong.
 */
export function refusals(
  published: Published,
  /** Names without a page that a written text may say all the same. */
  spoken: ReadonlySet<string> = new Set(),
): string[] {
  const { items, places } = published;
  const problems = new Set<string>();
  const { loaded, world } = items.context;
  const { rows } = loaded;
  for (const { name, dialogue, node, line, why } of published.cast.untold)
    if (why === "unread")
      problems.add(`conversation ${dialogue} #${node}: nobody has words for what it takes until ${name ?? "someone"} says "${line}"`); // prettier-ignore
  for (const id of items.shown) {
    if (!world.isShown(fact(itemKey(id))))
      problems.add(`${rows.item.get(id)?.assetName}: its class keeps it off the site`);
  }
  for (const name of items.unread)
    problems.add(
      `${name}: a player can get it, and no page says how, so sources.ts has to learn it`,
    );
  const kinds = documentsOf(published);
  const reader = new Reader(published, kinds, problems, spoken, false);
  const ofFiles = new Reader(published, kinds, problems, spoken, true);
  for (const { kind, documents, fields } of kinds) {
    for (const document of documents)
      ("obtainable" in document && document.obtainable === false ? ofFiles : reader).read(
        document,
        fields,
        kind === "item" ? document.address : `${kind} ${document.address}`,
      );
  }
  reader.read(places.index, INDEX_FIELDS, "places");
  reader.read(published.factions.standings, STANDINGS_FIELDS, "standings");
  if (published.achievements !== null) {
    const { groups } = published.achievements;
    reader.read({ groups }, GROUPS_FIELDS, "achievements");
  }
  if (published.start !== null) reader.read(published.start, WRITTEN_FIELDS, "start");
  if (published.islands !== null) reader.read(published.islands, WRITTEN_FIELDS, "islands");
  for (const bug of published.bugs) reader.read(bug, BUG_FIELDS, `bugs ${bug.id}`);

  for (const { kind, documents } of kinds) {
    for (const [address, same] of Map.groupBy(documents, (document) => document.address)) {
      if (!isAddress(address))
        problems.add(`${same[0]?.name}: "${address}" is no readable address`);
      if (same.length > 1) {
        const names = same.map(({ name }) => `"${name}"`).join(" and ");
        problems.add(`${address}: ${names} share the address of one ${kind}`);
      }
    }
  }
  for (const { address, versions, obtainable } of items.documents) {
    const labels = versions.map(({ label }) => label);
    if (new Set(labels).size < labels.length)
      problems.add(`${address}: two versions have the same label`);
    if (versions.length === 0) problems.add(`${address}: no version`);
    for (const { name, sources, facts } of versions) {
      if (sources.length > 0 !== obtainable)
        problems.add(
          `${address}: the page and its version ${name} don't agree on whether a player can get it`,
        );
      const isSwung = facts.shot !== null || facts.heavyAttackDamage !== null;
      if (obtainable && isSwung && facts.attackSeconds === null)
        problems.add(
          `${address}: nobody has read how long an attack with ${name} takes, for SWINGS in unexported.ts`,
        );
      if (facts.teaches !== null && facts.teaches.products.length === 0)
        problems.add(`${address}: the recipe makes nothing`);
    }
  }
  // Without all of its ways nobody knows which one is easy or what every end gives.
  for (const [name, bounds] of published.quests.cut)
    problems.add(`quest ${name}: the search for its ways gave up after ${bounds.join(" and ")}`);
  for (const problem of oneSided(published)) problems.add(problem);
  return [...problems];
}

/** The documents that hold the rules of the game instead of a page. */
export interface RuleDocuments {
  readonly creation: CreationDocument;
  readonly character: CharacterDocument;
  readonly effects: readonly StateDocument[];
  readonly basics: RulesDocument;
  readonly words: readonly WordDocument[];
  readonly enchantments: readonly EnchantmentDocument[];
  /** Null without a written text. */
  readonly lore: LoreDocument | null;
  readonly closed: readonly ClosedPlaceDocument[];
}

/** Why the documents about the rules must not be written. */
export function rulesRefusals(
  published: Published,
  { creation, character, effects, basics, words, enchantments, lore, closed }: RuleDocuments,
  spoken: ReadonlySet<string>,
): string[] {
  const problems = new Set<string>();
  const reader = new Reader(published, documentsOf(published), problems, spoken, false);
  reader.read(creation, CREATION_FIELDS, "creation");
  reader.read(character, CHARACTER_FIELDS, "character");
  for (const effect of effects) reader.read(effect, STATE_FIELDS, `effects ${effect.name}`);
  for (const word of words) reader.read(word, WORD_FIELDS, `words ${word.name}`);
  for (const one of enchantments) reader.read(one, ENCHANTMENT_FIELDS, `enchantments ${one.name}`); // prettier-ignore
  // The answers quote books that only the files have, and the page says so below the words.
  const quoting = new Reader(published, documentsOf(published), problems, spoken, true);
  if (lore !== null) quoting.read(lore, LORE_FIELDS, "lore");
  // Their sentences may say the names of places that have no page.
  const names = new Set(closed.map(({ name }) => name));
  const closedReader = new Reader(published, documentsOf(published), problems, names, false);
  for (const place of closed) closedReader.read(place, CLOSED_FIELDS, `closed ${place.name}`);
  reader.read(basics, RULES_FIELDS, "basics");
  return [...problems];
}

/** Why the maps must not take the place of the old ones. */
export function mapRefusals(
  published: Published,
  { map, interiors }: { readonly map: WorldMap; readonly interiors: readonly InteriorMap[] },
): string[] {
  const problems = new Set<string>();
  const reader = new Reader(published, documentsOf(published), problems, new Set(), false);
  reader.read(map, MAP_FIELDS, "map");
  reader.readEach(interiors, INTERIOR_FIELDS, "interiors");
  return [...problems];
}

type DocumentKind =
  "item" | "place" | "person" | "creature" | "spell" | "quest" | "faction" | "achievement";

interface Documents {
  readonly kind: DocumentKind;
  readonly documents: readonly { readonly address: string; readonly name: string }[];
  readonly fields: Fields;
}

function documentsOf(published: Published): Documents[] {
  const { items, places, cast, spells, factions, quests, achievements } = published;
  return [
    { kind: "item", documents: items.documents, fields: ITEM_FIELDS },
    { kind: "place", documents: places.documents, fields: PLACE_FIELDS },
    { kind: "person", documents: cast.people, fields: PERSON_FIELDS },
    { kind: "creature", documents: cast.creatures, fields: CREATURE_FIELDS },
    { kind: "spell", documents: spells, fields: SPELL_FIELDS },
    { kind: "faction", documents: factions.factions, fields: FACTION_FIELDS },
    { kind: "quest", documents: quests.documents, fields: QUEST_FIELDS },
    { kind: "achievement", documents: achievements?.all ?? [], fields: ACHIEVEMENT_FIELDS },
  ];
}

/** What a player says, as a condition quotes it: the deed in brackets says enough. */
const quoted = (reply: string): string =>
  `"${/^\[([^\]]+)\]/.exec(reply)?.[1] ?? reply.replaceAll('"', "'")}"`;

/**
 * What the pages of the quests keep closed until a reader asks for it: their endings, what to say for each of them and
 * the steps that only one of them has.
 */
function untoldIn({ quests }: Published): ReadonlySet<string> {
  return new Set(
    quests.documents.flatMap(({ guide, steps }) => {
      if (guide === null || guide.endings.length === 0) return [];
      const open = new Set(
        steps.flatMap((step) => [step, ...step.anyOf]).map(({ title }) => title),
      );
      const options = steps.flatMap(({ choice }) => choice?.options ?? []);
      const said = options.flatMap(({ ways }) =>
        ways.flatMap(({ kind, label }) => (kind === "say" ? quoted(label) : [])),
      );
      const own = options.flatMap((option) => option.steps.map(({ title }) => title));
      return [
        ...guide.endings.map(({ name }) => name),
        ...said,
        ...own.filter((title) => !open.has(title)).map(quoted),
      ];
    }),
  );
}

/** Reads a document by its declared fields. */
class Reader {
  readonly #untold: ReadonlySet<string>;
  readonly #hidden: HiddenNames;
  readonly #assetNames: ReadonlySet<string>;
  readonly #addresses: ReadonlyMap<DocumentKind, ReadonlySet<string>>;

  constructor(
    published: Published,
    kinds: readonly Documents[],
    private readonly problems: Set<string>,
    spoken: ReadonlySet<string>,
    /** Whether it reads the page of something that nobody can get. */
    takesFiles: boolean,
  ) {
    const { items } = published;
    this.#untold = untoldIn(published);
    this.#hidden = new HiddenNames(items, spoken, takesFiles);
    const { snapshot } = items.context.loaded;
    // Assets with a plain word for a name, such as `lockpick`, prove nothing.
    this.#assetNames = new Set(
      [...snapshot.items, ...snapshot.characters, ...snapshot.shops, ...snapshot.lootLists]
        .map(({ assetName }) => assetName)
        .filter((name) => /[^a-z]/i.test(name) && !/^[A-Z][A-Za-z']*(?: [A-Za-z']+)*$/.test(name)),
    );
    this.#addresses = new Map(
      kinds.map(({ kind, documents }) => [
        kind,
        new Set(
          documents
            // Only the page of something that nobody can get may lead to another such thing.
            .filter((one) => takesFiles || !("obtainable" in one) || one.obtainable === true)
            .map(({ address }) => address),
        ),
      ]),
    );
  }

  read(value: object, fields: Fields, path: string): void {
    walk(value, fields, path, this.#listener);
  }

  readEach(values: readonly object[], shape: Shape, path: string): void {
    walkValue(values, { list: shape }, path, this.#listener);
  }

  readonly #listener = {
    misfit: (problem: string) => void this.problems.add(problem),
    visit: (value: unknown, shape: Shape, path: string) => {
      if ("text" in shape) this.#text(value as string, shape.text, path);
      if (!("fields" in shape)) return;
      const members = value as Readonly<Record<string, unknown>>;
      if ("link" in shape) this.#link(members, shape.to, shape.link, path);
      if ("anchor" in shape && !isAddress(members.address))
        this.problems.add(`${path}: "${members.address}" is no readable address`);
    },
  };

  #link(
    { address, kind }: Readonly<Record<string, unknown>>,
    to: Target,
    direction: Direction,
    path: string,
  ): void {
    const target = to !== "cast" ? to : kind === "creature" ? "creature" : "person";
    if (typeof address !== "string" || this.#addresses.get(target)?.has(address) !== true)
      this.problems.add(
        `${path}: the link "${direction}" leads to no ${target} that a page may name (${address})`,
      );
  }

  #text(text: string, rule: TextRule, path: string): void {
    const { problems } = this;
    if (rule === "code") return;
    if (text === "") problems.add(`${path}: an empty text`);
    if (rule === "condition") return;
    // A player reads a book as it is.
    const isBook = path.endsWith(".pages");
    for (const [pattern, what] of INTERNAL) {
      if (pattern.test(text) && !(isBook && what === "an underscore"))
        problems.add(`${path}: ${what} in "${text.slice(0, 80)}"`);
    }
    if (this.#assetNames.has(text)) problems.add(`${path}: the asset name "${text}"`);
    if (rule === "quest" && !this.#hidden.isQuest(text))
      problems.add(`${path}: the quest "${text}" isn't published`);
    if (rule === "spoken" && this.#untold.has(quoted(text)))
      problems.add(`${path}: it gives a quest away with "${text.slice(0, 80)}"`);
    if (rule === "ours" && !/^(?:quest|achievement) /.test(path)) {
      const untold = [...this.#untold].find((words) => text.includes(words));
      if (untold !== undefined)
        problems.add(`${path}: it gives a quest away with ${untold} in "${text.slice(0, 80)}"`);
    }
    const isChecked = rule === "ours" || rule === "secret" || rule === "written" || rule === "quest"; // prettier-ignore
    const name = isChecked ? this.#hidden.in(text, rule === "written") : null;
    if (name !== null) problems.add(`${path}: it names "${name}", which isn't published`);
  }
}

/**
 * Links that only one of two pages knows. What a place gives has to name that place as a source, and what a
 * recipe makes or takes has to name the recipe. A link that was read the wrong way round fails here.
 */
function* oneSided({
  items: { documents: items },
  places: { documents: places },
  cast: { people, creatures },
  spells,
}: Published): Iterable<string> {
  const pages = new Map(items.map((document) => [document.address, document]));
  const sourcesOf = (address: string | null) =>
    pages.get(address ?? "")?.versions.flatMap(({ sources }) => sources) ?? [];
  for (const { address, finds, plants } of places) {
    for (const { item } of [...finds, ...plants]) {
      if (!sourcesOf(item.address).some(({ place }) => place?.address === address))
        yield `${address}: it gives ${item.name}, whose page doesn't name the place`;
    }
  }
  for (const { kind, address, name, given } of [
    ...people.map((one) => ({ ...one, given: [...one.sells, ...one.gives, ...one.carries] })),
    ...creatures.map((one) => ({ ...one, given: one.drops })),
  ]) {
    const isTheirs = ({ page }: Source) => page?.kind === kind && page.address === address;
    for (const { item } of given) {
      if (!sourcesOf(item.address).some(isTheirs))
        yield `${kind} ${address}: ${name} has ${item.name}, whose page doesn't name them`;
    }
  }
  const castOn = (address: string | null) =>
    pages.get(address ?? "")?.versions.flatMap(({ facts }) => facts.spells) ?? [];
  for (const { address, castings } of spells) {
    if (castings.length === 0) yield `spell ${address}: nothing casts it`;
    for (const { item } of castings) {
      if (!castOn(item.address).some((spell) => spell.address === address))
        yield `spell ${address}: ${item.name} casts it, whose page doesn't name the spell`;
    }
  }
  const recipesOn = ({ versions }: ItemDocument): RecipeFacts[] =>
    versions.flatMap(({ facts, sources }) => [
      // Nobody learns the recipe from something that nobody finds, so no other page names it.
      ...(facts.teaches === null || sources.length === 0 ? [] : [facts.teaches]),
      ...sources.flatMap(({ recipe }) => recipe ?? []),
    ]);
  for (const page of items) {
    for (const { name, products, ingredients } of recipesOn(page)) {
      for (const { item } of products) {
        if (!sourcesOf(item.address).some(({ recipe }) => recipe?.name === name))
          yield `${page.address}: ${name} makes ${item.name}, whose page doesn't name the recipe`;
      }
      for (const { items: fitting } of ingredients) {
        for (const item of fitting) {
          const uses = pages.get(item.address ?? "")?.uses.ingredientOf ?? [];
          if (!uses.some(({ recipe }) => recipe.name === name))
            yield `${page.address}: ${name} takes ${item.name}, whose page doesn't name the recipe`;
        }
      }
    }
    for (const { recipe } of page.uses.ingredientOf) {
      const target = pages.get(recipe.address ?? "");
      const takes = (target === undefined ? [] : recipesOn(target)).some(
        ({ name, ingredients }) =>
          name === recipe.name &&
          ingredients.some(({ items: fitting }) =>
            fitting.some(({ address }) => address === page.address),
          ),
      );
      if (!takes) yield `${page.address}: ${recipe.name} doesn't take it`;
    }
  }
}

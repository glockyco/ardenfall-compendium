import type { Icon } from "../../../contract/generated/snapshot.ts";
import type { InteriorMap } from "../map/interiors.ts";
import type { WorldMap } from "../map/world.ts";
import type { Curve, Scale } from "../rules/scaling.ts";
import type {
  ClosedPlaceDocument,
  AchievementDocument,
  CastItem,
  CastLink,
  Chance,
  ChangedStanding,
  BugDocument,
  CharacterDocument,
  Condition,
  CreationDocument,
  CreatureDocument,
  EnchantmentDocument,
  FactionDocument,
  Form,
  Group,
  GuideFact,
  GuidePart,
  GuideText,
  Habitat,
  ItemDocument,
  Link,
  PersonDocument,
  Place,
  PlaceDocument,
  PlaceLink,
  PlacesDocument,
  QuestDocument,
  QuestFollow,
  QuestLink,
  NoteFact,
  QuestNote,
  QuestOption,
  QuestReward,
  RewardNeed,
  QuestStep,
  Reach,
  RecipeFacts,
  Reward,
  RulesDocument,
  Source,
  SpellDocument,
  SpellLink,
  Spot,
  StandingEffect,
  StandingsDocument,
  WrittenDocument,
  WordDocument,
  LoreAnswersDocument,
  LoreDocument,
  LoreSaidDocument,
  LoreText,
  LorePost,
  StateDocument,
  Beat,
  TalkCase,
  WornStanding,
} from "./document.ts";

// Every member that a document may have, and what its text can be. The types make this list complete: a
// member of `document.ts` that isn't declared here is an error, and `refusals.ts` refuses one that turns up in a
// document without being declared.

/** Whose words a text is. It decides what may stand in it. */
export type TextRule =
  /** An address, a hash or a word that the site switches on. Nobody reads it. */
  | "code"
  /** One of a few fixed words, such as the type of an item or the name of a skill. */
  | "term"
  /** The game's own words, such as a book. A player who has the thing can read them in the game too. */
  | "game"
  /** What is said in a conversation. It can't hold what the page of a quest keeps closed. */
  | "spoken"
  /** A name or a sentence of ours. It can't name what isn't published. */
  | "ours"
  /** The same for what a reader has to ask for, because it gives a quest away. */
  | "secret"
  /** A sentence of a written text, which can call people by a part of their name. */
  | "written"
  /** The name of a quest and nothing else. */
  | "quest"
  /** The kind of a condition. */
  | "condition";

/** What the page that a link stands on has to do with the page that it leads to. */
export type Direction =
  /** A player gets the other thing here. */
  | "gives"
  /** This takes the other thing. */
  | "needs"
  /** The other thing takes this. */
  | "usedFor"
  /** This lies in the other place. */
  | "liesIn"
  /** The other place lies in this one. */
  | "holds"
  /** A player goes from here to the other place or comes from there. */
  | "leadsTo"
  /** The other one gives it, sells it, starts it or is this. */
  | "from"
  /** The other one buys it. */
  | "soldTo"
  /** This item casts the other thing. */
  | "casts"
  /** The other item casts this. */
  | "castBy"
  /** The spell brings the other one to the side of the player. */
  | "calls"
  /** The other quest has to come first, or it closes this one. */
  | "dependsOn"
  /** What this opens belongs to the other one. */
  | "ownedBy"
  /** The other one takes part in this quest. */
  | "involves"
  /** The other one belongs to this faction, or its standing says something about them. */
  | "concerns";

/** `cast` leads to a person or a creature, and the link itself says to which. */
export type Target = "item" | "place" | "cast" | "spell" | "quest" | "faction" | "achievement";

export type Shape =
  | { readonly text: TextRule }
  | { readonly value: true }
  | { readonly list: Shape }
  | { readonly fields: Fields }
  /** An entry with an address of its own on the page that lists it. */
  | { readonly anchor: true; readonly fields: Fields }
  /** One of several forms, each with its own members, by its `kind`. */
  | { readonly kinds: Readonly<Record<string, Fields>> }
  /** Members that each document can choose, such as one for each spot. */
  | { readonly each: Shape }
  | { readonly link: Direction; readonly to: Target; readonly fields: Fields };
export type Fields = Readonly<Record<string, Shape>>;

type KeyOf<T> = T extends unknown ? keyof T : never;
type At<T, K> = T extends unknown ? (K extends keyof T ? T[K] : never) : never;
type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;
/** The form of a union that a kind stands for, also when one form stands for several kinds. */
type OfKind<T, K> = T extends { readonly kind: infer Own } ? (K extends Own ? T : never) : never;
type FieldsOf<T> = { readonly [K in KeyOf<T> & string]-?: ShapeOf<At<T, K>> };
/** The shape that fits a type. An object with an address is a link, so it needs a direction. */
type ShapeOf<T, V = NonNullable<T>> = [V] extends [string]
  ? { readonly text: TextRule }
  : [V] extends [number | boolean]
    ? { readonly value: true }
    : [V] extends [readonly (infer E)[]]
      ? { readonly list: ShapeOf<E> }
      : [V, IsUnion<V>] extends [{ readonly kind: infer K extends string }, true]
        ? { readonly kinds: { readonly [Each in K]: FieldsOf<OfKind<V, Each>> } }
        : [V] extends [{ readonly address: unknown }]
          ? | {
                readonly link: Direction;
                readonly to: Target;
                readonly fields: FieldsOf<V>;
              }
            | { readonly anchor: true; readonly fields: FieldsOf<V> }
          : Record<never, never> extends V
            ? { readonly each: ShapeOf<V[keyof V]> }
            : { readonly fields: FieldsOf<V> };

const text = <R extends TextRule>(rule: R) => ({ text: rule }) as const;
const value = { value: true } as const;
const list = <S extends Shape>(shape: S) => ({ list: shape }) as const;
const each = <S extends Shape>(shape: S) => ({ each: shape }) as const;
const fields = <F extends Fields>(members: F) => ({ fields: members }) as const;
const [code, term, game, spoken, ours, secret, written] = [
  text("code"),
  text("term"),
  text("game"),
  text("spoken"),
  text("ours"),
  text("secret"),
  text("written"),
];

const spot: ShapeOf<Spot> = fields({ map: code, x: value, y: value, z: value });
const range = fields({ from: value, to: value });
const reach: ShapeOf<Reach> = fields({
  x: value,
  z: value,
  radius: value,
  corners: list(fields({ x: value, z: value } as const)),
} as const);
const chance: ShapeOf<Chance> = {
  kinds: { certain: { kind: code }, chance: { kind: code, each: range, any: value } },
};
const icon: ShapeOf<Icon> = fields({ sha256: code, tint: code });

const scale: ShapeOf<Scale> = fields({
  curve: code,
  attribute: code,
  skill: code,
  minimum: value,
});
const growth = fields({
  by: list(value),
  among: list(value),
  isInverse: value,
  least: value,
  most: value,
  round: code,
} as const);
const grows = fields({ scale, numbers: list(growth) } as const);

const itemLink = (link: Direction): ShapeOf<Link> => ({
  link,
  to: "item",
  fields: { name: ours, address: code },
});
const placeLink = (link: Direction): ShapeOf<PlaceLink> => ({
  link,
  to: "place",
  fields: { kind: code, name: ours, address: code },
});
const castLink = (link: Direction): ShapeOf<CastLink> => ({
  link,
  to: "cast",
  fields: { kind: code, name: ours, address: code },
});
const entrances = list({
  link: "liesIn",
  to: "place",
  fields: { place: ours, address: code, spot },
} as const);
const place: ShapeOf<Place> = {
  link: "liesIn",
  to: "place",
  fields: { name: ours, address: code, region: ours, entrances },
};
const told = {
  kind: text("condition"),
  text: ours,
  short: ours,
  items: list(itemLink("needs")),
  factions: list(ours),
  quests: list(text("quest")),
  people: list(ours),
} as const;
const moment = {
  ...told,
  moment: fields({ relation: code, clause: ours, secret } as const),
  during: text("quest"),
} as const;
const taking = {
  isInPockets: value,
  isInPocketsUnworn: value,
  isWorn: value,
  who: ours,
  also: ours,
} as const;
const condition: ShapeOf<Condition> = {
  kinds: {
    locked: {
      ...told,
      of: code,
      where: ours,
      opens: ours,
      level: term,
      isByHours: value,
      isCrime: value,
    },
    way: told,
    itself: told,
    theft: told,
    take: { ...told, ...taking },
    kill: { ...told, ...taking },
    given: told,
    bounty: told,
    quest: moment,
    needs: {
      ...told,
      ask: fields({ form: code, words: ours, isEither: value } as const),
      until: text("quest"),
    },
    later: moment,
    reward: { ...told, when: code },
    appears: { ...told, hours: term, share: term },
    respawn: told,
    regrows: told,
    stock: told,
    display: told,
    away: { ...told, is: code, from: value, to: value },
    skill: { ...told, isMet: value },
    learn: { ...told, how: ours },
  },
};
const recipe: ShapeOf<RecipeFacts> = fields({
  name: ours,
  craft: term,
  skill: term,
  products: list(
    fields({ item: itemLink("gives"), skill: fields({ from: value, to: value }) } as const),
  ),
  ingredients: list(fields({ count: value, name: ours, items: list(itemLink("needs")) } as const)),
});
const placeRow = {
  name: ours,
  where: ours,
  count: value,
  spots: list(spot),
  conditions: list(condition),
};
const resident = fields({
  ...placeRow,
  page: castLink("holds"),
  attacks: value,
  most: value,
  level: range,
  chance,
  forms: list(ours),
});
const passage = fields({ door: ours, conditions: list(condition) });
const find = fields({
  item: itemLink("gives"),
  version: ours,
  type: term,
  value,
  kind: code,
  from: ours,
  where: ours,
  count: value,
  amount: range,
  chance,
  spots: list(spot),
  conditions: list(condition),
  more: value,
  reasons: list(fields({ kind: code, text: ours, short: ours } as const)),
} as const);

const source: ShapeOf<Source> = fields({
  kind: code,
  from: ours,
  page: castLink("from"),
  place,
  spots: list(spot),
  count: value,
  amount: range,
  chance,
  price: value,
  conditions: list(condition),
  recipe,
} as const);
const applied = list(fields({ effect: term, level: value, seconds: value } as const));
const left = list(fields({ effect: term, level: value, seconds: value, helps: value } as const));

const way = fields({
  text: ours,
  version: ours,
  kind: code,
  page: castLink("from"),
  place: placeLink("liesIn"),
  price: value,
  chance,
  condition,
} as const);

export const ITEM_FIELDS: FieldsOf<ItemDocument> = {
  kind: code,
  address: code,
  name: ours,
  addition: ours,
  alsoCalled: list(ours),
  type: term,
  icon,
  easiest: way,
  versions: list(
    fields({
      name: ours,
      label: ours,
      icon,
      facts: fields({
        description: game,
        slot: term,
        twoHanded: value,
        value,
        weight: value,
        damage: value,
        shot: fields({ arrow: itemLink("concerns"), damage: value } as const),
        attackSeconds: value,
        hardlyHits: value,
        heavyAttackDamage: value,
        scale,
        magicScale: scale,
        addsToBow: value,
        physicalArmor: value,
        magicArmor: value,
        addedMana: value,
        manaCost: value,
        cooldown: value,
        attribute: term,
        skill: fields({ name: term, minimum: value, isRequired: value } as const),
        details: list(fields({ label: term, value: ours, note: ours, remark: ours } as const)),
        effects: list(fields({ when: game, from: term, text: game, grows } as const)),
        bonuses: list(
          fields({ stat: code, points: growth, scale, seconds: value, isInRain: value } as const),
        ),
        applies: applied,
        enchantments: list(term),
        questItem: value,
        illegal: value,
        book: fields({
          pages: list(game),
          pictureSha256: code,
          raises: fields({ name: term, by: value } as const),
        } as const),
        teaches: recipe,
        spells: list({
          link: "casts",
          to: "spell",
          fields: { name: ours, address: code },
        } satisfies ShapeOf<SpellLink>),
      } as const),
      sources: list(source),
      dealers: list(castLink("soldTo")),
    } as const),
  ),
  uses: fields({
    ingredientOf: list(fields({ recipe: itemLink("usedFor"), count: value, as: term } as const)),
    opens: list(
      fields({
        name: ours,
        owners: list(castLink("ownedBy")),
        place,
        spot,
      } as const),
    ),
    quests: list(fields({ quest: text("quest"), text: ours, people: list(ours) } as const)),
  } as const),
  obtainable: value,
  whyNot: ours,
  onlyInFiles: value,
};

const guideText: ShapeOf<GuideText> = fields({
  mark: written,
  text: written,
  links: list(
    fields({
      text: written,
      item: itemLink("needs"),
      place: placeLink("liesIn"),
      cast: castLink("involves"),
      spell: { link: "involves", to: "spell", fields: { name: ours, address: code } },
      quest: { link: "dependsOn", to: "quest", fields: { name: text("quest"), address: code } },
      achievement: { link: "leadsTo", to: "achievement", fields: { name: written, address: code } },
      faction: { link: "concerns", to: "faction", fields: { name: text("term"), address: code } },
      version: ours,
    } as const),
  ),
} as const);

export const PLACE_FIELDS: FieldsOf<PlaceDocument> = {
  kind: code,
  address: code,
  name: ours,
  addition: ours,
  type: term,
  isDungeon: value,
  enemies: fields({ all: range, most: range } as const),
  opening: ours,
  whereabouts: ours,
  about: list(guideText),
  spoilers: list(fields({ title: written, texts: list(guideText) } as const)),
  region: placeLink("liesIn"),
  centre: spot,
  places: list(placeLink("holds")),
  access: ours,
  ways: list(
    fields({
      to: placeLink("leadsTo"),
      where: ours,
      here: spot,
      there: spot,
      out: passage,
      in: passage,
      oneWay: ours,
    } as const),
  ),
  rides: list(
    fields({
      from: placeLink("leadsTo"),
      to: placeLink("leadsTo"),
      who: ours,
      page: castLink("from"),
      spot,
      price: value,
      arrival: placeLink("leadsTo"),
      conditions: list(condition),
      refusal: ours,
    } as const),
  ),
  doors: list(fields(placeRow)),
  people: list(resident),
  creatures: list(resident),
  quests: list(
    fields({
      quest: text("quest"),
      from: ours,
      page: castLink("from"),
      where: ours,
      spots: list(spot),
      conditions: list(condition),
    } as const),
  ),
  shops: list(
    fields({
      merchant: ours,
      page: castLink("from"),
      where: ours,
      spots: list(spot),
      sells: list(term),
      conditions: list(condition),
    } as const),
  ),
  finds: list(find),
  plants: list(find),
  containers: list(fields(placeRow)),
  vines: list(fields({ name: ours, text: ours, spots: list(spot) } as const)),
  sparks: list(fields({ name: ours, text: ours, spots: list(spot) } as const)),
  nothing: ours,
};

export const CLOSED_FIELDS: FieldsOf<ClosedPlaceDocument> = {
  name: written,
  address: code,
  opening: written,
  beside: code,
};

export const INDEX_FIELDS: FieldsOf<PlacesDocument> = {
  outdoors: list({
    link: "holds",
    to: "place",
    fields: {
      name: ours,
      address: code,
      isRegion: value,
      region: ours,
      centre: spot,
    },
  } as const),
  interiors: list({
    link: "holds",
    to: "place",
    fields: { name: ours, address: code, entrances },
  } as const),
};

const habitat: ShapeOf<Habitat> = fields({
  place: placeLink("liesIn"),
  spots: list(spot),
  count: value,
  most: value,
  level: range,
  forms: list(ours),
  chance,
  conditions: list(condition),
} as const);
const form: ShapeOf<Form> = fields({
  label: ours,
  name: ours,
  level: value,
  health: value,
  physicalArmor: value,
  magicArmor: value,
  experience: value,
  attacks: list(
    fields({
      kind: term,
      damage: value,
      damageType: term,
      isMagic: value,
      hits: range,
      shots: list(
        fields({ volley: value, volleys: value, isAround: value, eachHurts: value } as const),
      ),
      range: value,
      block: term,
      canParry: value,
      pierceChance: value,
      stunChance: value,
      applies: left,
    } as const),
  ),
  resistances: list(fields({ against: ours, share: value } as const)),
  effects: list(term),
} as const);
const castItem = {
  item: itemLink("gives"),
  version: ours,
  type: term,
  value,
  amount: range,
  chance,
  price: value,
  conditions: list(condition),
} as const;
const castItems = list<ShapeOf<CastItem>>(fields(castItem));
const someone = {
  address: code,
  name: ours,
  places: list(habitat),
  forms: list(form),
};

/** A talk. What a player says next leads to further replies, so these hold themselves. */
function beatsWith(said: ShapeOf<string>): { readonly list: ShapeOf<Beat> } {
  const cases: { readonly list: ShapeOf<TalkCase> } = list(
    fields({
      when: ours,
      get beats() {
        return beats;
      },
    } as const),
  );
  const beats: { readonly list: ShapeOf<Beat> } = {
    list: {
      kinds: {
        says: { kind: code, lines: linesWith(said) },
        effects: {
          kind: code,
          effects: list(
            fields({ text: ours, item: itemLink("gives"), quest: text("quest") } as const),
          ),
        },
        replies: {
          kind: code,
          replies: list(
            fields({
              asks: asksWith(said),
              get beats() {
                return beats;
              },
            } as const),
          ),
        },
        cases: { kind: code, cases },
        chance: { kind: code, cases },
        asked: { kind: code, ask: said },
      },
    },
  };
  return beats;
}
const linesWith = (said: ShapeOf<string>) =>
  list(fields({ speaker: ours, parts: list(fields({ text: said, isAct: value } as const)) } as const)); // prettier-ignore
const asksWith = (said: ShapeOf<string>) =>
  list(fields({ text: said, needs: list(ours) } as const));
const [talkLines, talkAsks, talkBeats] = [linesWith(spoken), asksWith(spoken), beatsWith(spoken)];
/** What a quest changes waits for a press, so it can say how the quest went. */
const laterBeats = beatsWith(game);

const day = fields({
  parts: list(
    fields({
      from: value,
      to: value,
      act: code,
      doing: term,
      isAtHome: value,
      place: placeLink("liesIn"),
      spot,
      ground: reach,
      round: list(spot),
    } as const),
  ),
} as const);
export const PERSON_FIELDS: FieldsOf<PersonDocument> = {
  kind: code,
  ...someone,
  opening: fields({
    first: ours,
    others: list(ours),
    place: placeLink("liesIn"),
    quests: list(text("quest")),
    tells: list(ours),
  } as const),
  race: term,
  gender: term,
  age: term,
  groups: list(term),
  sells: castItems,
  priceChanges: list(fields({ text: ours, quest: text("quest") } as const)),
  buys: fields({ money: value, share: value, otherShare: value, takesStolen: value } as const),
  gives: castItems,
  takes: list(fields({ item: itemLink("needs"), count: value, quest: text("quest") } as const)),
  teaches: list(
    fields({ skill: term, price: value, upTo: value, conditions: list(condition) } as const),
  ),
  services: list(
    fields({
      kind: code,
      price: value,
      free: fields({
        quests: list(fields({ name: text("quest"), isAnyEnd: value } as const)),
      } as const),
      from: term,
      upTo: term,
    } as const),
  ),
  rides: list(
    fields({
      to: placeLink("leadsTo"),
      price: value,
      arrival: placeLink("leadsTo"),
      conditions: list(condition),
      refusal: ours,
    } as const),
  ),
  quests: list(fields({ quest: text("quest"), conditions: list(condition) } as const)),
  fight: fields({ level: range, health: range, hit: value } as const),
  canBePickpocketed: value,
  carries: castItems,
  losses: list(fields({ quest: text("quest"), stages: list(code) } as const)),
  voice: game,
  talks: list(
    fields({
      who: ours,
      first: talkBeats,
      others: list(fields({ when: ours, lines: talkLines } as const)),
      topics: list(fields({ asks: talkAsks, after: spoken, beats: talkBeats } as const)),
      quests: list(
        fields({
          quest: text("quest"),
          answers: list(fields({ ask: game, when: ours, beats: laterBeats } as const)),
        } as const),
      ),
    } as const),
  ),
  takesBounty: value,
  day,
  days: list(fields({ who: ours, day } as const)),
  home: fields({
    ground: reach,
    others: list(fields({ name: ours, called: ours } as const)),
    empty: list(fields({ from: value, to: value } as const)),
  } as const),
  closed: list(fields({ from: value, to: value } as const)),
};

export const CREATURE_FIELDS: FieldsOf<CreatureDocument> = {
  kind: code,
  ...someone,
  opening: ours,
  notes: fields({ texts: list(game), kills: value, others: list(castLink("concerns")) } as const),
  isPlaced: value,
  boss: value,
  armor: ours,
  armorAt: list(fields({ forms: list(ours), armor: ours } as const)),
  drops: list(fields({ ...castItem, isSure: value, carriers: value } as const)),
  dropsAt: list(
    fields({
      place: placeLink("liesIn"),
      count: value,
      drops: list(fields({ ...castItem, isSure: value, carriers: value } as const)),
    } as const),
  ),
  rest: fields({ does: code, wakes: value, sees: value } as const),
};

export const SPELL_FIELDS: FieldsOf<SpellDocument> = {
  kind: code,
  address: code,
  name: ours,
  addition: ours,
  icon,
  skill: term,
  strength: ours,
  castings: list(
    fields({
      item: itemLink("castBy"),
      version: ours,
      type: term,
      slot: term,
      effects: list(fields({ text: game, grows } as const)),
      manaCost: value,
      cooldown: value,
      minimumSkill: value,
      source,
      way,
      summons: fields({
        count: value,
        page: castLink("calls"),
        scale,
        forms: list(
          fields({ from: value, level: value, health: value, hardestHit: value } as const),
        ),
      } as const),
    } as const),
  ),
  obtainable: value,
  onlyInFiles: value,
};

const serviceFact = { kind: code, who: ours, service: code, isLost: value } as const;
const questNote: ShapeOf<QuestNote> = fields({
  text: ours,
  quest: {
    link: "dependsOn",
    to: "quest",
    fields: { name: text("quest"), address: code },
  } satisfies ShapeOf<QuestLink>,
  pages: list(castLink("involves")),
  about: {
    kinds: {
      service: serviceFact,
      prices: { kind: code, whose: list(ours), way: code },
      kept: { kind: code, services: list(fields(serviceFact)) },
      fight: { kind: code, who: ours },
      silence: { kind: code, who: ours },
      death: { kind: code, whose: list(ours) },
      first: { kind: code, does: code, isForSome: value },
    },
  } satisfies ShapeOf<NoteFact>,
} as const);
const questReward: ShapeOf<QuestReward> = fields({
  text: ours,
  item: itemLink("gives"),
  standing: fields({ faction: term, by: value } as const),
} as const);
const questPeople = list(
  fields({ name: ours, page: castLink("involves"), count: value, part: code } as const),
);
const questDeeds = list(
  fields({
    kind: code,
    before: list(game),
    label: game,
    then: list(game),
    place: placeLink("liesIn"),
    conditions: list(condition),
    pages: list(castLink("involves")),
  } as const),
);
const questOptions: ShapeOf<readonly QuestOption[]> = list(
  fields({
    ways: questDeeds,
    ends: value,
    fails: value,
    note: ours,
    counted: fields({
      title: game,
      way: list(game),
      rule: ours,
      replies: list(fields({ text: game, conditions: list(condition), isDouble: value } as const)),
    } as const),
    answer: game,
    outcome: list(questNote),
    changes: list(questNote),
    journal: list(game),
    get steps(): ShapeOf<readonly QuestStep[]> {
      return list(questStep);
    },
    rewards: list(questReward),
  } as const),
);
/** A step holds the steps that only one of its choices leads to, so its shape holds itself. */
const questStep: ShapeOf<QuestStep> = {
  fields: {
    title: game,
    optional: value,
    journal: list(game),
    people: questPeople,
    items: list(
      fields({
        item: itemLink("needs"),
        count: value,
        way: ours,
        from: list(castLink("involves")),
      } as const),
    ),
    place: placeLink("liesIn"),
    spots: list(spot),
    conditions: list(condition),
    choice: fields({
      options: questOptions,
    } as const),
    get instead(): ShapeOf<readonly QuestStep[]> {
      return list(questStep);
    },
    get anyOf(): ShapeOf<readonly QuestStep[]> {
      return list(questStep);
    },
    note: ours,
    hints: list(questNote),
  },
};

const questFollow: ShapeOf<QuestFollow> = fields({
  quest: {
    link: "leadsTo",
    to: "quest",
    fields: { name: text("quest"), address: code },
  } satisfies ShapeOf<QuestLink>,
  when: ours,
} as const);

const guideFact: ShapeOf<GuideFact> = fields({ label: written, value: guideText } as const);
const guidePart: { readonly fields: FieldsOf<GuidePart> } = {
  fields: {
    title: guideText,
    isOptional: value,
    endings: list(code),
    below: code,
    isNumbered: value,
    texts: list(guideText),
    get parts(): ShapeOf<readonly GuidePart[]> {
      return list(guidePart);
    },
    picture: code,
    at: code,
    spots: list(spot),
    id: code,
    alt: written,
    path: list(fields({ x: value, y: value } as const)),
    get folds(): ShapeOf<readonly GuidePart[]> {
      return list(guidePart);
    },
    losesQuest: value,
    isBug: value,
    gets: list(code),
  },
};

const guide = fields({
  banner: code,
  roles: list(fields({ page: code, text: guideText, fight: guideText } as const)),
  intro: list(guideText),
  glance: list(guideFact),
  endings: list(fields({ id: code, name: written, facts: list(guideFact), services: list(fields(serviceFact)) } as const)), // prettier-ignore
  shared: list(guideText),
  changes: list(guideText),
  steps: list(guidePart),
  problems: list(guidePart),
} as const);

export const ACHIEVEMENT_FIELDS: FieldsOf<AchievementDocument> = {
  kind: code,
  address: code,
  name: written,
  key: code,
  texts: list(guideText),
  explained: list(code),
  group: code,
  isSecret: value,
  isMissable: value,
};
export const WRITTEN_FIELDS: FieldsOf<WrittenDocument> = { name: written, guide };
export const BUG_FIELDS: FieldsOf<BugDocument> = {
  id: code,
  title: written,
  text: list(guideText),
  secret: fields({ title: written, texts: list(guideText) } as const),
  help: list(guideText),
  how: list(guideText),
  cause: list(guideText),
  notes: list(fields({ page: code, text: written } as const)),
  picture: code,
  search: written,
  seen: code,
  fixed: code,
};
/** The groups in which the achievements stand. */
export const GROUPS_FIELDS = {
  groups: list(fields({ id: code, heading: written, texts: list(guideText) } as const)),
} as const;

export const QUEST_FIELDS: FieldsOf<QuestDocument> = {
  kind: code,
  address: code,
  name: text("quest"),
  opening: ours,
  about: game,
  starts: list(
    fields({
      name: ours,
      page: castLink("from"),
      place: placeLink("liesIn"),
      spots: list(spot),
      conditions: list(condition),
    } as const),
  ),
  needs: list(questNote),
  closes: list(questNote),
  early: questOptions,
  shortcuts: list(ours),
  steps: list(questStep),
  rewards: list(questReward),
  bargains: list(ours),
  leadsTo: list(questFollow),
  blocks: list(questFollow),
  changes: list(questNote),
  afterwards: list(
    fields({
      people: questPeople,
      place: placeLink("liesIn"),
      spots: list(spot),
      ways: questDeeds,
      after: list(game),
      rewards: list(questReward),
    } as const),
  ),
  ending: list(game),
  guide,
};

const effect: ShapeOf<StandingEffect> = fields({
  step: ours,
  isPersonal: value,
  text: ours,
  without: ours,
  only: ours,
  brief: ours,
  page: castLink("concerns"),
  item: itemLink("gives"),
  quests: list(text("quest")),
} as const);
const changed: ShapeOf<ChangedStanding> = fields({
  amounts: list(value),
  object: term,
  place: placeLink("liesIn"),
  note: ours,
  quest: text("quest"),
  page: castLink("concerns"),
  reply: game,
} as const);
const worn: ShapeOf<WornStanding> = fields({
  name: term,
  items: list(itemLink("concerns")),
  amount: value,
} as const);

export const FACTION_FIELDS: FieldsOf<FactionDocument> = {
  kind: code,
  address: code,
  name: ours,
  icon,
  about: list(
    fields({
      text: guideText,
      people: list(castLink("from")),
      books: list(itemLink("from")),
      isWord: value,
    } as const),
  ),
  home: placeLink("concerns"),
  gains: list(effect),
  losses: list(effect),
  raises: list(changed),
  lowers: list(changed),
  worn: list(worn),
  members: list(castLink("concerns")),
  traders: list(castLink("concerns")),
};

const group: ShapeOf<Group> = fields({ id: code, title: ours } as const);

export const WORD_FIELDS: FieldsOf<WordDocument> = {
  name: game,
  others: list(game),
  meanings: list(game),
  language: game,
  group,
  quotes: list(
    fields({
      text: game,
      people: list(castLink("from")),
      books: list(itemLink("from")),
    } as const),
  ),
};

const loreText: ShapeOf<LoreText> = fields({
  text: written,
  links: list(fields({ text: written, href: code } as const)),
} as const);
const lorePost: ShapeOf<LorePost> = fields({
  quote: game,
  href: code,
  title: game,
  site: term,
  date: term,
});
const loreSaid: FieldsOf<LoreSaidDocument> = {
  person: castLink("from"),
  book: itemLink("from"),
  quote: game,
  answer: fields({ talk: value, ask: spoken } as const),
};
const loreAnswers: FieldsOf<LoreAnswersDocument> = {
  exchanges: list(list(fields({ ...loreSaid, who: loreText, note: loreText } as const))),
  post: lorePost,
};
export const LORE_FIELDS: FieldsOf<LoreDocument> = {
  overview: fields({
    picture: code,
    intro: list(loreText),
    post: lorePost,
    powers: fields({
      title: written,
      text: loreText,
      post: lorePost,
      all: list(
        fields({
          name: written,
          href: code,
          rules: list(code),
          text: loreText,
          post: lorePost,
        } as const),
      ),
    } as const),
    history: fields({
      title: written,
      post: lorePost,
      lines: list(
        fields({
          title: written,
          events: list(fields({ name: written, when: written, picture: code, text: loreText } as const)), // prettier-ignore
        } as const),
      ),
    } as const),
    subjects: fields({
      title: written,
      all: list(fields({ name: written, href: code, line: written } as const)),
    } as const),
  } as const),
  description: written,
  groups: list(fields({ title: written, questions: list(code) } as const)),
  books: list(fields({ text: written, books: list(itemLink("concerns")) } as const)),
  questions: list({
    anchor: true,
    fields: {
      address: code,
      title: written,
      intro: loreText,
      description: written,
      // Words such as "canon", which no reader sees.
      search: code,
      picture: code,
      focus: value,
      pages: list(code),
      ...loreAnswers,
      spoilers: list(fields({ title: written, quest: text("quest"), ...loreAnswers } as const)),
      next: list(code),
    },
  } as const),
  pages: list(
    fields({
      page: code,
      head: fields({
        title: written,
        intro: loreText,
        search: code,
        picture: code,
        focus: value,
        pages: list(code),
      } as const),
      sections: list(
        fields({
          title: written,
          blocks: list(fields({ text: loreText, said: fields(loreSaid), post: lorePost } as const)),
        } as const),
      ),
      books: list(fields({ book: itemLink("concerns"), line: written } as const)),
    } as const),
  ),
};

export const ENCHANTMENT_FIELDS: FieldsOf<EnchantmentDocument> = {
  name: game,
  when: term,
  called: list(game),
  icon,
  group,
};

export const STANDINGS_FIELDS: FieldsOf<StandingsDocument> = {
  steps: list(
    fields({ name: ours, from: value, edge: value, prices: value, pricesAtEnd: value } as const),
  ),
  worn: list(worn),
};

const rewardNeed: ShapeOf<RewardNeed> = fields({
  text: ours,
  stats: list(fields({ words: ours, stat: code } as const)),
} as const);
const reward: ShapeOf<Reward> = fields({
  kind: code,
  text: ours,
  item: itemLink("gives"),
  from: ours,
  reply: game,
  experience: range,
  page: castLink("from"),
  places: list(placeLink("liesIn")),
  quest: text("quest"),
  spot,
  also: list(rewardNeed),
  instead: list(rewardNeed),
} as const);
const rewards = list(reward);

export const STATE_FIELDS: FieldsOf<StateDocument> = {
  name: term,
  icon,
  ends: list(term),
};

export const CREATION_FIELDS: FieldsOf<CreationDocument> = {
  picks: value,
  majorSkills: value,
  attributeBase: value,
  attributePoints: value,
  traits: list({
    anchor: true,
    fields: {
      name: term,
      address: code,
      description: game,
      icon,
      needs: fields({ stat: code, points: value } as const),
      rewards,
    },
  } as const),
  races: list({
    anchor: true,
    fields: {
      name: term,
      called: list(term),
      address: code,
      description: game,
      skills: list(fields({ stat: code, points: value } as const)),
      rewards,
    },
  } as const),
  levelPoints: list(
    fields({
      isAttribute: value,
      first: value,
      each: value,
      points: value,
      most: fields({ skill: value, major: value } as const),
    } as const),
  ),
  openings: list(fields({ stat: code, points: value, rewards } as const)),
  lasting: list(
    fields({
      stat: code,
      points: value,
      quest: text("quest"),
      from: ours,
      reply: game,
      places: list(
        fields({
          place: placeLink("liesIn"),
          needs: fields({ stat: code, points: value } as const),
        } as const),
      ),
      also: ours,
    } as const),
  ),
};

const curve: ShapeOf<Curve> = fields({
  attribute: list(value),
  skill: list(value),
  tooLow: value,
});
const mixed = {
  skill: code,
  attribute: code,
  add: value,
  perSkill: value,
  perAttribute: value,
  share: value,
} as const;
const chanceAt = fields({ skill: value, chance: value } as const);

export const CHARACTER_FIELDS: FieldsOf<CharacterDocument> = {
  stats: list({
    anchor: true,
    fields: {
      id: code,
      name: term,
      address: code,
      isAttribute: value,
      icon,
      start: value,
      startAsMajor: value,
      from: list(fields({ attribute: code, share: value } as const)),
      most: value,
    },
  } as const),
  curves: each(curve),
  derived: list(
    fields({
      name: term,
      attributes: list(code),
      add: value,
      perLevel: value,
      share: value,
      each: value,
      round: code,
    } as const),
  ),
  locks: fields({
    skill: code,
    attribute: code,
    most: value,
    levels: list(
      fields({ name: term, from: chanceAt, to: chanceAt, below: value, helped: value } as const),
    ),
    step: value,
    hidden: value,
  } as const),
  pockets: fields({
    skill: code,
    attribute: code,
    add: value,
    target: list(value),
    weight: list(value),
    value: list(value),
    bySkill: list(value),
    byAttribute: list(value),
  } as const),
  trade: fields({
    ...mixed,
    asks: value,
    pays: value,
    paysOther: value,
    opinion: fields({
      perCharisma: value,
      neutral: value,
      better: value,
      worse: value,
      least: value,
      most: value,
    } as const),
  } as const),
  movement: list(fields({ ...mixed, name: term } as const)),
  beginning: fields({ add: value, each: value, major: value } as const),
  most: fields({ level: value, skill: value } as const),
};

export const RULES_FIELDS: FieldsOf<RulesDocument> = {
  headshot: value,
  bounties: fields({
    theftTimes: value,
    theftLeast: value,
    lock: value,
    assault: value,
    kill: value,
  } as const),
  guards: fields({ stopAt: value, bountyForDay: value } as const),
  fullAlchemy: value,
  belowSkill: fields({ item: value, enchantments: value } as const),
  broken: fields({ item: value, enchantments: value } as const),
  levels: list(fields({ level: value, xp: value } as const)),
  moving: fields({
    runSpeed: value,
    crouchSpeed: value,
    heavyArmorSpeed: value,
    jumpStamina: value,
    dodgeStamina: value,
    refill: fields({ from: value, to: value } as const),
    fall: fields({ free: value, least: value, eachMeter: value } as const),
    breath: fields({ seconds: value, eachEndurance: value, damage: value } as const),
  } as const),
  saving: fields({ minutes: value, kept: value, enemies: value } as const),
  difficulties: list(fields({ name: term, dealt: value, taken: value } as const)),
  resting: fields({
    supplies: itemLink("needs"),
    day: value,
    rested: fields({ xp: value, minutes: value } as const),
  } as const),
  growth: fields({
    lastLevel: value,
    attribute: fields({ start: value, most: value } as const),
    majorSkill: value,
  } as const),
  blocking: fields({
    damage: value,
    parrySeconds: value,
    parryStuns: value,
    above: value,
    chance: value,
    club: value,
  } as const),
  stagger: fields({ health: value, seconds: value } as const),
  armor: fields({
    least: value,
    ratings: list(value),
    hits: list(fields({ hit: value, left: list(value) } as const)),
  } as const),
  weapons: list(
    fields({
      name: term,
      speed: value,
      seconds: value,
      heavy: value,
      critical: fields({ chance: value, times: value } as const),
      stealth: value,
      bleeds: value,
      stuns: value,
      stamina: fields({ attack: value, heavy: value, block: value } as const),
      chargeSpeed: value,
    } as const),
  ),
  running: fields({ light: value, heavy: value, pause: value, emptyPause: value } as const),
  overburdened: value,
  dirty: value,
  journal: list(fields({ kills: value, names: list(term) } as const)),
  heavyAttacks: fields({
    dash: fields({ dagger: value, katana: value } as const),
    slam: fields({ metres: value, share: value } as const),
  } as const),
  onStunned: range,
  shots: list(fields({ name: term, stamina: value } as const)),
  hearing: fields({
    steps: list(fields({ stealth: value, crouched: value, usual: value, running: value } as const)),
    silentFrom: value,
    inside: value,
    hidden: value,
  } as const),
  sight: fields({
    day: value,
    night: value,
    angle: value,
    near: fields({ angle: value, metres: value } as const),
  } as const),
  night: fields({
    from: value,
    to: value,
    torch: fields({ item: itemLink("needs"), metres: value } as const),
    eyes: list(itemLink("needs")),
  } as const),
  crime: fields({
    refusal: value,
    attackAt: value,
    keeps: list(placeLink("liesIn")),
  } as const),
  offences: fields({
    failedCheck: value,
    kill: value,
    hit: value,
    hitForGood: value,
    theft: fields({ least: value, most: value } as const),
    theftForGood: value,
  } as const),
  lockpick: itemLink("needs"),
  repair: fields({
    cost: value,
    kit: itemLink("needs"),
    uses: value,
    points: value,
    share: value,
  } as const),
  merchants: fields({ goods: value, money: value } as const),
  brewing: fields({
    stations: list(
      fields({
        craft: code,
        name: term,
        place: placeLink("liesIn"),
        spot,
      } as const),
    ),
    carried: list(fields({ craft: code, item: itemLink("needs") } as const)),
    known: list(fields({ craft: code, item: itemLink("gives") } as const)),
  } as const),
};

const extent = { west: value, east: value, south: value, north: value } as const;
export const MAP_FIELDS: FieldsOf<WorldMap> = {
  minZoom: value,
  maxZoom: value,
  tileSize: value,
  ...extent,
  tiles: list(code),
};
export const INTERIOR_FIELDS: ShapeOf<InteriorMap> = {
  link: "concerns",
  to: "place",
  fields: { address: code, ...extent, floors: list(value), spots: each(list(value)) },
};

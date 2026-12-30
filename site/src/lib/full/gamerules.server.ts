import type { ItemDocument, Link, PersonDocument, Version } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import type { Icon } from "../../../../contract/generated/snapshot.ts";
import { character } from "#lib/build.ts";
import { lockChance, textAt } from "../../../../pipeline/src/rules/scaling.ts";
import keys from "../assets/keys.svg?no-inline";
import { ruleEffects } from "../guide/ruleeffects.ts";
import { type RuleFacts, type RuleId, ruleTopics } from "../guide/rules.ts";
import type { Bar } from "./bars.ts";
import { benches, benchUrl } from "./benches.server.ts";
import { enchantmentsPath } from "./enchantments.ts";
import { castUrl, isSure, lookOf } from "./cast.server.ts";
import { basics, creation, itemAt, items, people, placeDocuments, spells, states, titleOf } from "./documents.server.ts"; // prettier-ignore
import { withIcons } from "./effects.server.ts";
import { factionList } from "./factions.server.ts";
import { itemUrl } from "./itemlinks.server.ts";
import { kindsWith, listUrl } from "./kinds.ts";
import { joined, linked, type Named, type Piece } from "./links.ts";
import { conditionText, peopleNamed } from "./named.server.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { placePath } from "./placelinks.ts";
import { sure } from "./rules.server.ts";
import { servicesOf } from "./services.server.ts";
import { isUnconfirmed, levelsOf, money } from "./sources.ts";
import { ruleUrl } from "./statlinks.ts";
import type { TableRow } from "./table.ts";
import { type Emblem, shownTopics } from "./topics.server.ts";
import { and, atPlace } from "./words.ts";

// The page "Game Mechanics" of the full game. `mechanics.server.ts` builds that of the Demo.

if (!("growth" in basics)) throw new Error("basics.json holds the rules of the Demo");
const n = basics;
/** The page of an item that the rules name. */
const itemOf = ({ name, address }: Link) => itemAt(sure(address, `where ${name} is described`));
const count = (value: number) => value.toLocaleString("en-US");
const statAt = (id: string) => sure(character.stats.find((stat) => stat.id === id), `what ${id} is`); // prettier-ignore
/** The one value that all of them share. */
function same(values: Iterable<string>, what: string): string {
  const [value, ...others] = new Set(values);
  if (others.length > 0) throw new Error(`the page has one number for ${what}, and they differ`);
  return sure(value, what);
}

const stealthOf = (isBow: boolean) =>
  same(
    [...items.values()].flatMap(({ versions }) =>
      versions.flatMap(
        ({ facts }) =>
        facts.damage !== null && (facts.shot !== null) === isBow ? facts.details.flatMap(({ label, value }) => (label === "Stealth attack" ? value.replace(/x .*/, "") : [])) : [], // prettier-ignore
      ),
    ),
    `an unnoticed attack ${isBow ? "with a bow" : "in melee"}`,
  );

/** Who always has a version of an item and asks the least for it. */
function offerOf({ sources }: Version): { price: number; sellers: string[] } | null {
  const offers = sources.filter((source) => source.kind === "shop" && source.chance.kind === "certain" && source.price !== null && !isUnconfirmed(source)); // prettier-ignore
  if (offers.length === 0) return null;
  const price = Math.min(...offers.map((source) => source.price!));
  const sellers = new Set(offers.flatMap((source) => (source.price === price ? (source.from ?? []) : []))); // prettier-ignore
  return { price, sellers: [...sellers] };
}
/** The same as words with links, such as `31 Diyuul from Hiamo or Hermit Yogek`. */
function offerText(version: Version): Piece[] {
  const offer = offerOf(version);
  if (!offer) return [];
  const found = peopleNamed(offer.sellers).slice(0, 3);
  // Of several people with one name nobody could say who it is.
  const names = found.length > 0 ? found.map(({ name }) => name) : offer.sellers.slice(0, 1);
  return linked(`${count(offer.price)} ${money} from ${and(names, "or")}`, found);
}
const sentences = (...parts: readonly (readonly Piece[])[]): Piece[] =>
  parts.filter((part) => part.length > 0).flatMap((part, at) => (at === 0 ? part : [{ text: ". " }, ...part])); // prettier-ignore

const HEALS = /^Restores [\d,.]+ Health over (\d+) seconds?\.$/;
/** Everything that does nothing but heal whoever eats or drinks it. */
const remedies = [...items.values()].flatMap((item) =>
  item.versions.flatMap((version) => {
    const [effect, ...others] = version.facts.effects;
    const seconds = effect && HEALS.exec(effect.text)?.[1];
    return seconds && others.length === 0 && /^On (?:Drink|Consume)$/.test(effect.when ?? "")
      ? [{ item, version, effect, seconds: Number(seconds) }]
      : [];
  }),
);
type Remedy = (typeof remedies)[number];
const amountOf = ({ effect }: Remedy) => Number(/[\d,.]+/.exec(textAt(effect, () => ({ times: 1, plus: 0 })))![0]); // prettier-ignore
const isPotion = ({ effect }: Remedy) => effect.grows !== null;
/** Of the food, what a new character can cook, and the two strongest kinds, each by the one that is found most often. */
function foods(): Remedy[] {
  const known = new Set(n.brewing.known.map(({ item }) => item.name));
  const food = remedies.filter((remedy) => !isPotion(remedy));
  const often = Map.groupBy(food.filter(({ version }) => version.sources.length > 0), amountOf); // prettier-ignore
  const strongest = [...often]
    .toSorted(([a], [b]) => b - a)
    .slice(0, 2)
    .map(([, all]) => all.toSorted((a, b) => b.version.sources.length - a.version.sources.length)[0]!); // prettier-ignore
  return [...new Set([...strongest, ...food.filter(({ version }) => known.has(version.name))])];
}
const faceOf = (person: PersonDocument) =>
  figureOf("person", photosOf("person", person.address).cutout) ?? "";
const homeOf = ({ places }: PersonDocument): Named[] => {
  const at = places.find(isSure)?.place;
  const place = at && placeDocuments.get(at.address);
  return place ? [{ name: titleOf(place), href: placePath(at) }] : [];
};
/** Everyone who does something for a player, with their place and the price. */
const helpers = (kind: "heal" | "bed" | "repair") =>
  [...people.values()].flatMap((person) =>
    person.services
      .filter((service) => service.kind === kind && service.price)
      .map((service) => ({
        person,
        price: service.price!,
        home: sure(homeOf(person)[0], `where ${person.name} is`),
        terms: servicesOf(person).find(({ price }) => price === count(service.price!))?.terms ?? [],
      })),
  );
const linkOfItem = (name: string, item: ItemDocument): Named => ({ name, href: itemUrl(item)! });

/** What brings health back: the potions, some food, the healers and what a player needs to rest. */
function cures(): (Omit<Bar, "share" | "value"> & {
  amount: number | null;
  grows: Remedy["effect"] | null;
})[] {
  // prettier-ignore
  const potions = remedies.filter(isPotion);
  sure(potions[0] && foods()[0], "what heals a player");
  const supplies = itemOf(n.resting.supplies);
  return [
    ...[...potions, ...foods()].map((remedy) => {
      const { item, version, effect, seconds } = remedy;
      return {
        name: version.name,
        href: itemUrl({ name: version.name, address: item.address }),
        look: lookOf(item.address) ?? "",
        line: sentences(
          [{ text: `Over ${seconds} ${seconds === 1 ? "second" : "seconds"}` }],
          offerText(version),
        ),
        amount: amountOf(remedy),
        grows: isPotion(remedy) ? effect : null,
      };
    }),
    {
      name: supplies.name,
      href: itemUrl(supplies),
      look: lookOf(supplies.address) ?? "",
      line: sentences([{ text: "While you rest" }], offerText(supplies.versions[0]!)),
      amount: null,
      grows: null,
    },
    ...helpers("heal").map(({ person, price, home, terms }) => ({
      name: person.name,
      href: castUrl(person),
      look: faceOf(person),
      line: [...linked(`${count(price)} ${money} in ${home.name}`, [home]), ...terms.flatMap((term) => [{ text: ". " }, ...ended(term)])], // prettier-ignore
      amount: null,
      grows: null,
    })),
  ];
}
/** Without the period of the last piece. */
const ended = (pieces: readonly Piece[]): Piece[] =>
  pieces.map((piece, at) => (at === pieces.length - 1 ? { ...piece, text: piece.text.replace(/\.$/, "") } : piece)); // prettier-ignore

const slug = (text: string) => text.toLowerCase().replaceAll(/[^a-z\d]+/g, "-");
const row = (name: string, cells: TableRow["cells"], more: Partial<TableRow> = {}): TableRow => ({ id: `row-${slug(name)}`, name, cells, ...more }); // prettier-ignore

function movingTables() {
  const { moving } = n;
  return [
    {
      title: "Movement",
      columns: [{ label: "Stamina" }, { label: "Speed" }],
      groups: [
        {
          id: "ways-to-move",
          rows: [
            row("Walk", ["None", "100%"]),
            row("Run", ["None", `${moving.runSpeed}%`]),
            row("Crouch", ["None", `${moving.crouchSpeed}%`]),
            row("Jump", ["None", ""]),
            row("Dodge", [`${moving.dodgeStamina}`, ""]),
          ],
        },
      ],
    },
    {
      title: "What slows you down",
      columns: [{ label: "Speed" }],
      groups: [
        {
          id: "slower",
          rows: [
            row("Heavy armor", [`${moving.heavyArmorSpeed}%`], { line: "One piece or more" }),
            row("Overburdened", [`${n.overburdened}%`], { line: "When you carry more than your limit" }), // prettier-ignore
          ],
        },
      ],
    },
  ];
}
const weaponTable = () => ({
  title: "Weapon",
  columns: [
    { label: "Heavy attack" },
    { label: "Critical hits" },
    { label: "Bleeding" },
    { label: "Stun" },
    { label: "Stamina" },
  ],
  groups: [
    {
      id: "weapon-kinds",
      rows: n.weapons.map(({ name, heavy, critical, bleeds, stuns, stamina, chargeSpeed }) => ({
        id: slug(`${name}s`),
        name,
        cells: [
          { text: `${heavy}x`, note: `${chargeSpeed}% speed` },
          { text: `${critical.chance}%`, note: `${critical.times}x damage` },
          bleeds > 0 ? `${bleeds}%` : "Never",
          stuns > 0 ? `${stuns}%` : "Never",
          { text: `${stamina.attack}`, note: `heavy ${stamina.heavy}` },
        ],
      })),
    },
  ],
});
const armorTable = () => ({
  title: "Damage of a hit",
  columns: n.armor.ratings.map((rating) => ({ label: `Armor ${rating}` })),
  groups: [
    {
      id: "hits",
      rows: n.armor.hits.map(({ hit, left }) => row(`${hit}`, left.map(String))),
    },
  ],
});
/** Who rents a bed. */
const bedTable = () => ({
  title: "Rented bed",
  columns: [{ label: money }],
  groups: [
    {
      id: "beds",
      rows: helpers("bed").map(({ person, price, home, terms }) =>
        row(person.name, [count(price)], {
          id: `bed-${person.address}`,
          href: castUrl(person),
          look: faceOf(person),
          line: sentences(linked(`In ${home.name}`, [home]), ...terms.map(ended)),
        }),
      ),
    },
  ],
});
function repairTable() {
  const { kit, uses, points, share } = n.repair;
  const item = itemOf(kit);
  return {
    title: "Repair",
    columns: [{ label: "What it does", isText: true }],
    groups: [
      {
        id: "repairs",
        rows: [
          ...helpers("repair").map(({ person, price, home }) =>
            row(
              person.name,
              [`Repairs an item completely for ${price} ${money} per missing point`],
              {
                id: `repair-${person.address}`,
                href: castUrl(person),
                look: faceOf(person),
                line: linked(`In ${home.name}`, [home]),
              },
            ),
          ),
          row(
            kit.name,
            [
              `Repairs ${points} points and ${share}% of the item's durability with each of its ${uses} uses`,
            ],
            {
              // prettier-ignore
              href: itemUrl(item),
              look: lookOf(item.address) ?? "",
              line: offerText(item.versions[0]!),
            },
          ),
        ],
      },
    ],
  };
}
const spellTable = () => {
  const asked = [...items.values()].flatMap(({ type, versions }) => (type?.endsWith(" Slate") ? versions.map(({ facts }) => facts.skill?.minimum ?? 0) : [])); // prettier-ignore
  const skill = asked.length > 0 ? `${Math.min(...asked)} to ${Math.max(...asked)}` : "Every slate";
  return {
    title: "Item",
    columns: [
      { label: "How to cast", isText: true },
      { label: "Uses", isText: true },
      { label: "Needed skill" },
    ],
    groups: [
      {
        id: "casting",
        rows: [
          row("Stave", ["Equip it like a weapon. Each mouse button casts one of its two spells.", "As long as you have Mana", "None"]), // prettier-ignore
          row("Scroll", ["Put it on a quickslot and press its number.", "Once", "None"]),
          row("Slate", ["Put it on a quickslot and press its number.", "As long as you have Mana", skill]), // prettier-ignore
        ],
      },
    ],
  };
};
const hearing = () =>
  n.hearing.map(({ isCrouched, stealth, share }) => ({
    name: `${isCrouched ? "Crouched" : "Walking upright"}, ${statAt("stealth").name} ${stealth}`,
    share: share / 100,
    value: `${share}%`,
  }));

/** Where a player can brew and cook, one row for each place. */
const benchTable = () => ({
  title: "Place",
  columns: [{ label: "What you find there", isText: true }],
  groups: [
    {
      id: "benches",
      rows: [...Map.groupBy(benches, ({ place }) => place.address)].map(([, all]) => {
        const { name } = all[0]!.place;
        const there = all
          .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
          .flatMap((found, at): Piece[] => [
            ...(at === 0 ? [] : [{ text: ", " }]),
            {
              text: found.name,
              href: benchUrl(found),
            },
          ]);
        const asks = [...new Map(all.flatMap(({ conditions }) => conditions.map((one) => [one.text, one] as const))).values()]; // prettier-ignore
        return row(name, [{ text: there }], {
          href: placePath(all[0]!.place),
          ...(asks.length > 0 ? { line: sentences(...asks.map((one) => ended(conditionText(one, one.text)))) } : {}), // prettier-ignore
        });
      }),
    },
  ],
});
/** Who takes a player where. */
const rideTable = () => ({
  title: "Traveler",
  columns: [{ label: "Where they take you", isText: true }],
  groups: [
    {
      id: "rides",
      // From the pages of the places, because a traveler without a name of their own has no page. A ride stands on the
      // pages of both ends.
      rows: [
        ...Map.groupBy(
          [...placeDocuments.values()].flatMap((place) =>
            place.rides.filter(
              ({ from, unconfirmed }) => from.address === place.address && !unconfirmed,
            ),
          ),
          ({ who, from }) => `${who} ${from.address}`,
        ).values(),
      ].map((rides) => {
        // prettier-ignore
        const [{ who, page, from }] = rides as [(typeof rides)[number]];
        const start = sure(placeDocuments.get(from.address), `where ${who} waits`);
        const home = [{ name: titleOf(start), href: placePath(from) }];
        const asks = new Map(rides.flatMap(({ conditions }) => conditions.map((one) => [one.text, one] as const))); // prettier-ignore
        const to = rides.map(({ to: place, price, arrival }): Piece[] => [
          { text: place.name, href: placePath(place) },
          { text: ` for ${count(sure(price, `what ${who} asks for a ride`))} ${money}${arrival ? ", to a spot " : ""}` }, // prettier-ignore
          ...(arrival ? linked(atPlace(arrival.name), [{ name: atPlace(arrival.name).replace(/^in /, ""), href: placePath(arrival) }]) : []), // prettier-ignore
        ]);
        const person = people.get(page?.address ?? "");
        return row(who, [{ text: joined(to).concat({ text: "." }) }], {
          id: `ride-${person?.address ?? slug(`${who} ${from.address}`)}`,
          ...(person ? { href: castUrl(person), look: faceOf(person) } : { look: "" }),
          line: sentences(
            linked(home[0]!.name, home),
            ...[...asks.values()].map((one) => ended(conditionText(one, one.text))),
          ),
        });
      }),
    },
  ],
});

function facts(): RuleFacts {
  const points = (isAttribute: boolean) =>
    sure(creation.levelPoints.find((each) => each.isAttribute === isAttribute), "what a level brings"); // prettier-ignore
  const skills = points(false);
  const most = sure(skills.most, "how many points a skill can take");
  const start = creation.attributePoints;
  if (points(true).points !== 1) throw new Error("the page says that a level brings one attribute point, and it doesn't"); // prettier-ignore
  const easiest = sure(character.locks.levels[0], "a lock");
  const { attribute } = character.locks;
  const chance = lockChance(character.locks, easiest, easiest.from.skill, attribute === null ? 0 : statAt(attribute).start); // prettier-ignore
  const picks = sure(offerOf(itemOf(n.lockpick).versions[0]!), "who sells lockpicks");
  if (n.moving.jumpStamina !== 0) throw new Error("the page says that a jump costs no Stamina, and it does"); // prettier-ignore
  const fences = [...people.values()].filter(({ buys }) => buys?.takesStolen).map(({ name }) => name); // prettier-ignore
  return {
    ...n,
    stat: (id) => statAt(id).name,
    points: {
      attributes: start,
      // From level 3 on, every second level brings one.
      allAttributes: start + Math.floor((n.growth.lastLevel - 1) / 2),
      skills: skills.points,
      inOne: most.skill,
      inMajor: most.major,
    },
    trade: character.trade,
    fences: fences.length > 0 ? `Only ${and(fences)}` : "Few merchants",
    trainers: [...people.values()].flatMap(
      ({ name, teaches }) =>
      teaches.map(({ skill, price }) => `${name} trains ${skill}${price === null ? "" : ` for up to ${count(price)} ${money} per point`}`), // prettier-ignore
    ),
    lockpicks: { seller: picks.sellers[0]!, price: picks.price },
    lock: { shown: Math.round(chance.shown * 100), real: Math.round(chance.real * 100) },
    refusedAt: factionList([]).steps[0]!.name,
    hidden: { melee: stealthOf(false), bow: stealthOf(true) },
  };
}

/** The names that lead to a page, for all texts of this one. */
function links(said: RuleFacts): Record<string, string> {
  const linkOf = ({ name, href }: Named) => [name, href] as const;
  const { supplies } = n.resting;
  return Object.fromEntries([
    ...[...placeDocuments.values()].filter(({ type, addition }) => type === "Settlement" && !addition).map((place) => [place.name, placePath(place)] as const), // prettier-ignore
    ...peopleNamed([said.lockpicks.seller, ...[...people.values()].filter(({ buys, teaches }) => buys?.takesStolen || teaches.length > 0).map(({ name }) => name)]).map(linkOf), // prettier-ignore
    ...[supplies, ...n.brewing.known.map(({ item }) => item), ...n.brewing.carried.map(({ item }) => item)].map((item) => linkOf(linkOfItem(item.name, itemOf(item)))), // prettier-ignore
    ...[...spells.values()].filter(({ name }) => ["Mark", "Recall", "Levitation"].includes(name)).map(({ name, address }) => [name, `/spells/${address}`] as const), // prettier-ignore
    ["skill points", "/character"],
    ["traits", "/character#traits"],
    ["reputation", "/factions"],
    ...kindsWith([...items.values()].map(({ type }) => type))
      .filter(({ id }) => id === "recipes")
      .map((kind) => ["recipe", listUrl(kind)] as const),
    ["Overburdened", ruleUrl("overburdened")],
    ["list of enchantments", enchantmentsPath],
  ]);
}

const drawn = (icon: Icon | null): Emblem => ({ kind: "finds", icon: icon ? iconUrl(icon) : keys });
const ofStat = (id: string) => () => drawn(statAt(id).icon);
const ofState = (name: string) => () => drawn(sure(states.get(name), `what ${name} is`).icon);
const ofItem = (item: Link) => () => drawn(itemOf(item).icon);
const EMBLEMS: Record<RuleId, () => Emblem> = {
  saving: ofStat("endurance"),
  healing: ofItem(sure(remedies.find(isPotion), "a potion that heals").item),
  resting: ofItem(n.resting.supplies),
  levels: ofStat("intelligence"),
  fighting: ofStat("strength"),
  weapons: ofStat("heavy_weapon"),
  armor: ofStat("heavy_armor"),
  durability: ofItem(n.repair.kit),
  enchantments: ofState("Fire"),
  spells: ofStat("elemental_magic"),
  effects: ofState("Wet"),
  moving: ofStat("athletics"),
  sneaking: ofStat("stealth"),
  lockpicking: ofItem(n.lockpick),
  bounty: ofStat("thievery"),
  money: ofStat("speech"),
  brewing: ofStat("alchemy"),
  potions: ofState("Poison"),
  reputation: ofStat("charisma"),
  travel: ofStat("agility"),
  controls: () => drawn(null),
};

function drawings() {
  const soap = itemAt("soap");
  const reputation = factionList([]);
  const lockLevels = new Set([...items.values()].flatMap(({ versions }) => versions.flatMap(({ sources }) => sources.flatMap(({ conditions }) => levelsOf(conditions))))); // prettier-ignore
  return {
    cures: cures(),
    beds: bedTable(),
    levels: n.levels,
    weapons: weaponTable(),
    armor: armorTable(),
    repair: repairTable(),
    casting: spellTable(),
    effects: withIcons(ruleEffects(n, soap.name), { [soap.name]: itemUrl(soap)! }),
    moving: movingTables(),
    hearing: hearing(),
    locks: {
      levels: character.locks.levels.flatMap(({ name }) => (lockLevels.has(name) ? name : [])),
      icon: iconUrl(sure(itemOf(n.lockpick).icon, "how a lockpick looks")),
    },
    bounty: {
      ...n.bounties,
      ...n.guards,
      refused: `Your bounty rises by ${n.crime.refusal}, and the guards of the region attack you on sight for a day. Above ${count(n.crime.attackAt)}, they attack you at once.`, // prettier-ignore
      below: [{ text: "The guards leave you alone. You can pay off your bounty by talking to any guard of the region." }] as Piece[], // prettier-ignore
    },
    benches: benchTable(),
    reputation: { steps: reputation.steps, start: reputation.start },
    rides: rideTable(),
  };
}
export type RuleDrawings = ReturnType<typeof drawings>;

export function gameRules() {
  const said = facts();
  return { topics: shownTopics(ruleTopics(said), EMBLEMS, links(said)), drawings: drawings() };
}

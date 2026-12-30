// Whether the pages of the full site say what the invented documents hold. A swapped or a missing number looks like any
// other on a page, and the type check can't tell two of them apart.
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import type {
  CharacterDocument,
  CreationDocument,
  CreatureDocument,
  FactionDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  QuestDocument,
  QuestStep,
  Source,
  SpellDocument,
} from "../../pipeline/src/publish/document.ts";
import { fullBuild } from "../playwright.config.ts";
import { confirmed, odds } from "../src/lib/full/sources.ts";
import type { TipData } from "../src/lib/full/tips.ts";
import { reached } from "../src/lib/full/character/steps.ts";
import { forNewcomer, newcomer } from "./newcomer.ts";
import { documentsIn, pagesOf, saidIn } from "./pages.ts";

const documents = join(import.meta.dirname, "full/documents");
const of = <T>(kind: string) => documentsIn<T>(join(documents, kind));
const items = of<ItemDocument>("items");
const people = of<PersonDocument>("people");
const creatures = of<CreatureDocument>("creatures");
const spells = of<SpellDocument>("spells");
const quests = of<QuestDocument>("quests");
const factions = of<FactionDocument>("factions");
const places = of<PlaceDocument>("places");
const single = async <T>(name: string) =>
  (await Bun.file(join(documents, `${name}.json`)).json()) as T;

const built = await pagesOf(join(import.meta.dirname, "..", fullBuild));
const said = new Map(
  [...built].map(([path, html]) => [path, saidIn(/<main.*<\/main>/s.exec(html)?.[0] ?? "")]),
);
const page = (path: string) => said.get(path) ?? `there is no page ${path}`;
/** What stands on a page after one text and before the next one. */
const between = (text: string, from: string, to?: string) => {
  const start = text.indexOf(from);
  if (start < 0) return `nothing says ${from}`;
  const rest = text.slice(start + from.length);
  return rest.slice(0, to === undefined ? undefined : rest.indexOf(to) >>> 0);
};
/** The part of a page below a heading, up to the next one of these. */
const part = (path: string, heading: string, ...next: string[]) =>
  next.reduce(
    (text, each) => `${text.split(`|${each}|`)[0]}|`,
    between(page(path), `|${heading}|`),
  );
/** The rows that need this, or an error that says what the documents lack. */
function some<T>(what: string, rows: readonly T[]): readonly T[] {
  if (rows.length === 0) throw new Error(`the invented documents hold no ${what}`);
  return rows;
}
const grouped = (number: number) => number.toLocaleString("en-US");
const numberOf = (text: string) => /\d+(?:\.\d+)?/.exec(text)![0];

test("an item has its value and its weight, on its page and in its list", () => {
  const plain = items.filter(({ versions, unconfirmed }) => versions.length === 1 && !unconfirmed);
  const lists = [...said].filter(([path]) => path.startsWith("/items/kinds/"));
  let listed = 0;
  for (const { address, name, versions } of some("item with one version", plain)) {
    const { value, weight } = versions[0]!.facts;
    if (value > 0) expect(page(`/items/${address}`)).toContain(`|Value|${grouped(value)} Diyuul|`);
    if (weight > 0) expect(page(`/items/${address}`)).toContain(`|Weight|${weight}|`);
    for (const [path, text] of lists) {
      const row = between(
        `|${between(text, "|Where to get it|")}`,
        `|${name}|`,
        "|Where to get it|",
      );
      if (weight === 0 || !row.includes("|Weight|")) continue;
      expect(row, `${name} in ${path}`).toContain(`|Weight|${weight}|`);
      listed++;
    }
  }
  expect(listed).toBeGreaterThan(1);
});

test("a recipe says how many of each ingredient it takes", () => {
  const recipes = items.flatMap(
    ({ address, versions }) =>
    versions.flatMap(({ sources }) => sources.flatMap(({ recipe }) => (recipe ? [{ address, recipe }] : []))), // prettier-ignore
  );
  const [{ address, recipe }] = some("recipe", recipes) as [(typeof recipes)[number]];
  const many = some("ingredient of which a recipe takes several", recipe.ingredients.filter(({ count, items }) => count > 1 && items.length === 1)); // prettier-ignore
  const own = part(`/items/${address}`, "Recipe", "Makes");
  for (const { count, items } of many) expect(own).toContain(`|${items[0]!.name}|(${count})|`);
});

test("a row of an item page says who has it, for how much, how often and what it takes", () => {
  const has = (address: string, name: string, says: string) => {
    const rows = page(`/items/${address}`).split(`|${name}|`).slice(1);
    const wanted = new RegExp(`^(?:[^|]*\\|){0,9}${says}`);
    expect(rows.some((row) => wanted.test(row)), `${name} on ${address} says ${says}`).toBe(true); // prettier-ignore
  };
  const all = items.flatMap(({ address, versions }) =>
    versions.flatMap(({ sources }) => sources.map((source) => ({ address, ...source }))),
  );
  const isPlain = ({ conditions }: Source) => !conditions.some(({ kind }) => kind === "unconfirmed"); // prettier-ignore
  for (const { address, from, price } of some(
    "ware",
    all.filter((one) => one.kind === "shop" && one.page && isPlain(one)),
  ))
    // prettier-ignore
    has(address, from!, `${grouped(price!)}\\|Diyuul`);
  for (const { address, from, chance } of some("ware that isn't always there", all.filter((one) => one.kind === "shop" && one.chance.kind === "chance"))) // prettier-ignore
    has(address, from!, `[^]*?${odds(chance.kind === "chance" ? chance.any : 1)} chance to be in stock`); // prettier-ignore
  const stolen = all.filter((one) => one.conditions.some(({ kind }) => kind === "theft") && one.kind === "lying"); // prettier-ignore
  for (const { address, place } of some("theft", stolen)) has(address, place!.name, "Theft");
});

test("an item page begins with the source that its list names", () => {
  let compared = 0;
  for (const [path, html] of built) {
    if (!path.startsWith("/items/kinds/")) continue;
    for (const row of html.split("<tr").slice(1)) {
      const address = /href="\/items\/([^"#/]+)/.exec(row)?.[1];
      const item = items.find((one) => one.address === address);
      const [first] = confirmed(item?.versions[0]!.sources ?? []).filter(({ recipe }) => !recipe);
      if (item?.versions.length !== 1 || !first?.place) continue;
      const named = new RegExp(`${first.place.name}|${first.from ?? first.place.name}`, "i");
      expect(between(saidIn(row), "|Where to get it|"), `${address} in ${path}`).toMatch(named);
      const own = part(`/items/${address}`, "Where to get it").slice(0, 80);
      expect(own, address).toMatch(named);
      compared++;
    }
  }
  expect(compared).toBeGreaterThan(2);
});

test("a row of a list has the number, the skill and the place of one version", () => {
  const isApart = ({ versions }: ItemDocument) =>
    versions.every(({ facts, sources }) => facts.physicalArmor && sources[0]?.place) &&
    new Set(versions.map(({ sources }) => sources[0]!.place!.name)).size > 1;
  for (const { name, versions } of some(
    "armor with versions in two places",
    items.filter(isApart),
  )) {
    const row = page("/items/kinds/armor").split(`|${name}|`)[1]!.split("|Selling price|");
    const [, skill] = /\|Needs\|(\d+)\|/.exec(row[0]!)!;
    const own = versions.find(({ facts }) => facts.skill!.minimum === Number(skill))!;
    const { physicalArmor, scale } = own.facts;
    expect(row[0]).toContain(`|Physical armor|${reached(physicalArmor!, scale, newcomer)}|`);
    expect(row[1]).toContain(`|${own.sources[0]!.place!.name}|`);
  }
});

test("something without a source says so, and something unconfirmed says why", () => {
  const lost = items.filter(({ versions }) => versions.every(({ sources }) => sources.length === 0)); // prettier-ignore
  for (const { address } of some("item without a source", lost)) {
    expect(page(`/items/${address}`)).toContain("|No known source.|");
    expect(page(`/items/${address}`)).not.toContain("|Large map|");
  }
  const doubted = { creatures, people, places, quests, spells };
  let told = 0;
  for (const [kind, rows] of Object.entries(doubted))
    for (const { address, unconfirmed } of rows) {
      if (unconfirmed === null) continue;
      // At the top, and not only at a row further down.
      expect(page(`/${kind}/${address}`).slice(0, 400)).toContain(`|${unconfirmed}|`);
      told++;
    }
  expect(told).toBeGreaterThan(2);
});

test("a creature drops each thing with the chance that it has in the place", () => {
  const seen = { sure: 0, lucky: 0 };
  for (const { address, dropsAt } of creatures) {
    let rest = part(`/creatures/${address}`, "Drops");
    for (const { drops } of dropsAt)
      for (const { item, chance, isSure } of drops) {
        rest = between(rest, `|${item.name}|`);
        if (chance.kind === "certain" && !isSure) continue;
        const says = chance.kind === "certain" ? "Always" : odds(chance.any);
        expect(rest, `${item.name} from ${address}`).toMatch(new RegExp(`^(?:\\([^|]*\\|)?${says}\\|`)); // prettier-ignore
        seen[chance.kind === "certain" ? "sure" : "lucky"]++;
        rest = `|${rest}`;
      }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("a creature shoots no farther than it sees", () => {
  const isBeyond = ({ forms, rest: { sees } }: CreatureDocument) =>
    forms.some(({ attacks }) => attacks.some(({ kind, range }) => kind === "Ranged" && sees !== null && range! > sees)); // prettier-ignore
  for (const { address, rest } of some(
    "creature that shoots farther than it sees",
    creatures.filter(isBeyond),
  )) {
    // prettier-ignore
    const text = page(`/creatures/${address}`);
    expect(text).toMatch(new RegExp(`\\|Range\\|${rest.sees}\\sm\\|`));
    expect(between(text, "|Shot|", "|Places|")).toMatch(new RegExp(`Range\\s${rest.sees}\\sm\\b`));
  }
});

/** The card of a page, as the build made it. */
const cardOf = async (path: string) =>
  (await Bun.file(join(import.meta.dirname, "..", fullBuild, "tips", `${path}.json`)).json())[
    ""
  ] as TipData;

test("the card of a spell has everything that casts it", async () => {
  for (const { address, castings } of spells) {
    const sure = castings.filter(({ unconfirmed }) => unconfirmed === null);
    const card = await cardOf(`spells/${address}`);
    if (card.of !== "spell") throw new Error(`${address} has the card of something else`);
    const named = card.tools.flatMap((tool) => tool.castings.map(({ name }) => name));
    const those = (sure.length > 0 ? sure : castings).map(({ item }) => item.name);
    expect(new Set(named)).toEqual(new Set(those));
  }
});

test("the card of a healer says that a quest changes the price", async () => {
  const isChanging = ({ services }: PersonDocument) =>
    services.some(({ price, free }) => price !== 0 && free);
  for (const { address } of some("healer whose price changes", people.filter(isChanging)))
    expect((await cardOf(`people/${address}`)).lines.join(" ")).toContain("free after a quest");
});

test("a person's page has the prices of goods, rides and healing", () => {
  const seen = { sells: 0, rides: 0, services: 0 };
  for (const { address, sells, rides, services } of people) {
    const text = page(`/people/${address}`);
    for (const { item, price } of sells) {
      expect(text).toContain(`|${item.name}|${grouped(price!)}|Diyuul|`);
      seen.sells++;
    }
    for (const { to, price } of rides) {
      expect(text).toContain(`|${to.name}|${price}|Diyuul|`);
      seen.rides++;
    }
    for (const { kind, price, free } of services) {
      if (kind !== "heal") continue;
      expect(between(text, "|Heals you completely|")).toStartWith(`${price}|Diyuul|`);
      if (free) expect(between(text, "|Heals you completely|")).toContain(`|${free.quests[0]!.name}|`); // prettier-ignore
      seen.services++;
    }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("a person's page tells the day, where a quest moves them and what a quest or a death ends", () => {
  const closed = people.filter((person) => person.closed.length > 1);
  for (const { address, closed: hours } of some("shop that closes for the night", closed))
    expect(page(`/people/${address}`)).toContain(`from ${hours.at(-1)!.from}:00 to ${hours[0]!.to}:00.`); // prettier-ignore
  const moved = people.filter(({ places }) => places.some(({ conditions }) => conditions.some(({ kind }) => kind === "later"))); // prettier-ignore
  for (const { address, places } of some("person whom a quest moves", moved)) {
    const own = part(`/people/${address}`, "Places", "Services");
    expect(own).toStartWith(`At the start|${places[0]!.place.name}|`);
    const [quest] = places[1]!.conditions.flatMap(({ quests }) => quests);
    expect(own).toContain(quest!);
  }
  for (const { address, takes, quests: given } of some(
    "quest giver",
    people.filter(({ quests, takes }) => quests.length * takes.length > 0),
  )) {
    // prettier-ignore
    const own = between(page(`/people/${address}`), `|Quest|${given[0]!.quest}|`);
    expect(own).toContain(`|${takes[0]!.item.name}`);
    expect(own).toContain("you can't start or complete the quest anymore.");
  }
  const ended = quests.flatMap((quest) =>
    quest.steps.flatMap(({ choice }) =>
      (choice?.options ?? []).flatMap(
        ({ changes }) =>
        changes.flatMap(({ about }) => (about?.kind === "service" && about.isLost ? [{ quest, who: about.who }] : [])), // prettier-ignore
      ),
    ),
  );
  for (const { quest, who } of some("service that a quest ends", ended)) {
    const { address } = people.find(({ name }) => name === who)!;
    expect(part(`/people/${address}`, "Services", "Quests")).toMatch(
      new RegExp(`\\|Stops [^|]*\\|${quest.name}\\|`),
    );
  }
});

test("each strength of a spell has its own numbers, on its page and in the list", () => {
  for (const { address, name, castings } of spells) {
    const text = page(`/spells/${address}`);
    const names = castings.map(({ item }) => item.name);
    // A stave casts two at once, and then the numbers stand at the top.
    const isTable = castings.every(({ slot }) => slot === null);
    for (const [at, { item, effects, manaCost, manaNeeded, summons }] of castings.entries()) {
      const label = [...text.matchAll(/\|([^|]+)\|(?=[^|]+\|[\d.]+\|)/g)].map(([, one]) => one!).filter((one) => item.name.includes(one))[0]; // prettier-ignore
      const own = isTable ? between(text, `|${label}|`, names[at]!) : text;
      const numbers = summons
        ? [summons.forms[0]!.health, summons.forms[0]!.hardestHit]
        : [numberOf(forNewcomer(effects.at(-1)!))];
      for (const number of [...numbers, manaCost!]) expect(own, item.name).toMatch(new RegExp(`(?<![\\d.])${number}(?![\\d.])`)); // prettier-ignore
      if (manaNeeded !== null && manaNeeded > manaCost!)
        expect(own).toContain(`You need at least ${manaNeeded} Mana`);
    }
    const row = between(page("/spells"), `|${name}|Effect|`, "|Where to get it|");
    const mana = castings.map((casting) => casting.manaNeeded ?? casting.manaCost);
    expect(mana.map(String)).toContain(/\|Mana\|(\d+)\|/.exec(row)?.[1] ?? `no Mana for ${name}`);
  }
  expect(spells.some(({ castings }) => castings.length > 1)).toBe(true);
});

/** What stands at one of the steps of a quest. */
function atStep({ address, steps }: QuestDocument, step: QuestStep) {
  const at = steps.indexOf(step);
  const next = steps[at + 1];
  const rest = part(`/quests/${address}`, "Steps", "Large map");
  return between(rest, `${at + 1}|${step.title}|`, next && `|${at + 2}|${next.title}|`);
}
const generated = quests.filter(({ guide }) => guide === null);
/** A deed stands without the brackets that the game writes around it. */
const plain = (label: string) => label.replace(/^\[(.*)\]$/, "$1");

test("a step of a quest says whether it is needed, and each reply what it brings", () => {
  const seen = { optional: 0, either: 0, rewards: 0 };
  for (const quest of generated)
    for (const step of quest.steps) {
      const own = atStep(quest, step);
      expect(own.includes("|Optional|") || own.startsWith("Optional|"), step.title).toBe(step.optional); // prettier-ignore
      seen.optional += Number(step.optional);
      if (step.anyOf.length > 1) {
        const names = step.anyOf.map(({ title }) => own.indexOf(`|${title}|`));
        expect(names).toEqual(names.toSorted((a, b) => a - b));
        expect(own.slice(0, names[0])).toContain("One of these is enough:");
        seen.either++;
      }
      const options = step.choice?.options ?? [];
      let rest = own;
      for (const { ways, rewards, counted } of options) {
        if (counted) continue;
        rest = between(rest, plain(ways[0]!.label));
        for (const { text, item } of rewards) {
          expect(rest, ways[0]!.label).toContain(text);
          // An item can also stand where a player gets it. A payment stands only at its replies.
          const count = options.filter((one) => one.rewards.some((each) => each.text === text));
          if (!item)
            expect(own.split(text), `${text} in ${quest.name}`).toHaveLength(count.length + 1);
          seen.rewards++;
        }
      }
    }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("a quest tells which replies count and each payment after it", () => {
  const talks = generated.flatMap((quest) =>
    quest.steps.flatMap((step) =>
      (step.choice?.options ?? []).flatMap(({ counted }) => (counted ? [{ quest, counted }] : [])),
    ),
  );
  for (const { quest, counted } of some("talk that counts replies", talks)) {
    const own = between(page(`/quests/${quest.address}`), counted.title);
    expect(own).toContain(counted.rule);
    for (const { text, conditions } of counted.replies) {
      expect(own).toContain(text);
      for (const { text: needed } of conditions) expect(own).toContain(needed);
    }
  }
  for (const { address, afterwards } of some(
    "quest that pays later",
    generated.filter((quest) => quest.afterwards.length > 1),
  )) {
    // prettier-ignore
    const own = part(`/quests/${address}`, "After the quest");
    // One reply with several payments stands there once.
    const { label } = afterwards[0]!.ways[0]!;
    expect(own.split(label)).toHaveLength(2);
    for (const { ways, rewards } of afterwards) {
      expect(own).toContain(ways[0]!.then[0]!);
      expect(own).toContain(rewards[0]!.text);
    }
  }
});

test("a faction says what changes its opinion and by how much, and what a good one brings", () => {
  const seen = { gains: 0, none: 0 };
  for (const { address, gains, traders, raises, lowers } of factions) {
    const own = page(`/factions/${address}`);
    const isUseful = gains.length + traders.length > 0;
    seen[isUseful ? "gains" : "none"]++;
    expect(own.includes("|A good reputation|")).toBe(isUseful);
    const good = isUseful ? between(own, "|A good reputation|") : "";
    for (const { step, page: who } of gains)
      expect(between(good, `${step}|`)).toContain(`|${who!.name}|`);
    for (const { name } of traders) expect(good).toContain(`|${name}|`);
    for (const [title, sign, rows] of [
      ["Reputation gains", "+", raises],
      ["Reputation losses", "", lowers],
    ] as const)
      for (const { quest, reply, amounts } of rows) {
        const [first] = between(between(own, `|${title}|`), quest ?? reply!)
          .split("|")
          .slice(1);
        expect(first!.split(" or "), title).toContain(`${sign}${amounts[0]}`);
      }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("a skill's page says at which points something opens, for what and from whom", async () => {
  const { stats } = await single<CharacterDocument>("character");
  const { openings } = await single<CreationDocument>("creation");
  const paid = openings.flatMap(({ stat, points, rewards }) =>
    rewards.flatMap((reward) => (reward.from && reward.quest ? [{ stat, points, reward }] : [])),
  );
  for (const { stat, points, reward } of some("reply for a skill in a quest", paid)) {
    const { address, name } = stats.find(({ id }) => id === stat)!;
    const own = part(`/character/${address}`, `${name} checks`, "Damage");
    for (const text of [reward.text, `${points}`, reward.from!, reward.quest!])
      expect(own.split("|"), text).toContain(text);
  }
});

test("a place leads to its quests, its people and what lies only there", () => {
  const seen = { quests: 0, several: 0 };
  for (const { address, quests: rows, containers } of places) {
    const text = page(`/places/${address}`);
    for (const { quest } of rows) {
      expect(text).toContain(`|${quest}|`);
      seen.quests++;
    }
    for (const [name, rows] of Map.groupBy(containers, (row) => row.name)) {
      const count = rows.reduce((sum, row) => sum + row.count, 0);
      if (count < 2 || !text.includes(`|${name}|`)) continue;
      expect(text).toContain(`|${name}|(${count})|`);
      seen.several++;
    }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("someone with a picture has their own on their page, and nobody has another one's", async () => {
  const seen = { own: 0, none: 0 };
  for (const [kind, rows] of Object.entries({ people, creatures })) {
    const photos = await readdir(join(documents, "photos", kind));
    for (const { address } of rows) {
      const top = /<main.*?<h2/s.exec(built.get(`/${kind}/${address}`)!)?.[0] ?? "";
      const shown = [...top.matchAll(/\/photos\/(?:people|creatures)\/([^/"]+)\//g)].map(([, one]) => one!); // prettier-ignore
      expect([...new Set(shown)], address).toEqual(photos.includes(address) ? [address] : []);
      seen[shown.length > 0 ? "own" : "none"]++;
    }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("what belongs together leads to each other", () => {
  const leads = (from: string, to: string) =>
    expect(built.get(from), `${from} leads to ${to}`).toMatch(new RegExp(`href="${to}[#"]`));
  let summoned = 0;
  for (const { address, name, castings } of spells) {
    const isCompared = new Set(castings.map(({ item }) => item.address)).size > 1;
    for (const { item, slot, summons } of castings) {
      if (isCompared) expect(page(`/items/${item.address}`)).toContain(`|${name} compared|`);
      leads(`/items/${item.address}`, `/spells/${address}`);
      if (slot) expect(page(`/spells/${address}`)).toContain(`${slot} (${slot === "Primary" ? "left" : "right"} mouse button)`); // prettier-ignore
      if (!summons?.page) continue;
      leads(`/creatures/${summons.page.address}`, `/spells/${address}`);
      summoned++;
    }
  }
  expect(summoned).toBeGreaterThan(0);
  for (const { address, creatures: animals, doors } of places) {
    for (const { page: own } of animals) if (own) leads(`/places/${address}`, `/creatures/${own.address}`); // prettier-ignore
    for (const { name, conditions } of doors)
      if (conditions.some(({ kind }) => kind === "locked"))
        expect(page(`/places/${address}`)).toContain(`|${name}|`);
  }
});

test("a line that needs something says so, and its own answer stands under it", () => {
  const plain = (text: string) => text.replaceAll("|", " ").replaceAll(/\s+/g, " ");
  let needy = 0;
  for (const { address, talks } of people)
    for (const { topics } of talks) {
      const told = plain(part(`/people/${address}`, "Dialogue"));
      for (const { asks, beats } of topics) {
        const [{ text, needs }] = asks as [(typeof asks)[number]];
        const [beat] = beats;
        if (beat?.kind !== "says") continue;
        const words = beat.lines[0]!.parts.map((one) => one.text).join(" ");
        expect(told).toContain([text, ...needs, words].join(" "));
        needy += needs.length;
      }
    }
  expect(needy).toBeGreaterThan(0);
});

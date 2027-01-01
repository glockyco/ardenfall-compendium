// Whether the pages of the full site say what the invented documents hold. A swapped or a missing number looks like any
// other on a page, and the type check can't tell two of them apart.
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { spotName } from "../../pipeline/src/publish/at-place.ts";
import { spanOf } from "../../pipeline/src/publish/numbers.ts";
import type {
  BugDocument,
  CharacterDocument,
  ClosedPlaceDocument,
  CreationDocument,
  CreatureDocument,
  FactionDocument,
  ItemDocument,
  LoreDocument,
  PersonDocument,
  PlaceDocument,
  QuestDocument,
  QuestStep,
  SpellDocument,
} from "../../pipeline/src/publish/document.ts";
import { sellingPrice } from "../../pipeline/src/rules/prices.ts";
import { fullBuild } from "../playwright.config.ts";
import { searcher, type SearchIndex, UNOBTAINABLE } from "../src/lib/full/search.ts";
import { odds } from "../src/lib/full/sources.ts";
import type { TipData } from "../src/lib/full/tips.ts";
import { reached } from "../src/lib/full/character/steps.ts";
import { forNewcomer, newcomer } from "./newcomer.ts";
import { documentsIn, pagesOf, partOf, saidIn, some } from "./pages.ts";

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
const search = async () =>
  (await Bun.file(join(import.meta.dirname, "..", fullBuild, "search.json")).json()) as SearchIndex;

const built = await pagesOf(join(import.meta.dirname, "..", fullBuild));
const said = new Map(
  [...built].map(([path, html]) => [path, saidIn(/<main.*<\/main>/s.exec(html)?.[0] ?? "")]),
);
const page = (path: string) => said.get(path) ?? `there is no page ${path}`;
/** What a part of a page says. */
const part = (path: string, id: string) => saidIn(partOf(built.get(path) ?? "", id));
/** What stands in a text after one passage and before the next one. */
const between = (text: string, from: string, to?: string) => {
  const start = text.indexOf(from);
  if (start < 0) return `nothing says ${from}`;
  const rest = text.slice(start + from.length);
  return rest.slice(0, to === undefined ? undefined : rest.indexOf(to) >>> 0);
};
const grouped = (number: number) => number.toLocaleString("en-US");
const numberOf = (text: string) => /\d+(?:\.\d+)?/.exec(text)![0];

test("an item has its value, its weight and what a merchant pays, on its page and in its list", async () => {
  const { stats, trade } = await single<CharacterDocument>("character");
  const startOf = (id: string) => stats.find((stat) => stat.id === id)!.start;
  const seller = { speech: startOf(trade.skill), charisma: startOf(trade.attribute) };
  const plain = items.filter(({ versions, obtainable }) => versions.length === 1 && obtainable);
  const listed = [...built].flatMap(([path, html]) => (path.startsWith("/items/kinds/") ? html.split("<tr").slice(1) : [])); // prettier-ignore
  for (const { address, name, versions } of some("item with one version", plain)) {
    const { facts, dealers } = versions[0]!;
    const own = page(`/items/${address}`);
    const paid = facts.value === 0 || facts.questItem ? null : sellingPrice(trade, seller, facts.value, dealers.length > 0); // prettier-ignore
    if (paid === null) expect(own, address).not.toContain("|Selling price|");
    else {
      expect(own, address).toContain(`|Value|${grouped(facts.value)} Diyuul|`);
      expect(own, address).toContain(`|Selling price|${paid} Diyuul|`);
    }
    expect(own, address).toContain(`|Weight|${facts.weight}|`);
    const rows = listed.filter((row) => row.includes(`href="/items/${address}"`)).map(saidIn);
    expect(rows.length, name).toBeGreaterThan(0);
    for (const row of rows) {
      if (row.includes("|Weight|")) expect(row, name).toContain(`|Weight|${facts.weight}|`);
      if (paid !== null) expect(row, name).toContain(`|Selling price|${paid}|`);
    }
  }
});

test("a weapon and a piece of armor have the number of a character without the skill, and the one that the skill brings", () => {
  const needy = items.flatMap(({ address, obtainable, versions }) =>
    versions.flatMap(({ facts }) => {
      const { damage, shot, physicalArmor, scale } = facts;
      // A bow does nothing without its arrow.
      const number = shot?.damage ?? damage ?? physicalArmor;
      return obtainable && number !== null && scale !== null && scale.minimum > 3
        ? [{ address, number, scale, arrow: shot?.arrow }]
        : [];
    }),
  );
  some(
    "bow",
    needy.filter(({ arrow }) => arrow),
  );
  some(
    "weapon or armor that asks for a skill",
    needy.filter(({ arrow }) => !arrow),
  );
  for (const { address, number, scale, arrow } of needy) {
    const own = reached(number, scale, newcomer);
    const [, skilled] = new RegExp(`\\|${own}\\|([\\d.]+) with skill ${scale.minimum}\\b`).exec(page(`/items/${address}`)) ?? []; // prettier-ignore
    expect(Number(skilled), `${address} beside ${own}`).toBeGreaterThan(Number(own));
    if (arrow) expect(built.get(`/items/${address}`)).toContain(`href="/items/${arrow.address}"`);
  }
});

test("the list of weapons goes by the damage in the same time, so a quick weapon can beat a strong one", () => {
  const list = built.get("/items/kinds/weapons")!;
  const equal = items
    .filter(({ obtainable, versions }) => obtainable && versions.length === 1)
    .flatMap(({ address, versions: [version] }) => {
      const { damage, attackSeconds, scale } = version!.facts;
      return damage && attackSeconds && scale?.skill === "light_weapon" && scale.minimum === 0
        ? [{ address, damage, rate: damage / attackSeconds }]
        : [];
    });
  const names = (by: "damage" | "rate") =>
    equal.toSorted((a, b) => b[by] - a[by]).map(({ address }) => address);
  expect(names("rate")).not.toEqual(names("damage"));
  const at = (address: string) => list.lastIndexOf(`href="/items/${address}"`);
  expect(names("rate").toSorted((a, b) => at(a) - at(b))).toEqual(names("rate"));
});

test("a recipe says how many of each ingredient it takes", () => {
  const recipes = items.flatMap(
    ({ address, versions }) =>
    versions.flatMap(({ sources }) => sources.flatMap(({ recipe }) => (recipe?.ingredients ?? []).map((one) => ({ address, ...one })))), // prettier-ignore
  );
  const many = recipes.filter(({ count, items: any }) => count > 1 && any.length === 1);
  for (const { address, count, items: any } of some(
    "ingredient of which a recipe takes several",
    many,
  ))
    // prettier-ignore
    expect(page(`/items/${address}`)).toContain(`|${any[0]!.name}|(${count})|`);
});

test("a row of an item page says who has it, for how much, how often and that it is a theft", () => {
  const has = (address: string, name: string, says: string) => {
    const rows = page(`/items/${address}`).split(`|${name}|`).slice(1);
    const wanted = new RegExp(`^(?:[^|]*\\|){0,9}${says}`);
    expect(rows.some((row) => wanted.test(row)), `${name} on ${address} says ${says}`).toBe(true); // prettier-ignore
  };
  const all = items.flatMap(({ address, versions }) =>
    versions.flatMap(({ sources }) => sources.map((source) => ({ address, ...source }))),
  );
  const wares = all.filter((one) => one.kind === "shop");
  for (const { address, from, price } of some(
    "ware",
    wares.filter((one) => one.page),
  ))
    // prettier-ignore
    has(address, from!, `${grouped(price!)}\\|Diyuul`);
  const rare = wares.flatMap(({ address, from, chance }) => (chance.kind === "chance" ? [{ address, from, any: chance.any }] : [])); // prettier-ignore
  for (const { address, from, any } of some("ware that isn't always there", rare))
    has(address, from!, `[^|]*${odds(any)} chance`);
  const stolen = all.filter((one) => one.conditions.some(({ kind }) => kind === "theft") && one.kind === "lying"); // prettier-ignore
  for (const { address, place } of some("theft", stolen)) has(address, place!.name, "Theft");
});

test("an item page begins with the source that its list names, and both lead to its place", () => {
  let compared = 0;
  for (const [path, html] of built) {
    if (!path.startsWith("/items/kinds/")) continue;
    for (const row of html.split("<tr").slice(1)) {
      const address = /href="\/items\/([^"#/]+)/.exec(row)?.[1];
      const item = items.find((one) => one.address === address);
      const [first] = (item?.versions[0]!.sources ?? []).filter(({ recipe }) => !recipe);
      if (item?.versions.length !== 1 || !first?.place) continue;
      const own = partOf(built.get(`/items/${address}`)!, "sources").split("</li>")[0]!;
      for (const source of [row, own]) {
        expect(saidIn(source), `${address} in ${path}`).toContain(first.from && first.page ? first.from : first.place.name); // prettier-ignore
        expect(source, `${address} in ${path}`).toContain(`href="/places/${first.place.address}`);
      }
      compared++;
    }
  }
  expect(compared).toBeGreaterThan(0);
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

test("what nobody can get says so before anything else, and no other page sends a reader to it", () => {
  const gone = [
    ...items.map((item) => ({ ...item, path: `/items/${item.address}` })),
    ...spells.map((spell) => ({ ...spell, path: `/spells/${spell.address}` })),
  ].filter(({ obtainable }) => !obtainable);
  for (const { path, name } of some("item and spell that nobody can get", gone)) {
    expect(page(path).slice(0, 300), path).toContain("can't get");
    for (const [other, html] of built) {
      const isAlso = gone.some((one) => one.path === other) || other === "/about";
      if (!isAlso) expect(html.includes(`href="${path}"`), `${name} on ${other}`).toBe(false);
    }
  }
});

test("a creature drops each thing with the chance that it has in the place", () => {
  const seen = { sure: 0, lucky: 0 };
  for (const { address, dropsAt } of creatures.filter((one) => one.dropsAt.length > 0)) {
    let rest = part(`/creatures/${address}`, "drops");
    for (const { drops } of dropsAt)
      for (const { item, chance, isSure } of drops) {
        rest = between(rest, `|${item.name}|`);
        if (!isSure) continue;
        const says = chance.kind === "certain" ? "Always" : odds(chance.any);
        expect(rest, `${item.name} from ${address}`).toMatch(new RegExp(`^(?:\\([^|]*\\|)?${says}\\|`)); // prettier-ignore
        seen[chance.kind === "certain" ? "sure" : "lucky"]++;
        rest = `|${rest}`;
      }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("a creature has the names that the game gives it in some places, and the search finds it by them", async () => {
  const find = searcher(await search());
  const others = creatures.flatMap(({ address, name, forms }) => forms.flatMap((form) => (form.name === name ? [] : [{ address, called: form.name }]))); // prettier-ignore
  for (const { address, called } of some("creature with another name", others)) {
    expect(page(`/creatures/${address}`)).toContain(`|${called}|`);
    expect(find(called).map(({ url, name }) => [url, name])).toContainEqual([`/creatures/${address}`, called]); // prettier-ignore
  }
});

/** The card of a page, as the build made it. */
const cardOf = async (path: string) =>
  (await Bun.file(join(import.meta.dirname, "..", fullBuild, "tips", `${path}.json`)).json())[
    ""
  ] as TipData;

test("the card of a spell has everything that casts it", async () => {
  for (const { address, castings } of spells) {
    const card = await cardOf(`spells/${address}`);
    if (card.of !== "spell") throw new Error(`${address} has the card of something else`);
    const named = card.tools.flatMap((tool) => tool.castings.map(({ name }) => name));
    expect(new Set(named)).toEqual(new Set(castings.map(({ item }) => item.name)));
  }
});

test("the price of a healer that a quest changes says so, on the page and on the card", async () => {
  const healers = people.flatMap(({ address, services }) => services.flatMap(({ price, free }) => (price !== 0 && free ? [{ address, price, free }] : []))); // prettier-ignore
  for (const { address, price, free } of some("healer whose price changes", healers)) {
    const own = between(part(`/people/${address}`, "services"), `|${price}|Diyuul|`);
    expect(own).toContain(`|${free.quests[0]!.name}|`);
    expect((await cardOf(`people/${address}`)).lines.join(" ")).toMatch(/\bfree\b.*\bquest\b/);
  }
});

test("a person's page has the prices of goods, and of rides with where they end", () => {
  const goods = people.flatMap(({ address, sells }) => sells.map((one) => ({ address, ...one })));
  for (const { address, item, price } of some("ware", goods))
    expect(page(`/people/${address}`)).toContain(`|${item.name}|${grouped(price!)}|Diyuul|`);
  const rides = people.flatMap(({ address, rides: own }) => own.map((one) => ({ address, ...one }))); // prettier-ignore
  for (const { address, to, price, arrival } of some("ride", rides)) {
    expect(page(`/people/${address}`)).toContain(`|${to.name}|${price}|Diyuul|`);
    if (arrival === null) continue;
    for (const path of [`/people/${address}`, `/places/${to.address}`])
      // A page has no link to itself, so there the name stands in the sentence.
      expect(page(path).replaceAll("|", " "), path).toContain(spotName(arrival.name));
  }
});

test("a merchant's page says from when to when the shop is closed", () => {
  const closing = people.filter(({ closed }) => closed.length > 1);
  for (const { address, closed } of some("shop that closes for the night", closing))
    expect(page(`/people/${address}`)).toContain(`${closed.at(-1)!.from}:00 to ${closed[0]!.to}:00`); // prettier-ignore
});

test("someone whom a quest moves has both places on their page, with the quest at the second", () => {
  const moved = people.filter(({ places: all }) => all[1]?.conditions.some(({ kind }) => kind === "later")); // prettier-ignore
  for (const {
    address,
    places: [first, second],
  } of some("person whom a quest moves", moved)) {
    const [start, later] = part(`/people/${address}`, "homes").split(second!.conditions.flatMap(({ quests: names }) => names)[0]!); // prettier-ignore
    expect(start).toContain(`|${first!.place.name}|`);
    expect(later).toContain(`|${second!.place.name}|`);
  }
});

test("a quest giver's page says what the quest takes, and that their death ends it", () => {
  const givers = people.filter(({ quests: given, takes }) => given.length * takes.length > 0);
  for (const { address, takes, quests: given } of some("quest giver", givers)) {
    const own = between(part(`/people/${address}`, "quests"), `|${given[0]!.quest}|`);
    expect(own).toContain(`|${takes[0]!.item.name}`);
    expect(own).toMatch(/\bdies\b/);
  }
});

test("a service that a quest can end names that quest", () => {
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
    expect(part(`/people/${address}`, "services")).toContain(`|${quest.name}|`);
  }
});

test("each strength of a spell has its own numbers, on its page and in the list", () => {
  for (const { address, name, castings } of spells.filter(({ obtainable }) => obtainable)) {
    const text = page(`/spells/${address}`);
    const names = castings.map(({ item }) => item.name);
    // A stave casts two at once, and then the numbers stand at the top.
    const isTable = castings.every(({ slot }) => slot === null);
    for (const [at, { item, effects, manaCost, summons }] of castings.entries()) {
      const label = [...text.matchAll(/\|([^|]+)\|(?=[^|]+\|[\d.]+\|)/g)].map(([, one]) => one!).filter((one) => item.name.includes(one))[0]; // prettier-ignore
      const own = isTable ? between(text, `|${label}|`, names[at]!) : text;
      const numbers = summons
        ? [summons.forms[0]!.health, summons.forms[0]!.hardestHit]
        : [numberOf(forNewcomer(effects.at(-1)!))];
      for (const number of [...numbers, manaCost]) expect(own, item.name).toMatch(new RegExp(`(?<![\\d.])${number}(?![\\d.])`)); // prettier-ignore
    }
    const row = between(page("/spells"), `|${name}|Effect|`, "|Where to get it|");
    const mana = castings.map(({ manaCost }) => manaCost);
    expect(mana.map(String)).toContain(/\|Mana\|(\d+)\|/.exec(row)?.[1] ?? `no Mana for ${name}`);
  }
  expect(spells.some(({ castings }) => castings.length > 1)).toBe(true);
});

/** What stands at one of the steps of a quest. */
function atStep({ address, steps }: QuestDocument, step: QuestStep) {
  const at = steps.indexOf(step);
  const next = steps[at + 1];
  const rest = part(`/quests/${address}`, "steps");
  return between(rest, `${at + 1}|${step.title}|`, next && `|${at + 2}|${next.title}|`);
}
const generated = quests.filter(({ guide }) => guide === null);
/** A deed stands without the brackets that the game writes around it. */
const plain = (label: string) => label.replace(/^\[(.*)\]$/, "$1");

test("a step of a quest says whether it is needed, and whether one of its ways is enough", () => {
  const steps = generated.flatMap((quest) => quest.steps.map((step) => ({ step, own: `|${atStep(quest, step)}` }))); // prettier-ignore
  some(
    "optional step",
    steps.filter(({ step }) => step.optional),
  );
  for (const { step, own } of steps)
    expect(own.includes("|Optional|"), step.title).toBe(step.optional);
  for (const { step, own } of some(
    "step with several ways",
    steps.filter(({ step: one }) => one.anyOf.length > 1),
  )) {
    // prettier-ignore
    const names = step.anyOf.map(({ title }) => own.indexOf(`|${title}|`));
    expect(Math.min(...names), step.title).toBeGreaterThan(-1);
    expect(own.slice(0, Math.min(...names))).toMatch(/\bone of\b/i);
  }
});

test("each reply in a quest says what it brings, and no other reply does", () => {
  let told = 0;
  for (const quest of generated)
    for (const step of quest.steps) {
      const own = atStep(quest, step);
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
          told++;
        }
      }
    }
  expect(told).toBeGreaterThan(0);
});

test("a talk that counts replies tells which ones count and what they need", () => {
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
});

test("a quest tells each payment that comes after it, and a reply with several of them once", () => {
  const later = generated.filter(({ afterwards }) => afterwards.length > 1);
  for (const { address, afterwards } of some("quest that pays later", later)) {
    const own = part(`/quests/${address}`, "afterwards");
    expect(own.split(afterwards[0]!.ways[0]!.label)).toHaveLength(2);
    for (const { ways, rewards } of afterwards) {
      expect(own).toContain(ways[0]!.then[0]!);
      expect(own).toContain(rewards[0]!.text);
    }
  }
});

test("a faction says what changes its opinion and by how much, and what a good one brings", () => {
  const useful = factions.filter(({ gains, traders }) => gains.length + traders.length > 0);
  for (const { address, gains, traders } of some("faction with a use", useful)) {
    const good = part(`/factions/${address}`, "gains");
    for (const { step, page: who } of gains)
      expect(between(good, `${step}|`)).toContain(`|${who!.name}|`);
    for (const { name } of traders) expect(good).toContain(`|${name}|`);
  }
  const changes = factions.flatMap(({ address, raises, lowers }) => [
    ...raises.map((row) => ({ address, id: "raises", sign: "+", ...row })),
    ...lowers.map((row) => ({ address, id: "lowers", sign: "", ...row })),
  ]);
  for (const { address, id, sign, quest, reply, amounts } of some(
    "change of an opinion",
    changes,
  )) {
    // prettier-ignore
    const [, first] = between(part(`/factions/${address}`, id), quest ?? reply!).split("|");
    expect(first!.split(" or "), `${id} of ${address}`).toContain(`${sign}${amounts[0]}`);
  }
});

test("a skill's page says at which points something opens, for what and from whom", async () => {
  const { stats } = await single<CharacterDocument>("character");
  const { openings } = await single<CreationDocument>("creation");
  const paid = openings.flatMap(({ stat, points, rewards }) =>
    rewards.flatMap((reward) => (reward.from && reward.quest ? [{ stat, points, reward }] : [])),
  );
  for (const { stat, points, reward } of some("reply for a skill in a quest", paid)) {
    const { address } = stats.find(({ id }) => id === stat)!;
    const own = part(`/character/${address}`, "checks").split("|");
    for (const text of [reward.text, `${points}`, reward.from!, reward.quest!])
      expect(own, text).toContain(text);
  }
});

test("a trait whose replies pay says how much XP they give too", async () => {
  const { traits } = await single<CreationDocument>("creation");
  // Replies that bring nothing but a little XP share one sentence.
  const given = traits.flatMap(({ name, rewards }) => rewards.flatMap(({ kind, experience }) => (experience === null || kind === "reply" ? [] : [{ name, experience }]))); // prettier-ignore
  for (const { name, experience } of some("trait with XP", given))
    expect(between(part("/character", "traits"), `|${name}|`)).toContain(
      `|+${spanOf(experience)}|XP|`,
    );
});

test("a place leads to its quests and says how many of a container it has", () => {
  const given = places.flatMap(({ address, quests: rows }) => rows.map(({ quest }) => ({ address, quest }))); // prettier-ignore
  for (const { address, quest } of some("quest of a place", given))
    expect(part(`/places/${address}`, "quests")).toContain(`|${quest}|`);
  let several = 0;
  for (const { address, containers } of places)
    for (const [name, rows] of Map.groupBy(containers, (row) => row.name)) {
      const count = rows.reduce((sum, row) => sum + row.count, 0);
      if (count < 2 || !page(`/places/${address}`).includes(`|${name}|`)) continue;
      expect(page(`/places/${address}`)).toContain(`|${name}|(${count})|`);
      several++;
    }
  expect(several).toBeGreaterThan(0);
});

test("a place says what someone wrote about it, also where a list names its entrances", () => {
  const told = places.filter(({ about }) => about.length > 0);
  expect(told.some(({ ways }) => ways.length > 1)).toBe(true);
  const words = (path: string) => page(path).replaceAll("|", " ").replace(/ +/g, " ");
  // The line below the title says where an outdoor place is, so the sentence doesn't repeat its name.
  for (const { address, whereabouts, opening } of some(
    "place with a line",
    told.filter(({ type }) => type !== "Interior"),
  )) {
    // prettier-ignore
    expect(words(`/places/${address}`).replaceAll(" ,", ",")).toContain(whereabouts!);
    expect(words(`/places/${address}`)).not.toContain(opening!);
  }
  for (const { address, about } of told) {
    const path = `/places/${address}`;
    for (const { text, links } of about) {
      expect(words(path)).toContain(text);
      for (const { cast } of links) if (cast) expect(built.get(path)).toContain(`href="/people/${cast.address}"`); // prettier-ignore
    }
  }
});

test("someone who comes in the middle of a quest isn't said to come after it", () => {
  const place = saidIn(built.get("/places/zorbleton")!);
  expect(place).toContain('Only once you have started "The Missing Teapot"');
  expect(place).toContain('Only after "The Missing Teapot"');
});
test("the name of a floating island leads to how a player gets up, or to that nobody knows it", () => {
  const island = "/places/floating-islands";
  const [named, page] = [built.get("/creatures/snorfblatt")!, built.get(island)!];
  const ids = [...named.matchAll(/href="\/places\/floating-islands#([^"]+)"/g)].map(
    ([, id]) => id!,
  );
  const [south, east] = ["south", "east"].map((side) => ids.find((id) => id.startsWith(side))!);
  expect(saidIn(partOf(page, south!))).toContain("Whistle three times");
  const others = saidIn(partOf(page, "others"));
  expect(others).toContain("We don't know yet how to get up");
  expect(partOf(page, "others")).toContain(`id="${east}"`);
  expect(others).not.toContain("Whistle three times");
});
test("a place that nobody gets to is found by its name, and the search and the pages say so", async () => {
  const closed = await single<ClosedPlaceDocument[]>("closed");
  const { entries } = await search();
  for (const { name, opening, beside } of some("closed place", closed)) {
    const entry = entries.find(([, called]) => called === name)!;
    expect(entry[8]).toBe(UNOBTAINABLE);
    const [path, id] = entry[0]!.split("#");
    expect(part(path!, id!)).toContain(name);
    if (beside !== null) expect(page(`/places/${beside}`)).toContain(opening!);
  }
});

test("someone with a picture has their own on their page and in the search, and nobody has another one's", async () => {
  const { entries, icons } = await search();
  const seen = { own: 0, none: 0 };
  for (const [kind, rows] of Object.entries({ people, creatures })) {
    const photos = await readdir(join(documents, "photos", kind));
    for (const { address } of rows) {
      const path = `/${kind}/${address}`;
      const top = /<main.*?<h2/s.exec(built.get(path)!)?.[0] ?? "";
      const icon = icons[entries.find(([url]) => url === path)![3]];
      for (const shown of [top, JSON.stringify(icon) ?? ""]) {
        const whose = [...shown.matchAll(/\/photos\/(?:people|creatures)\/([^/"]+)\//g)].map(([, one]) => one!); // prettier-ignore
        expect([...new Set(whose)], address).toEqual(photos.includes(address) ? [address] : []);
      }
      seen[photos.includes(address) ? "own" : "none"]++;
    }
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("what belongs together leads to each other", async () => {
  const leads = (from: string, to: string) =>
    expect(built.get(from), `${from} leads to ${to}`).toMatch(new RegExp(`href="${to}[#"]`));
  const cast = spells.filter(({ obtainable }) => obtainable).flatMap(({ address, castings }) => castings.map((one) => ({ address, ...one }))); // prettier-ignore
  for (const { address, item, slot, summons } of some("spell", cast)) {
    leads(`/items/${item.address}`, `/spells/${address}`);
    if (slot) expect(page(`/spells/${address}`)).toMatch(new RegExp(`${slot} \\(${slot === "Primary" ? "left" : "right"} `)); // prettier-ignore
    if (summons?.page) leads(`/creatures/${summons.page.address}`, `/spells/${address}`);
  }
  for (const { address, creatures: animals, doors } of places) {
    for (const { page: own } of animals) if (own) leads(`/places/${address}`, `/creatures/${own.address}`); // prettier-ignore
    for (const { name, conditions } of doors)
      if (conditions.some(({ kind }) => kind === "locked"))
        expect(page(`/places/${address}`)).toContain(`|${name}|`);
  }
  for (const file of await readdir(join(documents, "interiors"))) {
    const address = file.replace(".json", "");
    expect(built.get(`/places/${address}`), address).toContain(`href="/map?inside=${address}`);
  }
});

test("a line that needs something says so, and its own answer stands under it", () => {
  const spaced = (text: string) => text.replaceAll("|", " ").replaceAll(/\s+/g, " ");
  const talks = people.flatMap(({ address, talks: own }) => own.flatMap(({ topics }) => topics.map((topic) => ({ address, ...topic })))); // prettier-ignore
  some(
    "line that needs something",
    talks.filter(({ asks }) => asks[0]!.needs.length > 0),
  );
  for (const { address, asks, beats } of talks) {
    const [{ text, needs }] = asks as [(typeof asks)[number]];
    const [beat] = beats;
    if (beat?.kind !== "says") continue;
    const words = beat.lines[0]!.parts.map((one) => one.text).join(" ");
    expect(spaced(part(`/people/${address}`, "dialogue"))).toContain([text, ...needs, words].join(" ")); // prettier-ignore
  }
});

test("each answer about the lore leads to the words on the page of the person, and they lead back", async () => {
  const { questions } = await single<LoreDocument>("lore");
  const answers = questions.flatMap(({ address, exchanges }) => exchanges.flat().flatMap(({ person, quote, answer }) => (person && answer !== null ? [{ own: `/lore/${address}`, person, quote }] : []))); // prettier-ignore
  for (const { own, person, quote } of some("answer about the lore", answers)) {
    expect(page(own)).toContain(quote);
    const [, id] = new RegExp(`href="/people/${person.address}#([^"]+)"`).exec(built.get(own)!)!;
    const [, after] = built.get(`/people/${person.address}`)!.split(`id="${id}"`);
    const [row] = after!.split('id="ask-');
    expect(saidIn(row!)).toContain(quote);
    expect(row).toContain(`href="${own}"`);
  }
  for (const { address, pages: about } of questions)
    for (const path of about)
      expect(built.get(path.split("#")[0]!), path).toContain(`href="/lore/${address}"`);
});

test("a creature with several homes is one row of an item page, which leads to each of them", () => {
  const all = items.flatMap(({ address, versions }) => versions.flatMap(({ sources }) => {
    const own = sources.flatMap(({ kind, page: who, place }) => (kind === "creature" && who && place ? [{ who, place }] : [])); // prettier-ignore
    return [...Map.groupBy(own, ({ who }) => who.address)].map(([who, homes]) => ({ address, who, homes })); // prettier-ignore
  })); // prettier-ignore
  const several = all.filter(({ homes }) => new Set(homes.map(({ place }) => place.address)).size > 1); // prettier-ignore
  for (const { address, who, homes } of some("item from a creature with several homes", several)) {
    // The places of a row have a list of their own within it.
    const [, row, ...others] = partOf(built.get(`/items/${address}`)!, "sources").split(`href="/creatures/${who}"`); // prettier-ignore
    expect(others, address).toEqual([]);
    for (const { place } of homes) expect(row, address).toContain(`href="/places/${place.address}`);
  }
});

test("on the page of a skill, what a player gets for sure stands before what takes luck", async () => {
  const { stats } = await single<CharacterDocument>("character");
  const lists = stats.filter(({ address }) => built.get(`/character/${address}`)?.includes('"gear"')).flatMap(({ address }) => partOf(built.get(`/character/${address}`)!, "gear").split("<ul").slice(1)); // prettier-ignore
  const luck = lists.map((list) => list.split("<li").slice(1).map((row) => /% chance/.test(saidIn(row)))); // prettier-ignore
  some(
    "list with both",
    luck.filter((list) => new Set(list).size > 1),
  );
  for (const list of luck) expect(list).toEqual(list.toSorted((a, b) => Number(a) - Number(b)));
});

test("the page of a key names what surely lies behind its door, and promises nothing that has a chance", () => {
  const behind = items.flatMap(({ address, versions }) =>
    versions.flatMap(({ sources }) =>
      sources.flatMap(
        ({ chance, conditions }) =>
        conditions.flatMap((one) => one.kind === "locked" && one.of === "door" ? one.items.map((key) => ({ address, key: key.address!, isSure: chance.kind === "certain" })) : []), // prettier-ignore
      ),
    ),
  );
  some(
    "thing that surely lies behind a door",
    behind.filter(({ isSure }) => isSure),
  );
  some(
    "thing that can lie behind a door",
    behind.filter(({ isSure }) => !isSure),
  );
  for (const { address, key, isSure } of behind)
    expect(partOf(built.get(`/items/${key}`)!, "uses").includes(`href="/items/${address}"`), `${address} behind the door of ${key}`).toBe(isSure); // prettier-ignore
});

test("a creature's page names its weaknesses, and how close a player gets before it wakes", () => {
  const weak = creatures.flatMap(({ address, forms }) => forms[0]!.resistances.flatMap(({ against, share }) => (share < 0 ? [{ address, against, share }] : []))); // prettier-ignore
  for (const { address, against, share } of some("weakness", weak))
    expect(page(`/creatures/${address}`)).toMatch(new RegExp(`\\|Weakness(?:es)?\\|[^|]*\\b${against} \\+${-100 * share}%`)); // prettier-ignore
  const sleeping = creatures.flatMap(({ address, rest }) => (rest.does === "sleeps" && rest.wakes !== null ? [{ address, wakes: rest.wakes }] : [])); // prettier-ignore
  for (const { address, wakes } of some("sleeping creature", sleeping))
    expect(part(`/creatures/${address}`, "fight")).toMatch(new RegExp(`sleeps\\b[^.]*\\b${wakes} m\\b`)); // prettier-ignore
});

// Otherwise a page warns of something that the game has repaired, or claims a bug for a version in which nobody saw it.
test("a known bug stands on the pages that it is about until it is fixed, with the version in which it was last seen", async () => {
  const bugs = await single<BugDocument[]>("bugs");
  const { version } = await single<{ version: string }>("release");
  const entry = (path: string, id: string) =>
    saidIn(
      built
        .get(path)!
        .split(` id="${id}"`)[1]!
        .replace(/^[^>]*>|<\/li>.*/gs, ""),
    );
  const isOpen = ({ fixed }: BugDocument) => fixed === null;
  for (const bug of bugs) {
    const own = entry("/known-bugs", bug.id);
    expect(own).toContain(bug.title);
    expect(own.includes(`Last seen in version ${bug.seen}`)).toBe(
      isOpen(bug) && bug.seen !== version,
    );
    expect(own.includes(`Fixed in version ${bug.fixed}`)).toBe(!isOpen(bug));
    for (const { page: address, text } of bug.notes) {
      const [path = "", id] = `/${address}`.split("#");
      const said = id === undefined ? page(path) : entry(path, id);
      expect(said.includes(text)).toBe(isOpen(bug));
      expect(said.includes(`Last seen in version ${bug.seen}`)).toBe(isOpen(bug) && bug.seen !== version); // prettier-ignore
    }
  }
  expect(new Set(bugs.map((bug) => [isOpen(bug), bug.seen === version].join())).size).toBe(3);
});

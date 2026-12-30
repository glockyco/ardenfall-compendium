// How a row of an item page tells its chance, its price and its days.
import { expect, test } from "bun:test";
import type {
  LockCondition,
  NeedCondition,
  PlainCondition,
  TakeCondition,
  UnconfirmedCondition,
} from "../../pipeline/src/publish/document.ts";
import { amountHere, crimeOf, eachValueOf, easiest, holdersOf, leftOut, odds, rankOf, type Source, surelyIn, thereOf, togetherOf, valueOf, worth } from "../src/lib/full/sources.ts"; // prettier-ignore

const condition = (kind: PlainCondition["kind"], short: string): PlainCondition => ({ kind, text: `${short}.`, short, items: [], factions: [], quests: [], people: [] }); // prettier-ignore
const taken = (kind: TakeCondition["kind"], members: Partial<TakeCondition> = {}): TakeCondition => ({ ...condition("theft", "Kill them"), kind, isInPockets: false, isInPocketsUnworn: false, isWorn: false, who: null, also: "", ...members }); // prettier-ignore
const doubt: UnconfirmedCondition = { ...condition("theft", "Unconfirmed"), kind: "unconfirmed", about: "way" }; // prettier-ignore
const locked = (level: string): LockCondition => ({ ...condition("theft", `Lockpick: ${level}`), kind: "locked", of: "itself", where: "Locked", opens: `Opens with a lockpick (${level}).`, isOpenable: true, level, isByHours: false, isCrime: false }); // prettier-ignore
const source = (members: Partial<Source>): Source => ({
  kind: "container",
  from: "Chest",
  page: null,
  place: null,
  spots: [],
  count: 1,
  amount: { from: 1, to: 1 },
  chance: { kind: "certain" },
  price: null,
  conditions: [],
  recipe: null,
  ...members,
});
const share = (any: number, each = any) => ({ kind: "chance" as const, each: { from: each, to: each }, any }); // prettier-ignore
const daily = { ...condition("stock", "14% each day"), kind: "appears" as const, hours: null, share: "14%" }; // prettier-ignore
const usual = condition("stock", "New stock daily");

const cases: [what: string, members: Partial<Source>, value: string, unit: string, note: string | null][] = [
  ["one chest", { chance: share(0.5) }, "50%", "chance", null],
  ["one chest with several", { chance: share(0.5), amount: { from: 1, to: 2 } }, "50%", "chance of 1 or 2", null],
  ["many chests", { chance: share(0.5, 0.04), count: 19 }, "50%", "chance in all of them together", null],
  ["goods of a shop", { kind: "shop", price: 1559, chance: share(0.8), conditions: [usual] }, "1,559", "Diyuul", "80% chance to be in stock"],
]; // prettier-ignore
for (const [what, members, value, unit, note] of cases)
  test(`a row tells the chance of ${what}`, () => {
    const row = source(members);
    expect(valueOf(row)).toEqual({ value, unit });
    expect(worth(row).note).toBe(note);
  });

test("a chance rounds like every other number, and only what would be all or nothing gets words", () => {
  expect([0.0049, 0.0081, 0.0161, 0.994, 0.996].map(odds)).toEqual(["under 1%", "1%", "2%", "99%", "over 99%"]); // prettier-ignore
});

test("a row that names several chests has the chance of one of them, and a sentence has that of all", () => {
  const chests = source({ chance: share(0.5, 0.04), count: 19 });
  expect(eachValueOf(chests)).toEqual({ value: "4%", unit: "chance each" });
  expect(eachValueOf({ ...chests, amount: { from: 1, to: 2 } }).unit).toBe("chance of 1 or 2 each");
  expect(eachValueOf(source({ chance: share(0.04) }))).toEqual({ value: "4%", unit: "chance" });
  expect(togetherOf(0.08)).toStartWith("8% chance ");
  expect(togetherOf(0.004)).toStartWith("Less than a 1% chance ");
});

test("one spot of a row gives what one of them holds, and only things in a heap count together", () => {
  const spots = [1, 2, 3].map((x) => ({ map: "world" as const, x, y: 0, z: 0 }));
  const amount = { from: 30, to: 60 };
  for (const kind of ["container", "lying", "plant"] as const)
    expect(amountHere(source({ kind, spots, count: 3, amount }))).toEqual(amount);
  expect(amountHere(source({ kind: "lying", spots, count: 5 }))).toEqual({ from: 5, to: 5 });
});

test("only what no condition tells gets a sentence of its own about how often it is there", () => {
  expect(thereOf([source({ chance: share(0.1) })])).toContain("10%");
  expect(thereOf([source({ chance: share(0.5) }), source({ chance: share(0.5) })])).toContain(
    "75%",
  );
  expect(thereOf([source({ chance: share(0.1) }), source({})])).toBeNull();
  expect(thereOf([source({ chance: share(0.14), conditions: [daily] })])).toBeNull();
});

test("a sum of what a place surely holds counts loose things, containers and bodies, and no luck, theft or shop", () => {
  const place = { name: "Old Cellar", address: "old-cellar", region: null, entrances: [] };
  const here = (members: Partial<Source>) => source({ place, ...members });
  const sure = [
    here({ kind: "lying", from: null, count: 7 }),
    here({ from: "Barrel", amount: { from: 4, to: 6 } }),
    here({ kind: "body", from: "Guard", amount: { from: 3, to: 3 } }),
  ];
  const others = [
    here({ chance: share(0.5) }),
    here({ conditions: [condition("theft", "Theft")] }),
    here({ conditions: [doubt] }),
    here({ kind: "shop", price: 31 }),
    source({ place: { ...place, address: "westford" } }),
  ];
  expect(surelyIn([...sure, ...others], "old-cellar")).toBe(14);
});

test("a way in a few words has the chance of everything that a player searches in the place", () => {
  const place = { name: "Old Cellar", address: "old-cellar", region: null, entrances: [] };
  const held = (from: string, count: number, any: number, more: Partial<Source> = {}) =>
    source({ from, count, place, chance: share(any), ...more });
  const theft = condition("theft", "Theft");
  const elsewhere = { ...place, name: "Westford", address: "westford" };
  const all = [
    held("Barrel", 2, 0.2),
    held("Crate", 6, 0.5, { conditions: [locked("Easy")] }),
    held("Chest", 1, 0.9, { conditions: [theft] }),
    held("Chest", 1, 0.9, { place: elsewhere }),
    held("Guard", 1, 0.5, { kind: "body" }),
  ];
  expect(easiest(all)).toBe("Old Cellar, 80% chance");
  expect(holdersOf([all[0]!, all[1]!, { ...all[4]!, from: "Body of Bo" }])).toBe("6 crates, 2 barrels and a body"); // prettier-ignore
  expect(holdersOf([{ ...all[4]!, from: "Glue Skeleton" }])).toBe("the Glue Skeleton");
  // Where all of it belongs to someone, the theft holds for everything.
  expect(easiest([all[2]!])).toBe("Old Cellar, 90% chance, theft");
});

test("a way in a few words says who has it, where and how often, and of which version", () => {
  const place = { name: "North of Westford", address: "westford", region: null, entrances: [] };
  const trait: NeedCondition = { ...condition("theft", "Glue trait"), kind: "needs", ask: { form: "has", words: "the Glue trait", isEither: false }, until: null }; // prettier-ignore
  const hours = { ...daily, short: "8:00 to 16:00", hours: "8:00 to 16:00", share: null };
  const flask = { ...condition("way", "Fly there"), items: [{ name: "Potion of Glue", address: "potion-of-glue" }] }; // prettier-ignore
  const door: LockCondition = { ...locked("Easy"), short: "Behind a locked door (Easy)", of: "door", isCrime: true }; // prettier-ignore
  const ways: [members: Partial<Source>, version: string | null, way: string][] = [
    [{ kind: "person", from: "Bo", place, conditions: [taken("take", { who: "a Bo" })] }, "Red Axe", "Dropped by a Bo north of Westford (Red Axe)"],
    [{ kind: "person", from: "Bo", place, conditions: [taken("take", { isInPockets: true })] }, null, "Pickpocket or kill Bo north of Westford"],
    [{ kind: "person", from: "Bo", place, conditions: [taken("kill", { isInPocketsUnworn: true })] }, null, "Kill or pickpocket Bo north of Westford"],
    [{ kind: "shop", from: "Ann", place: { ...place, name: "Westford" }, price: 62, chance: share(0.27) }, null, "Ann in Westford, 62 Diyuul, 27% chance to be in stock"],
    [{ kind: "person", from: "Bo", place, conditions: [taken("kill")] }, null, "Kill Bo north of Westford"],
    [{ kind: "person", from: "Bo", place, conditions: [taken("kill")] }, "Red Axe", "Kill Bo north of Westford (Red Axe)"],
    [{ kind: "gift", from: "Ann", place }, null, "Ann north of Westford, as a gift"],
    [{ kind: "container", from: "Chest", place, count: 2, chance: share(0.36, 0.2) }, null, "North of Westford, 36% chance"],
    [{ kind: "container", from: "Chest", place, chance: share(0.25), amount: { from: 3, to: 5 } }, null, "North of Westford, 25% chance of 3 to 5"],
    [{ kind: "lying", from: null, place }, null, "North of Westford"],
    // Nobody gives what lies ready for a quest.
    [{ kind: "gift", from: null, place }, null, "North of Westford"],
    [{ kind: "gift", from: "Ann", place, conditions: [trait] }, null, "Ann north of Westford, as a gift, if you have the Glue trait"],
    [{ kind: "container", from: "Chest", place, conditions: [hours, flask] }, null, "North of Westford, 8:00 to 16:00, with a Potion of Glue"],
    [{ kind: "lying", from: null, place, conditions: [door] }, null, "North of Westford, behind a locked door (Easy), crime"],
    [{ kind: "lying", from: null, place, conditions: [door, condition("theft", "Theft")] }, null, "North of Westford, theft behind a locked door (Easy)"],
    [{ kind: "lying", from: null, place, conditions: [{ ...locked("Easy"), short: "Lore Magic 70", level: null }] }, null, "North of Westford, Lore Magic 70"],
  ]; // prettier-ignore
  for (const [members, version, way] of ways)
    expect(easiest([source(members as Partial<Source>)], version)).toBe(way);
  const villager = source({
    kind: "person",
    from: "Villager",
    place,
    conditions: [taken("kill")],
    count: 3,
  });
  expect(easiest([villager])).toBe("Kill a Villager for it north of Westford");
  const bo = {
    ...villager,
    from: "Bo",
    place: { ...place, name: "Farwatch", address: "farwatch" },
  };
  expect(easiest([villager, bo])).toBe("Kill someone for it, for example north of Westford");
});

test("a row says how many versions and ways it leaves out", () => {
  const place = { name: "Westford", address: "westford", region: null, entrances: [] };
  const cellar = { ...place, name: "Old Cellar", address: "old-cellar" };
  const chest = source({ place });
  const version = (...sources: Source[]) => ({ sources });
  expect(leftOut(version(chest))).toBeNull();
  // Two chests of a place are one row of the page, and so are the pockets and the shop of one person.
  expect(leftOut(version(chest, { ...chest, from: "Barrel" }))).toBeNull();
  const ann = source({ kind: "shop", from: "Ann", place, price: 3 });
  expect(leftOut(version(chest, ann, { ...ann, kind: "person" }))).toBe("1 more place to get it");
  // The ways are those to the version of the row, or a reader looks for it where only another one is.
  const others = [version(source({ place: cellar })), version()];
  expect(leftOut(version(chest, ann), others)).toBe("1 more version, 1 more place to get it");
  expect(leftOut(version(chest), others, { called: "item" })).toBe("1 more item");
  const doubted = { ...ann, conditions: [doubt] };
  expect(leftOut(version(chest, doubted))).toBeNull();
});

test("what the law forbids names the act and the price of it", () => {
  const crime = (members: Partial<Source>) => crimeOf(source(members));
  expect(crime({})).toBeNull();
  expect(crime({ conditions: [condition("theft", "Theft")] })).toBe("Theft");
  const killing = [taken("kill"), condition("bounty", "bounty of 1,000")];
  expect(crime({ kind: "person", from: "Snorri", conditions: killing })).toBe("Kill Snorri, bounty of 1,000"); // prettier-ignore
  const inPockets = [taken("take", { isInPockets: true })];
  expect(crime({ kind: "person", from: "Snorri", conditions: inPockets })).toBe("Pickpocket or kill"); // prettier-ignore
  // Whoever attacks a player drops it, and nobody can pickpocket what they wear.
  expect(crime({ kind: "person", from: "Raider", conditions: [taken("take")] })).toBeNull();
});

test("what is sure comes before a chance, and what is free before what costs money or a bounty", () => {
  const place = { name: "Westford", address: "westford", region: null, entrances: [] };
  const theft = condition("theft", "Theft");
  const order: Partial<Source>[] = [
    { kind: "lying" },
    { kind: "lying", conditions: [condition("way", "Fly there")] },
    { kind: "shop", price: 60 },
    { chance: share(0.4) },
    { kind: "lying", conditions: [theft] },
    { chance: share(0.05) },
    { chance: share(0.4), conditions: [theft] },
    { kind: "person", conditions: [taken("kill")] },
  ];
  const ranks = order.map((members) => rankOf([source({ place, ...members })]));
  expect(ranks).toEqual(ranks.toSorted((a, b) => a - b));
  expect(new Set(ranks).size).toBe(order.length);
});

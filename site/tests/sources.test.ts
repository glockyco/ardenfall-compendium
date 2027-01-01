// How a row of an item page tells its chance, its price and its days.
import { expect, test } from "bun:test";
import type {
  LockCondition,
  MomentCondition,
  NeedCondition,
  PlainCondition,
  TakeCondition,
} from "../../pipeline/src/publish/document.ts";
import { amountHere, crimeOf, eachValueOf, easiest, holdersOf, leftOut, odds, rankOf, type Source, surelyIn, thereOf, togetherOf, valueOf, worth } from "../src/lib/full/sources.ts"; // prettier-ignore

const condition = (kind: PlainCondition["kind"], short: string): PlainCondition => ({ kind, text: `${short}.`, short, items: [], factions: [], quests: [], people: [] }); // prettier-ignore
const taken = (kind: TakeCondition["kind"], members: Partial<TakeCondition> = {}): TakeCondition => ({ ...condition("theft", "Kill them"), kind, isInPockets: false, isInPocketsUnworn: false, isWorn: false, who: null, also: "", ...members }); // prettier-ignore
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

test("a row says how likely a player finds one there, and a price instead for goods", () => {
  expect(valueOf(source({ chance: share(0.5) })).value).toBe("50%");
  expect(valueOf(source({ chance: share(0.5, 0.04), count: 19 })).value).toBe("50%");
  expect(valueOf(source({ chance: share(0.5), amount: { from: 1, to: 2 } })).unit).toContain("1 or 2"); // prettier-ignore
  const ware = source({ kind: "shop", price: 1559, chance: share(0.8), conditions: [usual] });
  expect(valueOf(ware)).toEqual({ value: "1,559", unit: "Diyuul" });
  expect(worth(ware).note).toContain("80%");
});

test("a chance rounds like every other number, and only what would be all or nothing gets words", () => {
  expect([0.0049, 0.0081, 0.0161, 0.994, 0.996].map(odds)).toEqual(["under 1%", "1%", "2%", "99%", "over 99%"]); // prettier-ignore
});

test("a row that names several chests has the chance of one of them, and a sentence has that of all", () => {
  const chests = source({ chance: share(0.5, 0.04), count: 19 });
  expect(eachValueOf(chests).value).toBe("4%");
  expect(eachValueOf(chests).unit).toContain("each");
  expect(eachValueOf(source({ chance: share(0.04) })).unit).not.toContain("each");
  expect(togetherOf(0.08)).toContain("8%");
  expect(togetherOf(0.004)).toMatch(/less than.* 1%/i);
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
  // The crates need a lockpick, so 80% is the most, and locks that hardly change the chance aren't worth a word.
  expect(easiest(all)).toMatch(/^Old Cellar\b.*\bup to 80%.*locks/);
  const rare = held("Chest", 1, 0.001, { conditions: [locked("Hard")] });
  expect(easiest([all[4]!, rare])).not.toMatch(/up to|locks/);
  const holders = holdersOf([all[0]!, all[1]!, { ...all[4]!, from: "Body of Bo" }]);
  for (const said of [/6 crates/, /2 barrels/, /a body/]) expect(holders).toMatch(said);
  expect(holdersOf([{ ...all[4]!, from: "Glue Skeleton" }])).toContain("Glue Skeleton");
  // Where all of it belongs to someone, the theft holds for everything.
  expect(easiest([all[2]!])).toMatch(/steal.*Old Cellar.*90%/i);
});

test("a way in a few words says who has it, where and how often, and of which version", () => {
  const place = { name: "North of Westford", address: "westford", region: null, entrances: [] };
  const trait: NeedCondition = { ...condition("theft", "Glue trait"), kind: "needs", ask: { form: "has", words: "the Glue trait", isEither: false }, until: null }; // prettier-ignore
  const hours = { ...daily, short: "8:00 to 16:00", hours: "8:00 to 16:00", share: null };
  const flask = { ...condition("way", "Fly there"), items: [{ name: "Potion of Glue", address: "potion-of-glue" }] }; // prettier-ignore
  const door: LockCondition = { ...locked("Easy"), short: "Behind a locked door (Easy)", of: "door", isCrime: true }; // prettier-ignore
  const bo = { kind: "person", from: "Bo", place } as const;
  const chest = { kind: "container", from: "Chest", place } as const;
  const lying = { kind: "lying", from: null, place } as const;
  const ways: [members: Partial<Source>, version: string | null, says: RegExp[], not?: RegExp][] = [
    [{ ...bo, conditions: [taken("take", { who: "a Bo" })] }, "Red Axe", [/\ba Bo\b/, /Red Axe/]],
    [{ ...bo, conditions: [taken("take", { isInPockets: true })] }, null, [/pickpocket/i, /\bBo\b/]],
    // Nobody should take it for a gift, and the page itself says that Bo has to die for it.
    [{ ...bo, conditions: [taken("kill")] }, null, [/\bBo\b/], /gift|pickpocket/i],
    [{ ...bo, kind: "gift" }, null, [/\bBo\b/, /gift/]],
    [{ ...bo, kind: "gift", conditions: [trait] }, null, [/gift/, /the Glue trait/]],
    // Nobody gives what lies ready for a quest.
    [{ ...lying, kind: "gift" }, null, [], /gift/],
    [{ ...bo, kind: "shop", price: 62, chance: share(0.27) }, null, [/\bBo\b/, /62 Diyuul/, /27%/]],
    [{ ...chest, count: 2, chance: share(0.36, 0.2) }, null, [/36%/], /20%/],
    [{ ...chest, chance: share(0.25), amount: { from: 3, to: 5 } }, null, [/25%/, /3 to 5/]],
    [{ ...chest, conditions: [hours, flask] }, null, [/8:00 to 16:00/, /a Potion of Glue/]],
    [{ ...lying, conditions: [door] }, null, [/Easy/, /crime/]],
    [{ ...lying, conditions: [door, condition("theft", "Theft")] }, null, [/steal/i, /Easy/]],
    // The name of a skill keeps its capital letters.
    [{ ...lying, conditions: [{ ...locked("Easy"), short: "Lore Magic 70", level: null }] }, null, [/Lore Magic 70/]],
  ]; // prettier-ignore
  for (const [members, version, says, not] of ways) {
    const way = easiest([source(members)], version);
    for (const said of [/north of Westford/i, ...says]) expect(way).toMatch(said);
    if (not) expect(way).not.toMatch(not);
  }
  const villager = source({ ...bo, from: "Villager", conditions: [taken("kill")], count: 3 });
  expect(easiest([villager])).toContain("a Villager");
  const other = { ...villager, from: "Bo", place: { ...place, name: "Farwatch", address: "farwatch" } }; // prettier-ignore
  expect(easiest([villager, other])).toContain("others");
});

test("a way in a few words names the quest, the reputation or the price that it depends on", () => {
  const place = { name: "Westford", address: "westford", region: null, entrances: [] };
  const bo = { from: "Bo", place } as const;
  const later = (quests: string[], during: string | null, short = "Later"): MomentCondition => ({ ...condition("theft", short), kind: during === null ? "later" : "quest", quests, during, moment: { relation: "until", clause: "you have lit it", secret: null } }); // prettier-ignore
  const needs = (members: Partial<NeedCondition>): NeedCondition => ({ ...condition("theft", "Loved in Westford"), kind: "needs", ask: null, until: null, ...members }); // prettier-ignore
  const price = needs({ ask: { form: "gives", words: "900 Diyuul", isEither: false } });
  const ways: [members: Partial<Source>, says: RegExp[], not?: RegExp][] = [
    [{ ...bo, kind: "lying", from: null, conditions: [later(["The Lamp"], null)] }, [/^Westford\b/, /"The Lamp"/]], // prettier-ignore
    [{ ...bo, kind: "gift", conditions: [later(["The Lamp"], "The Lamp")] }, [/\bBo\b/, /"The Lamp"/]], // prettier-ignore
    [{ ...bo, kind: "gift", conditions: [later([], null, "After you talk to him")] }, [/after you talk to him/]], // prettier-ignore
    // Both demands count, and nobody gives for free what costs money.
    [{ ...bo, kind: "gift", conditions: [needs({ factions: ["Westford"] }), price] }, [/900 Diyuul/, /loved in westford/i], /gift/], // prettier-ignore
    [{ ...bo, kind: "shop", price: 62, conditions: [needs({ until: "The Lamp" })] }, [/62 Diyuul/, /"The Lamp"/]], // prettier-ignore
    [{ ...bo, kind: "person", conditions: [taken("kill"), later(["The Lamp"], null)] }, [/"The Lamp"/]], // prettier-ignore
    [{ kind: "gift", from: null, conditions: [later(["The Lamp"], "The Lamp")] }, [/"The Lamp"/]],
  ];
  for (const [members, says, not] of ways) {
    const way = easiest([source(members)]);
    for (const said of says) expect(way).toMatch(said);
    if (not) expect(way).not.toMatch(not);
  }
});

test("a row says how many versions and ways it leaves out", () => {
  const place = { name: "Westford", address: "westford", region: null, entrances: [] };
  const cellar = { ...place, name: "Old Cellar", address: "old-cellar" };
  const chest = source({ place });
  const version = (...sources: Source[]) => ({ sources });
  const said = (...asked: Parameters<typeof leftOut>) => leftOut(...asked)?.replace(/\s/g, " ") ?? null; // prettier-ignore
  expect(said(version(chest))).toBeNull();
  // Two chests of a place are one row of the page, and so are the pockets and the shop of one person.
  expect(said(version(chest, { ...chest, from: "Barrel" }))).toBeNull();
  const ann = source({ kind: "shop", from: "Ann", place, price: 3 });
  expect(said(version(chest, ann, { ...ann, kind: "person" }))).toBe("1 more place");
  // The ways are those to the version of the row, or a reader looks for it where only another one is.
  const others = [version(source({ place: cellar })), version()];
  expect(said(version(chest, ann), others)).toMatch(/1 more version\b.*1 more place\b/);
  expect(said(version(chest), others, { called: "item" })).toBe("1 more item");
});

test("what the law forbids names the act and the price of it", () => {
  const crime = (members: Partial<Source>) => crimeOf(source(members));
  expect(crime({})).toBeNull();
  expect(crime({ conditions: [condition("theft", "Theft")] })).toBe("Theft");
  const killing = [taken("kill"), condition("bounty", "bounty of 1,000")];
  expect(crime({ kind: "person", from: "Snorri", conditions: killing })).toMatch(/kill Snorri.*1,000/i); // prettier-ignore
  const inPockets = [taken("take", { isInPockets: true })];
  expect(crime({ kind: "person", from: "Snorri", conditions: inPockets })).toMatch(/pickpocket/i); // prettier-ignore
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

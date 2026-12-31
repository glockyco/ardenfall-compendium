// What the build says about two pages that disagree. Each case is a pair as it once stood on the site.
import { expect, test } from "bun:test";
import { drops, pairs } from "../scripts/pairs.ts";

const part = (id: string, body: string) =>
  `<section class="h2 x" aria-labelledby="${id}"><h2 id="${id}"></h2>${body}</section>`;
const link = (href: string) => `<a href="${href}">Bo</a>`;
const page = (...parts: string[]) => `<main>${parts.join("")}</main>`;
const row = (href: string) => `<th scope="row">${link(href)}</th>`;
const wolf = { href: "/creatures/wolf", name: "Wolf", places: ["old-fens"] };
const creatures = {
  shelves: [{ id: "early", title: "Early", cards: [wolf] }],
  kinds: [],
  regions: [{ address: "old-fens", name: "Old Fens", places: [] }],
};
const agreeing = {
  "items/kinds/armor.html": page(row("/items/hood#strong")),
  "items/cap.html": page(`<table><tbody id="compare-hood">${row("/items/hood#strong")}</tbody></table>`),
  "factions/fen-guard.html": page(part("members", link("/people/bo"))),
  "people/bo.html": page(link("/factions/fen-guard")),
  "places/old-fens.html": page(part("places", link("/places/westford")), part("merchants", link("/people/ann")), part("creatures", link("/creatures/wolf"))), // prettier-ignore
  "places/westford.html": page(part("merchants", link("/people/ann"))),
}; // prettier-ignore
const faults = (changed: Partial<typeof agreeing> = {}) =>
  pairs(new Map(Object.entries({ ...agreeing, ...changed })), creatures);

test("pages that say the same are no fault", () => {
  expect(faults()).toEqual([]);
});

test.each<[what: string, changed: Partial<typeof agreeing>, faults: number]>([
  ["the version of a hood", { "items/kinds/armor.html": page(row("/items/hood#weak")) }, 1],
  ["a member with another faction", { "people/bo.html": page(link("/factions/others")) }, 1],
  ["a merchant whom the region leaves out", { "places/westford.html": page(part("merchants", link("/people/cid"))) }, 1], // prettier-ignore
  ["a creature that only the list has", { "places/old-fens.html": page(part("places", link("/places/westford")), part("merchants", link("/people/ann"))) }, 1], // prettier-ignore
])("two pages that disagree about %s are a fault", (_, changed, count) => {
  expect(faults(changed)).toHaveLength(count);
});

test("a creature and the item that it drops can't disagree about where and how often", () => {
  const [fens, moor] = ["Old Fens", "Moor"].map((name) => ({ kind: "place" as const, name, address: name.toLowerCase().replace(" ", "-") })); // prettier-ignore
  const sure = { kind: "certain" } as const;
  const share = (any: number) => ({ kind: "chance" as const, each: { from: any, to: any }, any });
  type Chance = typeof sure | ReturnType<typeof share>;
  const drop = (chance: Chance) => ({ item: { name: "Fang", address: "fang" }, chance });
  const faultsOf = (dropped: Chance, sources: [place: typeof fens, chance: Chance][]) =>
    drops(
      [{ versions: [{ name: "Fang", sources: sources.map(([place, chance]) => ({ kind: "creature", page: { address: "wolf" }, place, chance })) }] }] as unknown as Parameters<typeof drops>[0],
      [{ address: "wolf", name: "Wolf", drops: [drop(dropped)], dropsAt: [fens, moor].map((place) => ({ place, drops: [drop(dropped)] })) }] as unknown as Parameters<typeof drops>[1],
    ); // prettier-ignore
  expect(faultsOf(share(0.5), [[fens, share(0.5)], [moor, share(0.5)]])).toEqual([]); // prettier-ignore
  // It stands there only on some days.
  expect(faultsOf(sure, [[fens, sure], [moor, share(0.1)]])).toEqual([]); // prettier-ignore
  expect(faultsOf(share(0.5), [[fens, sure], [moor, share(0.5)]])).toHaveLength(1); // prettier-ignore
  expect(faultsOf(sure, [[fens, sure]])).toHaveLength(1);
});

// What the build says about two pages that disagree. Each case is a pair as it once stood on the site.
import { expect, test } from "bun:test";
import { pairs } from "../scripts/pairs.ts";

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
  "game-mechanics.html": page("<p>Every level gives you 10 skill points. You can sleep.</p>"),
  "character.html": page("<p>Every level gives you <a>10</a> skill points.</p>"),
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
  ["the points of a level", { "character.html": page("<p>Every second level gives you 10 skill points.</p>") }, 2], // prettier-ignore
  ["the version of a hood", { "items/kinds/armor.html": page(row("/items/hood#weak")) }, 1],
  ["a member with another faction", { "people/bo.html": page(link("/factions/others")) }, 1],
  ["a merchant whom the region leaves out", { "places/westford.html": page(part("merchants", link("/people/cid"))) }, 1], // prettier-ignore
  ["a creature that only the list has", { "places/old-fens.html": page(part("places", link("/places/westford")), part("merchants", link("/people/ann"))) }, 1], // prettier-ignore
])("two pages that disagree about %s are a fault", (_, changed, count) => {
  expect(faults(changed)).toHaveLength(count);
});

// What the build says about sentences that make no sense together. Each case is a page as it once stood on the site.
import { expect, test } from "@playwright/test";
import { senseless } from "../scripts/sense.ts";

const page = (body: string, name = "Bo") => `<main><h1>${name}</h1>${body}</main>`;
const rows = (...texts: string[]) => `<ul>${texts.map((text) => `<li>${text}</li>`).join("")}</ul>`;

const cases: [what: string, path: string, wrong: string, right: string][] = [
  [
    "says always beside a condition",
    "people/bo.html",
    '<h2>For sale</h2><p>Only during the quest "Light the Lamp".</p><p>Always in stock.</p>',
    "<h2>For sale</h2><p>Always in stock.</p><h2>Gifts</h2><p>Once you have talked to Ann.</p>",
  ],
  [
    "says always beside a condition",
    "creatures/wolf.html",
    rows("Wolf Fang <p>From some of them</p> <b>Always</b>"),
    rows(
      "Wolf Fang <b>Always</b>",
      "Wolf Fur <p>From some of them</p>",
      "Cup <p>Only here</p> <b>Always</b>",
    ),
  ],
  [
    "makes someone the condition of their own page",
    "people/bo.html",
    rows('Westford <p>Not there until you have talked to Bo in the quest "Light the Lamp".</p>'),
    rows('Westford <p>Not there until you have talked to Ann in the quest "Light the Lamp".</p>'),
  ],
  [
    "repeats a sentence on every row",
    "items/cup.html",
    rows(
      ..."abc"
        .split("")
        .map((name) => `Chest ${name}<p>Worn, so you only get it from the body.</p>`),
    ),
    rows("Chest a<p>Back after 1 day.</p>", "Chest b<p>Back after 1 day.</p>", "Chest c"),
  ],
  [
    "knows no source and names one",
    "spells/light.html",
    `<p>Unconfirmed. No known source.</p>${rows("Bo <b>62</b> Diyuul")}`,
    `<p>Unconfirmed. No known source.</p>${rows("Light costs 5 mana")}`,
  ],
  [
    "breaks a sentence",
    "people/bo.html",
    "<p>Works in North of Westford</p>",
    "<p>Works north of Westford</p><p>Rests in Westford</p>",
  ],
  [
    "breaks a sentence",
    "items/cup.html",
    rows("Old Cellar <p>Entrance: West of Westford or Westford</p>"),
    rows("Old Cellar <p>Entrances: Westford and west of Westford</p>"),
  ],
  [
    "breaks a sentence",
    "items/cup.html",
    "<p>Back after 1 days.</p>",
    "<p>Back after 11 days or 1 day.</p>",
  ],
];

for (const [what, path, wrong, right] of cases)
  test(`the build stops when a page ${what}: ${path}, ${wrong.slice(0, 40)}`, () => {
    expect(senseless(path, page(wrong))).toEqual([expect.stringContaining(what)]);
    expect(senseless(path, page(right))).toEqual([]);
  });

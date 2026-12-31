// What the build says about sentences that make no sense together. Each case is a page as it once stood on the site.
import { expect, test } from "bun:test";
import { senseless } from "../scripts/sense.ts";

const page = (body: string) => `<main><h1>Bo</h1>${body}</main>`;
const rows = (...texts: string[]) => `<ul>${texts.map((text) => `<li>${text}</li>`).join("")}</ul>`;

const cases: [what: string, path: string, wrong: string, right: string][] = [
  [
    "has a number that is none",
    "spells/call-wolf.html",
    "<table><tr><th>Slate</th><td>NaN Damage per hit</td></tr></table>",
    "<table><tr><th>Slate</th><td>106 health, up to 15 damage per hit</td></tr></table>",
  ],
  ["holds nothing", "quests.html", "<div></div>", rows("A Lamp for Bo")],
  [
    "says always beside a condition",
    "people/bo.html",
    '<h2>For sale</h2><p>Only during the quest "Light the Lamp".</p><p>Always in stock.</p>',
    "<h2>For sale</h2><p>Always in stock.</p><h2>Gifts</h2><p>Only once you've talked to Ann.</p>",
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
    "says always beside a condition",
    "items/cup.html",
    rows(
      "Westford <p>Chest. Appears after you talk to Ann.</p> <b>Always</b> <p>Crate</p> <b>5%</b>",
    ),
    rows("Westford <p>Chest</p> <b>Always</b> <p>Crate. Appears after you talk to Ann.</p>"),
  ],

  [
    "can't be had and names a source",
    "spells/light.html",
    `<p>You can't get this in version 1.</p>${rows("Bo <b>62</b> Diyuul")}`,
    `<p>You can't get this in version 1.</p>${rows("Light costs 5 mana")}`,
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
    rows("Old Cellar <p>The entrance is in West of Westford</p>"),
    rows("Old Cellar <p>The entrances are in Westford and west of Westford</p>"),
  ],
  [
    "breaks a sentence",
    "items/cup.html",
    "<p>Locks here are Easy or Easy.</p>",
    "<p>Locks here are Very Easy or Easy.</p>",
  ],
  [
    "breaks a sentence",
    "items/cup.html",
    "<p>Back after 1 days.</p>",
    "<p>Back after 11 days or 1 day.</p>",
  ],
  [
    "has a heading with nothing below it",
    "items/scrap.html",
    "<h2>Where to get it</h2><p>Westford</p><h2>Text</h2><div></div>",
    "<h2>Where to get it</h2><h3>Scrap</h3><p>Westford</p><h2>Map</h2><canvas></canvas>",
  ],
  [
    "lets a thing ask for something",
    "character/juggling.html",
    "<p>2 more items ask for 10 too.</p>",
    "<p>Bo pays you if you ask for it.</p>",
  ],
  [
    "leaves a line unfinished",
    "items/hat.html",
    rows("Raggy Clothing:.", "Hat"),
    rows("Clothing: a hat.", "Hat"),
  ],
  [
    "names a time that is no time",
    "people/bo.html",
    "<p>Midnight to midnight</p>",
    "<p>10:00 to 0:30</p><p>Day and night</p>",
  ],
  [
    // Screen readers read it, and nobody sees it.
    "puts the name of a row into a sentence",
    "items/cup.html",
    '<button aria-label="Show Near the start of the game on the map">1</button>',
    '<button aria-label="Map: near the start of the game">1</button>',
  ],
  [
    "ends without a full stop",
    "items/cup.html",
    "<p>In a chest. Only at night</p>",
    '<p>In a chest. Only at night.</p><p><a href="/places/westford">Westford</a>, in a chest</p>',
  ],
  [
    "has half a sentence",
    "creatures/wolf.html",
    "<p>In Westford. After you kill the first group.</p>",
    "<p>In Westford. After you kill the first group, a second one comes.</p>",
  ],
  [
    "leaves out a word",
    "people/bo.html",
    "<h2>Dialogue</h2><blockquote>Did you need something, ?</blockquote>",
    "<h2>Dialogue</h2><blockquote>Did you need something, lad/lass?</blockquote><p>+3 reputation, -5 with Ann.</p>",
  ],
  [
    "says a sentence twice",
    "creatures/wolf.html",
    "<p>Back after 1 day. Back after 1 day.</p>",
    "<p>Comes back after 1 day.</p><p>Comes back after 1 day.</p>",
  ],
  [
    "has an article before a name that has none",
    "items/contract.html",
    "<p>Bo gives you the Yugen's Contract.</p>",
    "<p>Bo gives you Yugen's Contract.</p><blockquote>I gave you the Yugen's Contract.</blockquote>",
  ],
];

for (const [what, path, wrong, right] of cases)
  test(`the build stops when a page ${what}: ${path}, ${wrong.slice(0, 40)}`, () => {
    expect(senseless(path, page(wrong))).toEqual([expect.stringContaining(what)]);
    expect(senseless(path, page(right))).toEqual([]);
  });

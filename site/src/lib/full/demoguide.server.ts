import type { Source } from "../../../../pipeline/src/publish/document.ts";
import { type Finds, links, type Part, partsOf } from "../guide/demo.ts";
import { picture } from "../pictures.ts";
import { guidePath } from "../site.ts";
import { creatures, itemAt, items, names, people } from "./documents.server.ts";
import { insidesOf } from "./insides.server.ts";
import { linked, type Piece } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf, questPhoto } from "./photos.server.ts";
import { damageAtStart, priceAt, rulesNumbers } from "./rules.server.ts";

const CAVE = "katsowa-coastal-cavern";
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]; // prettier-ignore
/** How many of a version surely lie where the guide says so. The build stops when that changes. */
function lying(
  address: string,
  name: string,
  kind: Source["kind"],
  from: string | null = null,
  at = CAVE,
) {
  // prettier-ignore
  const amounts = itemAt(address)
    .versions.filter((version) => version.name === name)
    .flatMap(({ sources }) => sources)
    .filter(
      (source) =>
        source.kind === kind &&
        source.chance.kind === "certain" &&
        (from === null || source.from === from) &&
        (source.place?.address === at || source.from === "Gekki's Cache"),
    )
    .map(({ count, amount }) => count * amount.from);
  if (amounts.length !== 1) throw new Error(`the Demo guide doesn't find ${name} where it says`);
  return amounts[0]!;
}
/** The damage of a new character with a weapon that no weapon of Hiamo beats, as the guide says. */
function strongest(address: string): string {
  const damage = damageAtStart(itemAt(address).versions[0]!)!;
  for (const { versions } of items.values())
    for (const version of versions)
      if (
        version.sources.some(({ kind, from }) => kind === "shop" && from === "Hiamo") &&
        Number(damageAtStart(version) ?? 0) >= Number(damage)
      )
        throw new Error(`Hiamo sells ${version.name}, which is stronger than ${address}`);
  return damage;
}
/** What money lies in something on one of the floating islands. */
function moneyFrom(from: string, side: string): string {
  const found = itemAt("diyuul")
    .versions.flatMap(({ sources }) => sources)
    .filter((source) => source.from === from && source.place?.name === `Floating island ${side} of Bisawa`); // prettier-ignore
  if (found.length !== 1) throw new Error(`the Demo guide doesn't find the money of ${from}`);
  const { from: least, to: most } = found[0]!.amount;
  return least === most ? `${least}` : `${least} to ${most}`;
}
function carrying(address: string): string {
  const texts = itemAt(address).versions[0]!.facts.effects.map(({ text }) => text);
  const [, more] = /^\+(\d+) Max Carry Weight/.exec(texts.join("\n")) ?? [];
  if (!more) throw new Error(`the Demo guide doesn't find how much ${address} carries`);
  return more;
}
/** How many seconds a version of a potion works. */
function lasting(address: string, name: string): string {
  const texts = itemAt(address)
    .versions.filter((version) => version.name === name)
    .flatMap(({ facts }) => facts.effects.map(({ text }) => text));
  const [, seconds] = /for (\d+) seconds/.exec(texts.join(" ")) ?? [];
  if (!seconds) throw new Error(`the Demo guide doesn't find how long ${name} lasts`);
  return seconds;
}
/** The guide sends players to Gekki with these kinds, because Hiamo pays half for them. */
const GEKKIS = /^(Light Armor|Heavy Armor|Backpack|.* (Scroll|Slate|Stave))$/;
function checkMerchants(): void {
  const [gekki, hiamo] = ["gekki", "hiamo"].map((address) => people.get(address)?.buys);
  if (!gekki?.takesStolen || !hiamo || hiamo.takesStolen || hiamo.money <= gekki.money)
    throw new Error("the Demo guide is wrong about what Gekki and Hiamo buy");
  for (const { type, versions } of items.values())
    for (const { name, facts, dealers } of versions) {
      if (!GEKKIS.test(type) || facts.value === 0 || facts.questItem) continue;
      const own = dealers.map(({ address }) => address);
      if (!own.includes("gekki") || own.includes("hiamo"))
        throw new Error(`the Demo guide is wrong about who pays more for ${name}`);
    }
}
const word = (count: number) => words[count] ?? `${count}`;

function finds(): Finds {
  const form = creatures.get("treasured-ogobi")?.forms[0];
  if (!form) throw new Error("the Demo guide doesn't find the Treasured Ogobi");
  const potion = ["potion-of-restore-health", "Potion of Lesser Restore Health"] as const;
  const speed = "potion-of-speed";
  lying(...potion, "container", "Gekki's Cache");
  checkMerchants();
  const rules = rulesNumbers();
  return {
    cacheMoney: `${lying("diyuul", "Diyuul", "container", "Gekki's Cache")}`,
    potions: word(lying(...potion, "lying")),
    barrelPotions: word(lying(...potion, "container", "Barrel")),
    mist: "50",
    ogobi: {
      level: `${form.level}`,
      health: `${form.health}`,
      potions: word(lying(speed, "Potion of Supreme Speed", "creature")),
    },
    scrolls: word(lying("scroll-of-ice-spike", "Scroll of Standard Ice Spike", "lying")),
    lockpicks: word(lying("lockpick", "Lockpick", "lying")),
    javak: { start: rules.javak.start, trained: rules.javak.seconds, skill: rules.javak.skill },
    greataxe: strongest("rusted-greataxe"),
    katana: damageAtStart(itemAt("rusted-katana").versions[0]!)!,
    arrows: `${lying("shell-arrow", "Shell Arrow", "lying")}`,
    looterPotions: word(lying(...potion, "body", "Dead Looter")),
    potion: rules.potion.price,
    heal: rules.heal,
    skeletonMoney: moneyFrom("Elf Skeleton", "southwest"),
    ogobiMoney: moneyFrom("Overburdened Treasured Ogobi", "southeast"),
    lockpick: rules.lockpick,
    backpack: priceAt("javak-leather-backpack", "Hiamo"),
    backpackWeight: carrying("scrap-leather-backpack"),
    levitations: word(lying("potion-of-levitation", "Potion of Standard Levitation", "creature")),
    poisons: word(lying("throwing-potion-of-poison", "Throwing Potion of Standard Poison", "creature")), // prettier-ignore
    slowfalls: word(lying("potion-of-lesser-slowfall", "Potion of Lesser Slowfall", "container", "Chest", "bisawa")), // prettier-ignore
    highSpeeds: word(lying(speed, "Potion of Supreme Speed", "body", null, "bisawa")),
    highLevitations: word(lying("potion-of-levitation", "Potion of Supreme Levitation", "creature", null, "bisawa")), // prettier-ignore
    levitationSeconds: lasting("potion-of-levitation", "Potion of Standard Levitation"),
    speedSeconds: lasting(speed, "Potion of Supreme Speed"),
  };
}

/** Our own captures. Those of the quest lie with it. */
const named = (name: string) =>
  name.startsWith("scene-")
    ? questPhoto(guidePath.split("/").at(-1)!, name)
    : { ...picture(name), width: 1280, height: 640 };
const pictureOf = ({ name, place, person, alt }: Part["pictures"][number]) => {
  const photo = place
    ? photosOf("place", place).scene
    : person
      ? photosOf("person", person).spot
      : undefined;
  if ((place || person) && !photo) throw new Error(`the Demo guide has no picture of ${alt}`);
  return { alt, ...(photo ?? named(name!)) };
};

/** The way through the Demo, with a link at each name where a part names it first. */
export function demoGuide() {
  let stations = 0;
  const parts = partsOf(finds()).map(
    ({ id, title, spot, pictures, portrait, text, list, sections, more }) => {
      // Only a place that a player walks to has a number, which stands on the map.
      const number = spot ? ++stations : undefined;
      const left = new Map(Object.entries(links));
      let stops = 0;
      const pieces = (line: string): Piece[] => {
        const found = linked(line, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
        for (const { href } of found)
          // The same page can have two names, such as one potion and several.
          for (const [name, own] of left) if (own === href) left.delete(name);
        return found;
      };
      return {
        id,
        number,
        title,
        spot,
        pictures: pictures.map(pictureOf),
        portrait: portrait && { ...picture(portrait.name), alt: portrait.alt },
        text: text.map(pieces),
        list: (list ?? []).map(([name, line]) => ({ name, pieces: pieces(line) })),
        sections: (sections ?? []).map(({ title: name, spot: stop, picture: shown, text = [], steps = [], rows = [], fold, more: others = [] }) => ({
          id: slug(name),
          title: name,
          spot: stop && { ...stop, label: `${number}${"abcdefghijkl"[stops++]}` },
          picture: shown && pictureOf(shown),
          text: text.map(pieces),
          steps: steps.map(pieces),
          rows: rows.map((row) => ({
            name: row.name,
            look: { src: named(row.picture).srcset.split(" ")[0]!, isScene: true as const },
            lines: row.lines.map(pieces),
          })),
          fold: fold && { id: slug(fold.title), ...fold },
          more: others,
        })), // prettier-ignore
        more: more ?? [],
      };
    },
  );
  const stops = parts.flatMap(({ sections }) => sections.flatMap(({ spot }) => spot ?? []));
  const insides = insidesOf([{ spots: stops.map(({ x, y, height, inside }) => ({ x, y: height, z: y, inside })) }]); // prettier-ignore
  return { parts, names, insides, scene: pictureOf({ name: "demo-beach", alt: "" }) };
}

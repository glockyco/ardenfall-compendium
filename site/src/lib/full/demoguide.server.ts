import type { Source } from "../../../../pipeline/src/publish/document.ts";
import { medals } from "./achievementlinks.server.ts";
import { type Finds, links, type Part, partsOf } from "../guide/demo.ts";
import { picture } from "../pictures.ts";
import { guidePath } from "../site.ts";
import { hoursAt } from "./days.server.ts";
import { itemAt, items, names, people, quests } from "./documents.server.ts";
import { textAbout } from "./houses.server.ts";
import { insidesOf } from "./insides.server.ts";
import { linked, type Piece } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf, questPhoto } from "./photos.server.ts";
import { damageAtStart, rulesNumbers } from "./rules.server.ts";

const CAVE = "katsowa-coastal-cavern";
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]; // prettier-ignore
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
  const potion = ["potion-of-restore-health", "Potion of Lesser Restore Health"] as const;
  lying(...potion, "container", "Gekki's Cache");
  checkMerchants();
  const rules = rulesNumbers();
  const day = (address: string, hour: number) => {
    const hours = hoursAt(address, hour);
    if (!hours) throw new Error(`the Demo guide doesn't find when ${address} is there`);
    return hours;
  };
  lying("scroll-of-charming", "Scroll of Charming", "container", "Gekki's Cache");
  const paid = quests.get(guidePath.split("/").at(-1)!)?.afterwards.flatMap(({ rewards }) => rewards) ?? []; // prettier-ignore
  const marksman = itemAt("old-shortbow").versions[0]!.facts.skill?.minimum;
  if (paid.length !== 1 || !marksman)
    throw new Error("the Demo guide doesn't find what Iago pays or what the Old Shortbow needs");
  return {
    marksman: `${marksman}`,
    hours: { stall: day("hiamo", 9), iago: day("iago-the-old", 9) },
    iago: paid[0]!.text,
    achievements: word(medals().length),
    cacheMoney: `${lying("diyuul", "Diyuul", "container", "Gekki's Cache")}`,
    potions: word(lying(...potion, "lying")),
    barrelPotions: word(lying(...potion, "container", "Barrel")),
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
    backpackWeight: carrying("scrap-leather-backpack"),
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
    ({ id, title, spot, pictures, portrait, text, hasMedals, sections, more }) => {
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
        medals: hasMedals ? medals() : [],
        sections: (sections ?? []).map(({ title: name, spot: stop, picture: shown, text = [], more: others = [] }) => ({
          id: slug(name),
          title: name,
          spot: stop && { ...stop, label: `${number}${"abcdefghijkl"[stops++]}` },
          picture: shown && pictureOf(shown),
          text: text.map(pieces),
          more: others,
        })), // prettier-ignore
        more: more ?? [],
      };
    },
  );
  const stops = parts.flatMap(({ sections }) => sections.flatMap(({ spot }) => spot ?? []));
  const insides = insidesOf([{ spots: stops.map(({ x, y, height, inside }) => ({ x, y: height, z: y, inside })) }]); // prettier-ignore
  // The guide names the sparks in the cave, and a reader who is hurt looks for the nearest.
  const signs = (textAbout(CAVE)?.helps?.rows ?? []).flatMap(({ isSpark, at }) =>
    isSpark ? at.map(([x, , y]) => ({ kind: "sparks", x, y, inside: CAVE })) : [],
  );
  return { parts, names, insides, signs, scene: pictureOf({ name: "demo-beach", alt: "" }) };
}

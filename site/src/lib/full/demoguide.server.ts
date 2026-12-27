import type { Source } from "../../../../pipeline/src/publish/document.ts";
import { type Finds, links, type Part, partsOf } from "../guide/demo.ts";
import { picture } from "../pictures.ts";
import { guidePath } from "../site.ts";
import type { CardItem } from "./cards.ts";
import { pictureOf as pictureOfItem } from "./cast.server.ts";
import { creatures, itemAt, names } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf, questPhoto } from "./photos.server.ts";
import { damageAtStart, rulesNumbers } from "./rules.server.ts";
import { idOf } from "./sources.ts";
import { iconUrl } from "./pictures.ts";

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
/** How many seconds a version of a potion works. */
function lasting(address: string, name: string): string {
  const texts = itemAt(address)
    .versions.filter((version) => version.name === name)
    .flatMap(({ facts }) => facts.effects.map(({ text }) => text));
  const [, seconds] = /for (\d+) seconds/.exec(texts.join(" ")) ?? [];
  if (!seconds) throw new Error(`the Demo guide doesn't find how long ${name} lasts`);
  return seconds;
}
function levelIn(creature: string, place: string): string {
  const level = creatures.get(creature)?.places.find((own) => own.place?.address === place)?.level;
  if (!level || level.from !== level.to)
    throw new Error(`the Demo guide doesn't find the level of ${creature}`);
  return `${level.from}`;
}
const word = (count: number) => words[count] ?? `${count}`;

function finds(): Finds {
  const form = creatures.get("treasured-ogobi")?.forms[0];
  if (!form) throw new Error("the Demo guide doesn't find the Treasured Ogobi");
  const potion = ["potion-of-restore-health", "Potion of Lesser Restore Health"] as const;
  const speed = "potion-of-speed";
  lying(...potion, "container", "Gekki's Cache");
  const rules = rulesNumbers();
  const moneyOf = (merchant: string) => {
    const found = rules.merchants.find(({ name }) => name === merchant);
    if (!found) throw new Error(`the Demo guide doesn't find the money of ${merchant}`);
    return found.money;
  };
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
    javak: rules.javak.seconds,
    potion: rules.potion.price,
    heal: rules.heal,
    hiamoMoney: moneyOf("Hiamo"),
    gekkiMoney: moneyOf("Gekki"),
    share: rules.sells.share,
    otherShare: rules.sells.other,
    levitations: word(lying("potion-of-levitation", "Potion of Standard Levitation", "creature")),
    poisons: word(lying("throwing-potion-of-poison", "Throwing Potion of Standard Poison", "creature")), // prettier-ignore
    slowfalls: word(lying("potion-of-lesser-slowfall", "Potion of Lesser Slowfall", "container", "Chest", "bisawa")), // prettier-ignore
    highSpeeds: word(lying(speed, "Potion of Supreme Speed", "body", null, "bisawa")),
    highLevitations: word(lying("potion-of-levitation", "Potion of Supreme Levitation", "creature", null, "bisawa")), // prettier-ignore
    levitationSeconds: lasting("potion-of-levitation", "Potion of Standard Levitation"),
    speedSeconds: lasting(speed, "Potion of Supreme Speed"),
    coratiba: levelIn("coratiba", "bisawa"),
  };
}

function cardOf([address, name]: [string, string]): CardItem {
  const item = itemAt(address);
  const version = item.versions.find((each) => each.name === name);
  if (!version) throw new Error(`the Demo guide doesn't find ${name}`);
  const photo = pictureOfItem(address);
  const damage = damageAtStart(version);
  return {
    name,
    href: `/items/${address}${item.versions.length > 1 ? `#${idOf(version)}` : ""}`,
    line: damage === null ? item.type : `${item.type}, ${damage} damage`,
    ...(photo ? { picture: photo, isCutout: true } : {}),
    icon: item.icon ? iconUrl(item.icon) : undefined,
    kind: "finds",
  };
}

/** Our own captures. Those of the quest lie with it. */
const named = (name: string) =>
  name.startsWith("scene-")
    ? questPhoto(guidePath.split("/").at(-1)!, name)
    : { ...picture(name), width: 1280, height: 640 };
const pictureOf = ({ name, place, alt }: Part["pictures"][number]) => {
  const photo = place ? photosOf("place", place).scene : undefined;
  if (place && !photo) throw new Error(`the Demo guide has no picture of ${place}`);
  return { alt, ...(photo ?? named(name!)) };
};

/** The way through the Demo, with a link at each name where a part names it first. */
export function demoGuide() {
  const parts = partsOf(finds()).map(
    ({ id, title, spot, pictures, portrait, text, list, gear, sections, more }, at) => {
      const left = new Map(Object.entries(links));
      const pieces = (line: string): Piece[] => {
        const found = linked(line, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
        for (const { href } of found)
          // The same page can have two names, such as one potion and several.
          for (const [name, own] of left) if (own === href) left.delete(name);
        return found;
      };
      return {
        id,
        number: at + 1,
        title,
        spot,
        pictures: pictures.map(pictureOf),
        portrait: portrait && { ...picture(portrait.name), alt: portrait.alt },
        text: text.map(pieces),
        list: (list ?? []).map(([name, line]) => ({ name, pieces: pieces(line) })),
        sections: (sections ?? []).map(({ title: name, text = [], steps = [], rows = [], fold, more: own = [] }) => ({
          id: slug(name),
          title: name,
          text: text.map(pieces),
          steps: steps.map(pieces),
          rows: rows.map((row) => ({
            name: row.name,
            look: { src: named(row.picture).srcset.split(" ")[0]!, isScene: true as const },
            lines: row.lines.map(pieces),
          })),
          fold: fold && { id: slug(fold.title), ...fold },
          more: own,
        })), // prettier-ignore
        gear: (gear ?? []).map(cardOf),
        more: more ?? [],
      };
    },
  );
  return { parts, names, scene: pictureOf({ name: "demo-beach", alt: "" }) };
}

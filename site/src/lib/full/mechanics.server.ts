import { itemUrl } from "./itemlinks.server.ts";
import { character } from "#lib/build.ts";
import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import { links, type TopicId, topicsOf } from "../guide/mechanics.ts";
import type { Icon } from "../../../../contract/generated/snapshot.ts";
import { shotWith } from "./shots.ts";
import type { CardItem } from "./cards.ts";
import type { MenuArt } from "../menu.ts";
import { lookOf, pictureOf } from "./cast.server.ts";
import { creatures, itemAt, items } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, type Look } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { picture } from "../pictures.ts";
import { rulesNumbers } from "./rules.server.ts";
import { levelsOf } from "./sources.ts";

const factsOf = (address: string): Facts => itemAt(address).versions[0]!.facts;
function sure<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`the documents don't say ${what}`);
  return value;
}
const stealthOf = (address: string) =>
  Number(sure(/^[\d.]+/.exec(factsOf(address).details.find(({ label }) => label === "Stealth attack")?.value ?? "")?.[0], `what a stealth attack with ${address} does`)); // prettier-ignore
const itemLook = (address: string) => sure(lookOf(address), `how ${address} looks`);
const faceOf = (kind: "person" | "creature", address: string): Look =>
  sure(figureOf(kind, photosOf(kind, address).cutout), `how ${address} looks`);
const wayTo = (address: string) => {
  const { name } = itemAt(address).versions[0]!;
  return { name, href: itemUrl({ name, address }), look: itemLook(address) };
};
/** What an attack of a creature does before armor. */
function attackOf(address: string, isHead = false) {
  const creature = sure(creatures.get(address), `who ${address} is`);
  const form = creature.forms[0]!;
  const hits = form.attacks.flatMap(({ damage, headDamage }) => (isHead ? headDamage : damage) ?? []); // prettier-ignore
  return {
    name: creature.name,
    href: `/creatures/${address}`,
    look: faceOf("creature", address),
    line: isHead ? "Headshot" : `Level ${form.level}`,
    damage: Math.max(...hits),
  };
}
const pieceOf = (address: string) => {
  const { physicalArmor, scale } = factsOf(address);
  return {
    armor: sure(physicalArmor, `the armor of ${address}`),
    scale: sure(scale, `how the armor of ${address} grows`),
  };
};
const setOf = (name: string, way: string, ...addresses: string[]) => ({
  name,
  way,
  pieces: addresses.map(pieceOf),
  look: itemLook(addresses[0]!),
});

/** What stands for a topic at the top and in the search: an item or a symbol of the game. */
type Emblem = Pick<CardItem, "kind" | "picture" | "isCutout" | "icon">;
const thing = (address: string): Emblem => {
  return { kind: "finds", picture: sure(pictureOf(address), `a picture of ${address}`), isCutout: true }; // prettier-ignore
};
const symbol = (icon: Icon | null | undefined, what: string): Emblem => ({
  kind: "finds",
  icon: iconUrl(sure(icon, `the symbol of ${what}`)),
});
/** The same as a small circle. */
const artOf = ({ picture: cutout, icon }: Emblem): MenuArt =>
  cutout ? { cutout, sun: "thing" } : { symbol: icon!, sun: "thing" };
const EMBLEMS: Record<TopicId, () => Emblem> = {
  controls: () => symbol(character.stats.find(({ id }) => id === "athletics")?.icon, "Athletics"),
  healing: () => symbol(itemAt("potion-of-restore-health").icon, "healing"),
  fighting: () => thing("rusted-katana"),
  armor: () => thing("reinforced-cuirass"),
  spells: () => thing("stave-of-frost-shot"),
  potions: () => symbol(itemAt("potion-of-speed").icon, "Speed"),
  lockpicking: () => symbol(itemAt("lockpick").icon, "a lockpick"),
  bounty: () => symbol(character.stats.find(({ id }) => id === "thievery")?.icon, "Thievery"),
  sneaking: () => symbol(character.stats.find(({ id }) => id === "stealth")?.icon, "Stealth"),
  night: () => thing("torch"),
  money: () => thing("diyuul"),
  levels: () => symbol(character.stats.find(({ id }) => id === "strength")?.icon, "Strength"),
};
const NAMES = Object.entries({
  ...links,
  Yogek: "/people/hermit-yogek",
  "first cave": "/places/katsowa-coastal-cavern",
  "A Lantern for the Sea": "/quests/a-lantern-for-the-sea",
}).map(([name, href]) => ({ name, href }));
/** A line of a drawing with its links. No drawing holds an address itself, because the full site loads its script too. */
const named = (text: string) => linked(text, NAMES);

/** Everything that the drawings show. The numbers that follow the character are worked out in the browser. */
function drawings() {
  const n = rulesNumbers();
  const bow = factsOf("old-shortbow");
  const katana = factsOf("rusted-katana");
  return {
    healing: {
      potion: {
        ...wayTo("potion-of-restore-health"),
        name: "Potion of Lesser Restore Health",
        effect: factsOf("potion-of-restore-health").effects[0]!,
        line: named(
          `In ${n.potion.seconds} seconds. ${n.potion.found} lie in the first cave. ${n.potion.price} Diyuul from Hiamo or Yogek`,
        ),
      },
      meat: { ...wayTo("meat"), name: "Common Meat", health: Number(n.food.meat) },
      anduli: { ...wayTo("anduli"), health: Number(n.food.anduli) },
      seconds: n.food.seconds,
      sparks: { name: "Glowing red sparks", look: { src: picture("red-sparks").src, isScene: true as const }, line: named("Each time you step into it, in the first cave") }, // prettier-ignore
      zoa: {
        name: "Zoa",
        href: "/people/zoa",
        look: faceOf("person", "zoa"),
        line: named(`${n.heal} Diyuul. Free after Between a rock and a hard place`),
      },
      chasa: {
        name: "Chasa's bed",
        href: "/people/chasa",
        look: faceOf("person", "chasa"),
        line: named(`${n.bed} Diyuul once your reputation is Accepted. Free after either quest`),
      },
    },
    hits: {
      katana: {
        ...wayTo("rusted-katana"),
        quick: sure(katana.damage, "what the katana does"),
        heavy: sure(katana.heavyAttackDamage, "what a heavy attack does"),
        scale: sure(katana.scale, "how the katana grows"),
        stealth: stealthOf("rusted-katana"),
      },
      bow: {
        ...wayTo("old-shortbow"),
        damage: sure(bow.shot, "what a shot does").damage,
        note: shotWith(sure(bow.shot, "what a shot does")),
        scale: sure(bow.scale, "how the bow grows"),
        stealth: stealthOf("old-shortbow"),
        head: n.headshot,
      },
    },
    armor: {
      least: n.armor.least / 100,
      sets: [
        setOf(
          "Reinforced",
          "You can find all of its pieces in the first cave.",
          "reinforced-cuirass",
          "reinforced-hood",
          "reinforced-greaves",
        ),
        setOf("Yanaki Hide", "Hiamo sells it, with different pieces each day.", ...["chestplate", "hood", "gloves", "greaves", "boots"].map((part) => `yanaki-hide-${part}`)), // prettier-ignore
        setOf("Yanaki Plate", "Hiamo sells it, with different pieces each day.", ...["chestplate", "helmet", "gloves", "greaves", "boots"].map((part) => `yanaki-plate-${part}`)), // prettier-ignore
      ],
      hits: [attackOf("lyken"), attackOf("dunokuno"), attackOf("kimashi"), attackOf("kimashi", true)], // prettier-ignore
    },
    casting: (
      [
        [
          "stave-of-frost-shot",
          "Stave",
          "Equip it like a weapon. Each mouse button casts one of its two spells.",
          "As long as you have Mana",
        ],
        ["scroll-of-ice-spike", "Scroll", "Put it on a number key and press the key.", "Once"],
        [
          "slate-of-summon-javak",
          "Slate",
          "Put it on a number key and press the key.",
          "As long as you have Mana",
        ],
      ] as const
    ).map(([address, name, cast, uses]) => {
      const { skill } = factsOf(address);
      const isAsked = skill !== null && skill.minimum > 0;
      return { name, example: wayTo(address), cast, uses, skill: isAsked ? `${skill.name} ${skill.minimum}` : "None" }; // prettier-ignore
    }),
    doses: {
      health: { ...wayTo("potion-of-restore-health"), seconds: Number(n.potion.seconds) },
      speed: { ...wayTo("potion-of-speed"), seconds: sure(factsOf("potion-of-speed").applies[0]?.seconds, "how long Speed lasts") }, // prettier-ignore
    },
    locks: {
      levels: ["Very Easy", "Easy"].filter((name) => [...items.values()].some(({ versions }) => versions.some(({ sources }) => sources.some(({ conditions }) => levelsOf(conditions).includes(name))))), // prettier-ignore
      icon: iconUrl(sure(itemAt("lockpick").icon, "how a lockpick looks")),
    },
    bounty: {
      ...n.bounties,
      ...n.guards,
      below: named(
        "The guards leave you alone. You can pay off your bounty by talking to Iago the Old or Delver Nisa, the guards of Bisawa.",
      ),
    },
    levels: n.levels,
  };
}

export interface ShownTopic {
  id: TopicId;
  title: string;
  advice: Piece[];
  lead: Piece[];
  notes: { id: string; title: string; pieces: Piece[] }[];
  emblem: Emblem;
  art: MenuArt;
}
export function mechanics() {
  const topics = topicsOf(rulesNumbers()).map(({ id, title, advice, lead, notes }): ShownTopic => {
    const left = new Map(Object.entries(links));
    const pieces = (text: string): Piece[] => {
      const found = linked(text, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
      for (const { text: name, href } of found) if (href) left.delete(name);
      return found;
    };
    return {
      id,
      title,
      advice: pieces(advice),
      lead: pieces(lead),
      notes: notes.map((note) => ({ id: note.id, title: note.title, pieces: pieces(note.text) })),
      emblem: EMBLEMS[id](),
      art: artOf(EMBLEMS[id]()),
    };
  });
  return {
    topics,
    drawings: drawings(),
    scene: { ...picture("rules"), width: 1920, height: 1080 },
  };
}
export type Drawings = ReturnType<typeof drawings>;

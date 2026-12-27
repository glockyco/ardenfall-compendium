import type { GuidePart, QuestGuide } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import { isDemo } from "#lib/build.ts";
import { islandsPath } from "#lib/guide/islands.ts";
import { guidePath, rulesPath } from "#lib/site.ts";
import { achievements, listPath, told } from "./achievementlinks.server.ts";
import type { CardItem } from "./cards.ts";
import { faceOf } from "./cast.server.ts";
import { creatures, names } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import type { Medal } from "./medal.ts";
import { achievementPhoto, photosOf } from "./photos.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { guideOf, type WayPart } from "./questguides.server.ts";

/** What the pipeline can't link, because it is a part of a page and no page. */
const parts = [
  { name: "Unblock the vent", href: `${guidePath}#vent` },
  { name: "bounty", href: `${rulesPath}#bounty` },
  ...(isDemo
    ? [
        { name: "first island", href: `${islandsPath}#northeast` },
        { name: "island southwest of Bisawa", href: `${islandsPath}#southwest` },
        { name: "highest island in the south", href: `${islandsPath}#south` },
        { name: "island in the southeast", href: `${islandsPath}#southeast` },
      ]
    : []),
];
const withParts = (pieces: Piece[]): Piece[] =>
  pieces.flatMap((piece) => (piece.href ? [piece] : linked(piece.text, parts)));
/** An island is more to the point than the village in its name. */
function linkedTitle({ name, title }: WayPart): Piece[] {
  const own = linked(name, parts);
  return own.some(({ href }) => href) ? own : title;
}
const linkedIn = (part: WayPart): WayPart => ({
  ...part,
  title: linkedTitle(part),
  texts: part.texts.map((text) => ({ ...text, pieces: withParts(text.pieces) })),
  parts: part.parts.map(linkedIn),
  folds: part.folds.map(linkedIn),
});

const NOTHING: Omit<QuestGuide, "steps"> = { roles: [], intro: [], glance: [], endings: [], shared: [], changes: [], problems: [] }; // prettier-ignore
function wayOf(address: string, guide: QuestGuide) {
  const way = guideOf({ address, leadsTo: [], steps: [], guide }, undefined)!;
  return {
    ground: way.ground,
    glance: way.glance.map(({ label, pieces }) => ({ label: label ?? "", value: withParts(pieces) })), // prettier-ignore
    steps: way.steps.map(linkedIn),
    problems: way.problems,
  };
}

const medals = () =>
  achievements.map(({ address, name, line, href, icon, tone }): Medal => ({ address, name, line, href, icon, tone })); // prettier-ignore

export function overview() {
  if (!told) throw new Error("the documents hold no achievements");
  const steps: readonly GuidePart[] = told.steps;
  return {
    listPath,
    opening: told.intro.map(piecesOf),
    medals: medals(),
    way: wayOf("list", { ...NOTHING, steps }),
    names,
  };
}

/** The achievement for a level also shows what each creature gives for it. */
const LEVEL = "LEVEL_TO_3";
/** Where its head is in the picture, in percent from the top. */
const HEAD = 22;
/** It is worth a kill, but killing it ends its quest. */
const NEVER = "giant-creature";
const beasts = (): CardItem[] =>
  [...creatures.values()]
    .filter(({ address }) => address !== NEVER)
    .map(({ address, name, forms }) => ({
      picture: faceOf("creature", address),
      xp: Math.max(...forms.map(({ experience }) => experience ?? 0)),
      card: { kind: "creatures", name, href: `/creatures/${address}` },
    }))
    .toSorted((a, b) => b.xp - a.xp || a.card.name.localeCompare(b.card.name, "en"))
    .map(({ picture, xp, card }) => ({ ...card, line: `${xp} XP`, ...(picture ? { picture, isCutout: true } : {}) })); // prettier-ignore

export type Entry = ReturnType<typeof achievementPage>;
export function achievementPage(address: string) {
  const own = told?.all.find((one) => one.address === address);
  if (!own?.guide) throw new Error(`the achievement ${address} has no guide of its own`);
  const { icon, name } = achievements.find((one) => one.address === address)!;
  const isLevel = own.key === LEVEL;
  return {
    listPath,
    address,
    name,
    icon,
    scene: isLevel
      ? { ...photosOf("creature", "kimashi").scene!, focus: HEAD }
      : achievementPhoto(address, "scene"),
    intro: own.guide.intro.map((text) => withParts(piecesOf(text))),
    way: wayOf(address, own.guide),
    beasts: isLevel ? beasts() : [],
    all: medals(),
    names,
  };
}

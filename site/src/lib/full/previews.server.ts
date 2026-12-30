// The picture that chat apps and search engines show beside a link: what stands at the head of the page, in the format
// that all of them can read. A page without a picture gets the one of the whole site.
import sharp, { type OverlayOptions, type Sharp } from "sharp";
import { character, isIndexed } from "#lib/build.ts";
import type { MenuArt, MenuEntry } from "#lib/menu.ts";
import { achievementPage } from "./achievements.server.ts";
import { pictureOf } from "./cast.server.ts";
import { ground, type Rgb } from "./contrast.ts";
import { homeScene } from "./creatures.server.ts";
import {
  creatures,
  factions,
  items,
  people,
  placeDocuments,
  quests,
  spells,
  tilePath,
  worldMap,
} from "./documents.server.ts";
import { drawn } from "./drawings.server.ts";
import { pictureFor, questions } from "./lore.server.ts";
import { menuParts } from "./menu.server.ts";
import { backdropOf } from "./people.server.ts";
import type { Photo } from "./photos.ts";
import { photoFiles, photosOf } from "./photos.server.ts";
import { hasSharedScene, sceneAt } from "./quests.server.ts";
import { iconUrl } from "./pictures.ts";
import { placeCard } from "./placeviews.server.ts";

const [WIDTH, HEIGHT] = [1200, 630];

type Art = Pick<MenuArt, "scene" | "cutout" | "sun" | "isStanding" | "symbol" | "medals" | "tone">;
/** What a preview shows, and its name for readers who can't see it. */
interface Preview {
  name: string;
  art: Art | "map";
}

const { first, groups } = menuParts();
const menu = new Map<string, MenuEntry>(
  [...first, ...groups.flatMap(({ entries }) => entries)].map((entry) => [entry.href, entry]),
);

const iconOf = (icon: Parameters<typeof iconUrl>[0] | null): Art =>
  icon ? { symbol: iconUrl(icon), sun: "thing" } : {};
const sceneOf = (scene: Photo | undefined): Art => (scene ? { scene } : {});
const figureOf = (
  kind: "person" | "creature",
  scene: Photo | undefined,
  cutout: Photo | undefined,
): Art => ({
  ...sceneOf(scene),
  ...(cutout && { cutout, sun: kind }),
  ...(kind === "person" && { isStanding: true }),
});

/** The pages of one kind, by the first part of their address. */
const kinds: Record<string, (address: string) => Preview | undefined> = {
  items(address) {
    const item = items.get(address);
    if (!item) return undefined;
    const cutout = pictureOf(address);
    return { name: item.name, art: cutout ? { cutout, sun: "thing" } : iconOf(item.icon) };
  },
  places: (address) => ({
    name: placeDocuments.get(address)?.name ?? placeCard(address).name,
    art: sceneOf(photosOf("place", address).scene),
  }),
  people(address) {
    const person = people.get(address);
    if (!person) return undefined;
    const { cutout } = photosOf("person", address);
    return { name: person.name, art: figureOf("person", backdropOf(person), cutout) };
  },
  creatures(address) {
    const creature = creatures.get(address);
    if (!creature) return undefined;
    const { cutout } = photosOf("creature", address);
    return { name: creature.name, art: figureOf("creature", homeScene(creature), cutout) };
  },
  spells(address) {
    const spell = spells.get(address);
    if (!spell) return undefined;
    const { scene } = photosOf("spell", address);
    return { name: spell.name, art: scene ? { scene } : iconOf(spell.icon) };
  },
  quests(address) {
    const quest = quests.get(address);
    if (!quest) return undefined;
    const around = sceneAt(quest);
    if (around && !hasSharedScene(quest)) return { name: quest.name, art: { scene: around } };
    const [start] = quest.starts;
    const kind = start?.page?.kind ?? "person";
    const { cutout } = photosOf(kind, start?.page?.address ?? "");
    return { name: quest.name, art: figureOf(kind, around, cutout) };
  },
  factions(address) {
    const faction = factions.get(address);
    return faction && { name: faction.name, art: iconOf(faction.icon) };
  },
  character(address) {
    const stat = character.stats.find((each) => each.address === address);
    return stat && { name: stat.name, art: iconOf(stat.icon) };
  },
  lore(address) {
    const question = questions.get(address);
    return question && { name: question.title, art: { scene: pictureFor(question) } };
  },
  achievements(address) {
    const { name, scene } = achievementPage(address);
    return { name, art: { scene } };
  },
};

function shownOn(path: string): Preview | undefined {
  if (path === "/map") return { name: "Map of the world", art: "map" };
  const entry = menu.get(path);
  if (entry) return entry;
  const [, kind, address, ...rest] = path.split("/");
  const found = address && rest.length === 0 ? kinds[kind!]?.(address) : undefined;
  if (!found || found.art === "map") return found;
  const { scene, cutout, symbol } = found.art;
  return scene || cutout || symbol ? found : undefined;
}

/** The preview of a page. Undefined for one that has only the picture of the site, or that nobody may share. */
export function previewOf(path: string): { src: string; alt: string } | undefined {
  const shown = isIndexed ? shownOn(path) : undefined;
  return shown && { src: `/previews${path}.jpg`, alt: shown.name };
}

// The sizes are those of a tile in the menu, `MenuArt.svelte`. The sun stands in the middle, because no name is below it.
const UNIT = HEIGHT / 100;
const SUN = 76 * UNIT;
/** `--sun-person`, `--sun-creature`, `--sun-thing` and `--panel-raised` of app.css, and the glow on a sun. */
const suns: Record<NonNullable<Art["sun"]>, Rgb> = {
  person: [0x9c, 0x2f, 0x29],
  creature: [0xb9, 0x56, 0x2b],
  thing: [0x5d, 0x3a, 0x6e],
};
const panel = "#462026";
const SEA = "#173f46";
const glow: Rgb = [0xff, 0xc0, 0x8a];
const rgb = (color: Rgb) => `rgb(${color.map(Math.round).join(",")})`;
const mixed = (color: Rgb, other: Rgb, share: number) =>
  rgb(color.map((value, at) => value * share + other[at]! * (1 - share)) as Rgb);
const svg = (width: number, height: number, content: string) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`,
  );

function sourceOf({ src }: Photo): string {
  const file = photoFiles.get(src);
  if (!file) throw new Error(`there is no picture ${src}`);
  return file.source;
}

/** A layer goes straight into the next picture, so making its file small would be work for nothing. */
const layer = (picture: Sharp): Promise<Buffer> => picture.png({ compressionLevel: 0 }).toBuffer();

/** The part of a scene that has the format of a preview, without the empty sky above it. */
function sceneLayer(photo: Photo): Promise<Buffer> {
  const top = Math.round(photo.height * (photo.sky ?? 0));
  const free = photo.height - top;
  const width = Math.min(photo.width, Math.round((free * WIDTH) / HEIGHT));
  const height = Math.min(free, Math.round((photo.width * HEIGHT) / WIDTH));
  // The focus of someone with a sky above them already leaves it out.
  const focus = photo.sky ? 50 : (photo.focus ?? 50);
  return layer(
    sharp(sourceOf(photo))
      .extract({
        left: Math.round((photo.width - width) / 2),
        top: top + Math.round(((free - height) * focus) / 100),
        width,
        height,
      })
      .resize(WIDTH, HEIGHT),
  );
}

function backLayer(tone = panel): Buffer {
  return svg(
    WIDTH,
    HEIGHT,
    `<radialGradient id="a" cx="50%" cy="36%" r="75%"><stop offset="30%" stop-color="${tone}"/><stop offset="95%" stop-color="${rgb(ground)}"/></radialGradient><rect width="100%" height="100%" fill="url(#a)"/>`,
  );
}

function sunLayer(sun: NonNullable<Art["sun"]>): OverlayOptions {
  const color = suns[sun];
  const size = Math.round(SUN);
  return {
    input: svg(
      size,
      size,
      `<linearGradient id="a" x2="0" y2="1"><stop offset="0" stop-color="${mixed(color, glow, 0.78)}"/><stop offset="45%" stop-color="${rgb(color)}"/><stop offset="1" stop-color="${mixed(color, ground, 0.62)}"/></linearGradient><circle cx="50%" cy="50%" r="50%" fill="url(#a)"/>`,
    ),
    left: Math.round((WIDTH - size) / 2),
    top: Math.round((HEIGHT - size) / 2),
  };
}

/** Puts a picture into the middle, or on the lower edge. */
async function placed(input: Buffer, isStanding = false): Promise<OverlayOptions> {
  const { width, height } = await sharp(input).metadata();
  return {
    input,
    left: Math.round((WIDTH - width) / 2),
    top: isStanding ? HEIGHT - height : Math.round((HEIGHT - height) / 2),
  };
}

async function cutoutLayer(photo: Photo, { sun, isStanding }: Art): Promise<OverlayOptions> {
  const isWide = photo.width > photo.height;
  const [width, height] = photo.isAcross
    ? [WIDTH, 1.3 * SUN]
    : isStanding
      ? [WIDTH, (isWide ? 76 : 94) * UNIT]
      : [(isWide ? 120 : 100) * UNIT, (isWide ? 74 : 84) * UNIT];
  const picture = sharp(sourceOf(photo)).ensureAlpha().resize(Math.round(width), Math.round(height), { fit: "inside" }); // prettier-ignore
  const lift = photo.isAcross || sun === "creature" ? (photo.lift ?? 1) : 1;
  if (lift > 1) picture.linear([lift, lift, lift, 1], [0, 0, 0, 0]);
  const drawnUp = await layer(picture);
  if (!photo.isAcross) return placed(drawnUp, isStanding);
  // Its corners are empty, and a picture has to fit into the preview.
  const turned = await layer(sharp(drawnUp).rotate(40, { background: "#0000" }));
  return placed(
    await layer(sharp(turned).trim().resize(WIDTH, Math.round(96 * UNIT), { fit: "inside", withoutEnlargement: true })), // prettier-ignore
  );
}

/** Three icons of achievements, the middle one in front. */
async function medalLayers(medals: readonly string[]): Promise<OverlayOptions[]> {
  const layers = await Promise.all(
    medals.map(async (src, at) => {
      const size = at === 1 ? 380 : 300;
      const round = svg(size, size, `<circle cx="50%" cy="50%" r="50%"/>`);
      const file = photoFiles.get(src);
      if (!file) throw new Error(`there is no picture ${src}`);
      const input = await layer(sharp(file.source).resize(size, size).composite([{ input: round, blend: "dest-in" }])); // prettier-ignore
      return { input, left: Math.round(WIDTH / 2 + (at - 1) * 310 - size / 2), top: Math.round((HEIGHT - size) / 2) }; // prettier-ignore
    }),
  );
  return [layers[0]!, layers[2]!, layers[1]!];
}

/** The whole world map. */
async function mapLayers(): Promise<OverlayOptions[]> {
  const { west, east, south, north, tileSize, minZoom, maxZoom, tiles } = worldMap;
  const scale = Math.min(WIDTH / (east - west), HEIGHT / (north - south));
  const zoom = Math.min(maxZoom, Math.max(minZoom, Math.ceil(Math.log2(scale))));
  const side = (tileSize / 2 ** zoom) * scale;
  const spots = tiles.flatMap((tile) => {
    const [level, x, y] = tile.split("/").map(Number) as [number, number, number];
    const left = Math.round(WIDTH / 2 - ((west + east) / 2) * scale + x * side);
    const top = Math.round(HEIGHT / 2 + ((south + north) / 2) * scale - (y + 1) * side);
    const isSeen = left < WIDTH && top < HEIGHT && left + side > 0 && top + side > 0;
    return level === zoom && isSeen ? [{ tile, left, top }] : [];
  });
  return Promise.all(
    spots.map(async ({ tile, left, top }) => ({
      input: await layer(sharp(tilePath(tile)).resize(Math.ceil(side), Math.ceil(side))),
      left,
      top,
    })),
  );
}

/** Draws the preview of a page. */
export async function drawPreview(path: string): Promise<Buffer> {
  const shown = shownOn(path);
  if (!shown) throw new Error(`the page ${path} has no picture of its own`);
  const { art } = shown;
  const jpeg = (input: Buffer, layers: OverlayOptions[]) =>
    sharp(input).composite(layers).flatten({ background: rgb(ground) }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(); // prettier-ignore
  if (art === "map") return jpeg(backLayer(SEA), await mapLayers());
  const { scene, cutout, sun, symbol, medals, tone } = art;
  const layers: OverlayOptions[] = sun ? [sunLayer(sun)] : [];
  if (cutout) layers.push(await cutoutLayer(cutout, art));
  else if (symbol) {
    const drawing = await drawn(symbol);
    layers.push(await placed(await layer(drawing.resize(300, 300, { fit: "inside" })))); // prettier-ignore
  }
  if (medals) layers.push(...(await medalLayers(medals)));
  return jpeg(scene ? await sceneLayer(scene) : backLayer(tone), layers);
}

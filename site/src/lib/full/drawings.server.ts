import sharp, { type Sharp } from "sharp";
import { character } from "#lib/build.ts";
import { contrast, ground, ink, meanOf, type Rgb } from "./contrast.ts";
import {
  creation,
  enchantmentGroups,
  factions,
  imagePath,
  items,
  spells,
  states,
} from "./documents.server.ts";
import { iconUrl, picturesOf } from "./pictures.ts";

/** The game's own drawings by the address of their file, each with the hash of its source. */
export const drawings = new Map([
  ...[...items.values()].flatMap((document) => [...picturesOf(document)]),
  ...[
    ...spells.values(),
    ...factions.values(),
    ...states.values(),
    ...enchantmentGroups,
    ...character.stats,
    ...creation.traits,
  ].flatMap(({ icon }) => (icon ? [[iconUrl(icon), icon.sha256] as const] : [])),
]);

/** The drawing at an address, as the site shows it. */
export async function drawn(url: string): Promise<Sharp> {
  const sha256 = drawings.get(url);
  if (!sha256) throw new Error(`no document shows ${url}`);
  const tint = /-([0-9a-f]{8})\.webp$/i.exec(url)?.[1];
  const picture = sharp(imagePath(sha256)).ensureAlpha();
  if (!tint) return picture.resize(1000, 1000, { fit: "inside", withoutEnlargement: true });
  // The game multiplies a white drawing with the colour of the item.
  const colour = [0, 2, 4, 6].map((at) => parseInt(tint.slice(at, at + 2), 16) / 255);
  return standOut(
    sharp(
      await picture
        .resize(192, 192, { fit: "contain", background: "#0000" })
        .linear(colour, [0, 0, 0, 0])
        // It goes straight into the next picture, so it needn't be small.
        .png({ compressionLevel: 0 })
        .toBuffer(),
    ),
  );
}

/** A few drawings are as dark as the page. They get lighter until they have 4.5 to 1 against it,
 * because their lines are thin. */
async function standOut(drawing: Sharp): Promise<Sharp> {
  const pixels = await drawing.clone().raw().toBuffer();
  const mean = meanOf(pixels);
  const lighter = (share: number) =>
    mean.map((value, at) => value * (1 - share) + ink[at]! * share) as Rgb;
  let share = 0;
  while (share < 1 && contrast(lighter(share), ground) < 4.5) share += 0.05;
  if (share === 0) return drawing;
  return drawing.linear(
    [1 - share, 1 - share, 1 - share, 1],
    [...ink.map((value) => value * share), 0],
  );
}

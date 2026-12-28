import sharp, { type Sharp } from "sharp";
import { character } from "#lib/build.ts";
import { contrast, ground, ink, meanOf, type Rgb } from "#lib/full/contrast.ts";
import {
  creation,
  factions,
  imagePath,
  items,
  spells,
  states,
} from "#lib/full/documents.server.ts";
import { iconUrl, picturesOf } from "#lib/full/pictures.ts";

export const prerender = true;

const sources = new Map([
  ...[...items.values()].flatMap((document) => [...picturesOf(document)]),
  ...[
    ...spells.values(),
    ...factions.values(),
    ...states.values(),
    ...character.stats,
    ...creation.traits,
  ].flatMap(({ icon }) => (icon ? [[iconUrl(icon), icon.sha256] as const] : [])),
]);

export const entries = () => [...sources.keys()].map((url) => ({ file: url.split("/").at(-1)! }));

export async function GET({ params: { file } }: { params: { file: string } }) {
  const sha256 = sources.get(`/pictures/${file}`);
  if (!sha256) throw new Error(`no document shows ${file}`);
  const tint = /-([0-9a-f]{8})\.webp$/i.exec(file)?.[1];
  const picture = sharp(imagePath(sha256)).ensureAlpha();
  if (tint) {
    // The game multiplies a white drawing with the colour of the item.
    const colour = [0, 2, 4, 6].map((at) => parseInt(tint.slice(at, at + 2), 16) / 255);
    const drawing = sharp(
      await picture
        .resize(192, 192, { fit: "contain", background: "#0000" })
        .linear(colour, [0, 0, 0, 0])
        .png()
        .toBuffer(),
    );
    return answer(await standOut(drawing));
  } else picture.resize(1000, 1000, { fit: "inside", withoutEnlargement: true });
  return answer(picture);
}

const answer = async (picture: Sharp) =>
  new Response(new Uint8Array(await picture.webp({ quality: 85 }).toBuffer()), {
    headers: { "Content-Type": "image/webp" },
  });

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

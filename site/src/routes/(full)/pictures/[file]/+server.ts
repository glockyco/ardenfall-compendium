import sharp from "sharp";
import { imagePath, items } from "#lib/full/documents.server.ts";
import { picturesOf } from "#lib/full/pictures.ts";

export const prerender = true;

const sources = new Map([...items.values()].flatMap((document) => [...picturesOf(document)]));

export const entries = () => [...sources.keys()].map((url) => ({ file: url.split("/").at(-1)! }));

export async function GET({ params: { file } }: { params: { file: string } }) {
  const sha256 = sources.get(`/pictures/${file}`);
  if (!sha256) throw new Error(`no document shows ${file}`);
  const tint = /-([0-9a-f]{8})\.webp$/i.exec(file)?.[1];
  const picture = sharp(imagePath(sha256)).ensureAlpha();
  if (tint) {
    // The game multiplies a white drawing with the colour of the item.
    const colour = [0, 2, 4, 6].map((at) => parseInt(tint.slice(at, at + 2), 16) / 255);
    picture
      .resize(192, 192, { fit: "contain", background: "#0000", withoutEnlargement: true })
      .linear(colour, [0, 0, 0, 0]);
  } else picture.resize(1000, 1000, { fit: "inside", withoutEnlargement: true });
  return new Response(new Uint8Array(await picture.webp({ quality: 85 }).toBuffer()), {
    headers: { "Content-Type": "image/webp" },
  });
}

import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { photoFiles } from "#lib/full/photos.server.ts";
import { searchIndex } from "#lib/full/search.server.ts";

// The build follows the pictures in the pages, so it makes only those that a page shows, and those of the search.
// The guessing game shows a picture only once its turn comes, so all of its pictures are named here.
// It finds a clip only by the link for readers without scripts, which leads to one of its two formats.
export const prerender = true;
export const entries = () =>
  [
    // The guide to the Demo also shows pictures of the site itself, which are no photos.
    ...searchIndex().icons.flatMap((icon) => typeof icon !== "string" && photoFiles.has(icon.src) ? [icon.src] : []), // prettier-ignore
    ...[...photoFiles].flatMap(([url, { width, keep }]) =>
      (width === undefined && !keep) || url.startsWith("/photos/guesses/") ? [url] : [],
    ),
  ].map((url) => ({ file: url.replace("/photos/", "") }));

export async function GET({ params: { file } }: { params: { file: string } }) {
  const known = photoFiles.get(`/photos/${file}`);
  if (!known) throw new Error(`there is no picture ${file}`);
  if (known.keep) {
    const { width, height, left } = known.keep;
    const part = sharp(known.source).extract({ left, top: 0, width, height });
    const data = await part.jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/jpeg" } });
  }
  if (known.width === undefined)
    return new Response(new Uint8Array(await readFile(known.source)), {
      headers: { "Content-Type": `video/${file.split(".").at(-1)}` },
    });
  const picture = sharp(known.source).resize({ width: known.width, withoutEnlargement: true });
  // A higher effort takes much longer and saves next to nothing.
  const data = await picture.avif({ quality: 50, effort: 2 }).toBuffer();
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/avif" },
  });
}

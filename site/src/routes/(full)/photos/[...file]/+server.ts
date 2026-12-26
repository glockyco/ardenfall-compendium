import sharp from "sharp";
import { photoFiles } from "#lib/full/photos.server.ts";
import { searchIndex } from "#lib/full/search.server.ts";

// The build follows the pictures in the pages, so it makes only those that a page shows, and those of the search.
export const prerender = true;
export const entries = () =>
  searchIndex().icons.flatMap((icon) =>
    typeof icon === "string" ? [] : [{ file: icon.src.replace("/photos/", "") }],
  );

export async function GET({ params: { file } }: { params: { file: string } }) {
  const known = photoFiles.get(`/photos/${file}`);
  if (!known) throw new Error(`there is no picture ${file}`);
  const picture = sharp(known.source).resize({ width: known.width, withoutEnlargement: true });
  // A higher effort takes much longer and saves next to nothing.
  const data = await picture.avif({ quality: 50, effort: 2 }).toBuffer();
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/avif" },
  });
}

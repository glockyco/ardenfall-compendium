import { drawings, drawn } from "#lib/full/drawings.server.ts";

export const prerender = true;
export const entries = () => [...drawings.keys()].map((url) => ({ file: url.split("/").at(-1)! }));

export async function GET({ params: { file } }: { params: { file: string } }) {
  const picture = await drawn(`/pictures/${file}`);
  return new Response(new Uint8Array(await picture.webp({ quality: 85 }).toBuffer()), {
    headers: { "Content-Type": "image/webp" },
  });
}

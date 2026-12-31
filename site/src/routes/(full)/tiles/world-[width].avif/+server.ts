import { drawWorld } from "#lib/full/worldpicture.server.ts";

// The build finds the widths in the page that shows them.
export const prerender = true;

export const GET = async ({ params: { width } }: { params: { width: string } }) =>
  new Response(new Uint8Array(await drawWorld(Number(width))), {
    headers: { "Content-Type": "image/avif" },
  });

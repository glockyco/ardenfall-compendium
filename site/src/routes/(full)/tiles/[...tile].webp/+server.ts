import { readFile } from "node:fs/promises";
import { tilePath, worldMap } from "#lib/full/documents.server.ts";

export const prerender = true;
export const entries = () => worldMap.tiles.map((tile) => ({ tile }));

export const GET = async ({ params: { tile } }: { params: { tile: string } }) =>
  new Response(new Uint8Array(await readFile(tilePath(tile))), {
    headers: { "Content-Type": "image/webp" },
  });

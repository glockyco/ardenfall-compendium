import { readFile } from "node:fs/promises";
import { interiorMaps, shapesPath } from "#lib/full/documents.server.ts";

export const prerender = true;
export const entries = () => [...interiorMaps.keys()].map((address) => ({ address }));

/** The shapes of the ground of an interior. */
export const GET = async ({ params: { address } }: { params: { address: string } }) =>
  new Response(await readFile(shapesPath(address), "utf8"), {
    headers: { "Content-Type": "application/json" },
  });

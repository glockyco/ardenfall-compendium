import { readFile } from "node:fs/promises";
import { interiorMaps, shapesPath } from "#lib/full/documents.server.ts";

export const prerender = true;
export const entries = () =>
  [...interiorMaps.values()].flatMap(({ address, sure, all }) =>
    Object.entries({ sure, all }).flatMap(([ground, drawing]) =>
      drawing ? [{ address, ground }] : [],
    ),
  );

/** The shapes of the ground of an interior. */
export const GET = async ({
  params: { address, ground },
}: {
  params: { address: string; ground: string };
}) =>
  new Response(await readFile(shapesPath(address, ground), "utf8"), {
    headers: { "Content-Type": "application/json" },
  });

import { readFile } from "node:fs/promises";
import { floorPath, interiorMaps } from "#lib/full/documents.server.ts";

export const prerender = true;
export const entries = () =>
  [...interiorMaps.values()].flatMap(({ address, sure, all }) =>
    Object.entries({ sure, all }).flatMap(([name, drawing]) =>
      Array.from({ length: drawing?.floors ?? 0 }, (_, at) => ({
        address,
        floor: `${name}-${at}`,
      })),
    ),
  );

export const GET = async ({
  params: { address, floor },
}: {
  params: { address: string; floor: string };
}) =>
  new Response(new Uint8Array(await readFile(floorPath(address, floor))), {
    headers: { "Content-Type": "image/webp" },
  });

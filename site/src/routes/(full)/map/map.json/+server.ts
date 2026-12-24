import { worldMap } from "#lib/full/documents.server.ts";

export const prerender = true;

/** Which tiles there are, for the maps of the item pages. */
export const GET = () => Response.json(worldMap);

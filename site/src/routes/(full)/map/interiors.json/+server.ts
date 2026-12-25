import { insides } from "#lib/full/marks.server.ts";

export const prerender = true;

/** The interiors with their marks. The map loads them when a reader searches or opens one. */
export const GET = () => Response.json(insides());

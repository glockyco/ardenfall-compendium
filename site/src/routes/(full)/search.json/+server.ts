import { searchIndex } from "#lib/full/search.server.ts";

export const prerender = true;
export const GET = () => Response.json(searchIndex());

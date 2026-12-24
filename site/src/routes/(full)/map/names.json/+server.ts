import { markRows } from "#lib/full/marks.server.ts";

export const prerender = true;

/** The names of unconfirmed places. The map draws all names once, before it knows what a reader chooses. */
export const GET = () =>
  Response.json(
    markRows()
      .filter(({ kind, unconfirmed }) => unconfirmed && (kind === "places" || kind === "interiors"))
      .map(({ name }) => name),
  );

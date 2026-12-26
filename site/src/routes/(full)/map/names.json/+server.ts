import { markRows } from "#lib/full/marks.server.ts";

export const prerender = true;

/** The names that the page doesn't bring: of unconfirmed places and of things worth looking for. The map draws all once. */
export const GET = () =>
  Response.json(
    markRows()
      .filter(
        ({ kind, unconfirmed, isNotable }) =>
          isNotable || (unconfirmed && (kind === "places" || kind === "interiors")),
      )
      .map(({ name }) => name),
  );

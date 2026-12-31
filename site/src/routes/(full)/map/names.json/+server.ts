import { markRows } from "#lib/full/marks.server.ts";

export const prerender = true;

/** The names that the page doesn't bring, which are those of things worth looking for. The map draws all once. */
export const GET = () =>
  Response.json(
    markRows()
      .filter(({ isNotable }) => isNotable)
      .map(({ name }) => name),
  );

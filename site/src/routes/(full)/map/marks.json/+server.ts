import { markRows } from "#lib/full/marks.server.ts";
import { kinds } from "#lib/full/marks.ts";

export const prerender = true;

/** The rows that the page itself doesn't hold. */
export const GET = () =>
  Response.json(
    markRows().filter(
      ({ kind, unconfirmed }) => unconfirmed || !kinds.find(({ id }) => id === kind)?.first,
    ),
  );

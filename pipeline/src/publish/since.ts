import type { Moment } from "./document.ts";

// The site uses these in the browser too, so they stand apart from what needs Node.

/** `once you have lit the lamp`, or `after a choice in the quest "The Lamp"` for a clause that keeps a secret. */
export const since = (clause: string, secret: string | null): string =>
  `${secret === null ? "once" : "after"} ${clause}`;

/** The same for a condition. Null when we only know that it comes later. */
export const sinceMoment = ({
  clause,
  secret,
}: Pick<Moment, "clause" | "secret">): string | null =>
  clause === null ? null : since(clause, secret);

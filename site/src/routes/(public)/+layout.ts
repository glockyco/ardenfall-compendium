import { full } from "#lib/build.ts";

export const prerender = true;
// A page that needs scripts turns this on for itself. The full compendium has a search on every page.
export const csr = full;

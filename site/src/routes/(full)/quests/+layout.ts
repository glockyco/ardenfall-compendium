import { isProtected } from "#lib/build.ts";

/** The public site tells of the only quest of the Demo in its guide and has none of these pages. */
export const prerender = isProtected;

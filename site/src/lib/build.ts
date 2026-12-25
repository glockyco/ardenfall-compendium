import { siteName } from "./site.ts";

declare const __PROTECTED__: boolean;

/**
 * Whether this build shows documents that aren't public and stands behind a password. vite.config.ts replaces
 * the value. The public site shows the Demo.
 */
export const isProtected = __PROTECTED__;

/** The game that the pages of this build describe. */
export const game = isProtected ? "Ardenfall" : "the Ardenfall Demo";
/** The title of a page, such as `Bisawa - Ardenfall Demo Compendium`. */
export const titled = (name: string) =>
  `${name} - ${isProtected ? siteName : "Ardenfall Demo Compendium"}`;

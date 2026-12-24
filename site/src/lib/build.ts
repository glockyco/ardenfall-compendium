declare const __FULL__: boolean;

/**
 * Whether this is the full compendium, which holds data that isn't public. vite.config.ts replaces
 * the value, so that the public build drops every branch for the full one.
 */
export const full = __FULL__;

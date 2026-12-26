import type { ClientInit } from "@sveltejs/kit/hooks";

/**
 * Loads every script of the page before the first of them touches it. SvelteKit empties a finished page and shows
 * an error when one is missing, such as after a lost connection or for an old page after a new version. When this
 * fails, it doesn't start at all, and the page stays as it came, with its links.
 */
export const init: ClientInit = async () => {
  const scripts = document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]');
  await Promise.all(Array.from(scripts, ({ href }) => import(/* @vite-ignore */ href)));
};

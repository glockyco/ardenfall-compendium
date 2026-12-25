import type { Handle } from "@sveltejs/kit/hooks";

/**
 * A browser gives module preloads the same urgency as the large picture at the top of a page, and asks for
 * them first. With low priority the scripts wait for the picture.
 */
export const handle: Handle = ({ event, resolve }) =>
  resolve(event, {
    transformPageChunk: ({ html }) =>
      html.replaceAll('rel="modulepreload"', 'rel="modulepreload" fetchpriority="low"'),
  });

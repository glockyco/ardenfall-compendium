import type { PageLoad } from "./$types.js";
import { hasGuide } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";

export const prerender = hasGuide;
export const entries = () => (hasGuide ? [{ address: guidePath.split("/").at(-1)! }] : []);
// The map moves with the text and can be dragged. Without scripts it is a still with links.
export const csr = true;

export const load: PageLoad = ({ data }) => ({
  ...data,
  credit:
    "The map and pictures are screenshots from the Demo, and the icons are the Demo's Steam achievements.",
});

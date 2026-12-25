import { tick } from "svelte";
import { goto } from "$app/navigation";
import { page } from "$app/state";

/**
 * Brings the map of the page into view. Beside the text, the page scrolls to it. On a phone it stands far below the
 * row that asked for it, so there it opens over the page, as a step of the history that Back undoes.
 */
export async function toMap(): Promise<void> {
  const pane = document.getElementById("map");
  if (!pane || page.state.isMapOver) return;
  const { top, bottom } = pane.getBoundingClientRect();
  if (top >= 0 && bottom <= innerHeight) return;
  if (matchMedia("(min-width: 62.01rem)").matches) return pane.scrollIntoView({ block: "center" });
  // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
  await goto(page.url.href, { shallow: true, state: { isMapOver: true } });
  await tick();
}

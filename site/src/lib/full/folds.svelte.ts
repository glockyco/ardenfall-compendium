import { onMount } from "svelte";
import { afterNavigate } from "$app/navigation";

/**
 * The rows that a reader has opened a fold to see, so that the map beside a list shows them too. Call it while a
 * component starts.
 */
export function watchFolds(): { isOpened: (row: { readonly id: string }) => boolean } {
  let opened = $state.raw<readonly string[]>([]);
  const read = () => {
    opened = [...document.querySelectorAll("details[open] [id]")]
      .filter((each) => !each.closest("details:not([open])"))
      .map(({ id }) => id);
  };
  onMount(() => {
    // The event doesn't bubble. A reader can also open a fold before the scripts run.
    document.addEventListener("toggle", read, true);
    return () => document.removeEventListener("toggle", read, true);
  });
  // The next page of the same kind keeps the component, but not its rows.
  afterNavigate(read);
  return { isOpened: ({ id }) => opened.includes(id) };
}

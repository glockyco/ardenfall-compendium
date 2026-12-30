import { page } from "$app/state";
import { onMount } from "svelte";

/** Which draft shows: `now`, `wall`, `stage` or `doors`. The address says it, and the tab remembers it. */
const DRAFTS = ["now", "wall", "stage", "doors"] as const;
export type Draft = (typeof DRAFTS)[number];
const known = (value: string | null): Draft | undefined => DRAFTS.find((each) => each === value);
export function useDraft() {
  const asked = () => known(page.url.searchParams.get("menu"));
  let kept = $state<Draft>();
  onMount(() => {
    const own = asked();
    if (own) sessionStorage.setItem("draft", own);
    else kept = known(sessionStorage.getItem("draft"));
  });
  return {
    get now(): Draft {
      return asked() ?? kept ?? "wall";
    },
  };
}

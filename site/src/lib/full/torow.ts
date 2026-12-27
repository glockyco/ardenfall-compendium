import { tick } from "svelte";

/**
 * Brings the row of a mark into view and focuses its button, for a reader who chose the mark on the map. The way back
 * from a row to its mark is `toMap`. A row can lie in folds.
 */
export async function toRow(id: string | undefined): Promise<void> {
  // The choice can bring the row onto the page.
  await tick();
  const row = id === undefined ? null : document.getElementById(id);
  if (!row) return;
  for (
    let fold = row.closest("details");
    fold;
    fold = fold.parentElement?.closest("details") ?? null
  )
    fold.open = true;
  row.querySelector("button")?.focus({ preventScroll: true });
  // A row in view stays where it is.
  row.scrollIntoView({ block: "nearest" });
}

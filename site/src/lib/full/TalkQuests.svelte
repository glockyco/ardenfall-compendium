<script lang="ts">
  import type { Named, Piece } from "./links.ts";
  import Pieces from "./Pieces.svelte";
  import type { TalkView } from "./talk.ts";

  /** Which quests change what they say. How they change it would tell how a quest ends. */
  const { talk }: { talk: Pick<TalkView, "name" | "quests"> } = $props();
  const link = ({ name, href }: Named): Piece => ({ text: name, href });
  const pieces = $derived<Piece[]>([
    { text: `What ${talk.name} says changes with the quest${talk.quests.length > 1 ? "s" : ""} ` },
    ...talk.quests.flatMap((quest, at, { length }) => [
      ...(at === 0 ? [] : [{ text: at === length - 1 ? " and " : ", " }]),
      link(quest),
    ]),
    { text: "." },
  ]);
</script>

{#if talk.quests.length > 0}<p><Pieces {pieces} /></p>{/if}

<style>
  p {
    margin-top: var(--space-3);
    color: var(--ink-soft);
  }
</style>

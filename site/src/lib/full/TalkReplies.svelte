<script lang="ts">
  import FoldRow from "./FoldRow.svelte";
  import type { TalkQuestion } from "./talk.ts";
  import LoreNote from "./LoreNote.svelte";
  import TalkAnswer from "./TalkAnswer.svelte";

  /** What a player can say at one point. Each line opens its answer, and what they can say next stands in that. */
  interface Props {
    replies: readonly TalkQuestion[];
    open: boolean;
    /** Whether it stands within an answer. */
    isInner?: boolean;
  }
  const { replies, open, isInner = false }: Props = $props();
</script>

<ul class:inner={isInner}>
  {#each replies as { id, asks, gains, beats, lore }, at (at)}
    <FoldRow {id} {open}>
      {#snippet label()}
        {#each asks as { text, needs } (text)}
          <span>
            {text}{#each needs as need (need)}<small>{need}</small>{/each}
          </span>
        {/each}
        {#each gains as gain (gain)}<small>{gain}</small>{/each}
      {/snippet}
      <TalkAnswer {beats} {open} />
      {#if lore}<LoreNote {...lore} />{/if}
    </FoldRow>
  {/each}
</ul>

<style>
  ul {
    margin-top: var(--space-2);
  }
  span {
    display: block;
    padding: 0.15rem 0;
  }
  /* The line at its side ties it to the answer above it. */
  .inner {
    padding-left: var(--space-3);
    border-left: 2px solid var(--line-control);
  }
</style>

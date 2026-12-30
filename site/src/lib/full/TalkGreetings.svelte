<script lang="ts">
  import Tag from "./Tag.svelte";
  import type { TalkView } from "./talk.ts";
  import TalkLines from "./TalkLines.svelte";

  /** What they say at the start instead of their first words. */
  const { others }: { others: TalkView["others"] } = $props();
</script>

<ul>
  {#each others as { when, lines }, at (at)}
    <li>
      <p><Tag text={when} /></p>
      <TalkLines {lines} />
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    gap: var(--space-3);
  }
  li > p {
    margin-bottom: var(--space-1);
  }
</style>

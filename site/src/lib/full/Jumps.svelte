<script lang="ts">
  import Chips from "./Chips.svelte";

  /** Links to the parts of a long page, in their order. A page with few parts needs none. */
  const { parts }: { parts: readonly { id: string; title: string }[] } = $props();
  const MANY = 6;
</script>

{#if parts.length >= MANY}
  <Chips label="On this page" chips={parts.map(({ id, title }) => ({ href: `#${id}`, title }))} />
{/if}

<script lang="ts">
  import Chips from "./Chips.svelte";

  /** Links to the parts of a page, in their order. */
  const { parts }: { parts: readonly { id: string; title: string }[] } = $props();
</script>

<Chips label="On this page" chips={parts.map(({ id, title }) => ({ href: `#${id}`, title }))} />

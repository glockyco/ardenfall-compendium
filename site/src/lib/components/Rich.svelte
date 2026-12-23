<script lang="ts">
  import type { Text } from "#lib/guide/content.ts";

  const { text }: { text: Text } = $props();
  const parts = $derived(typeof text === "string" ? [text] : text);
</script>

{#each parts as part, index (index)}{#if typeof part === "string"}{part}{:else}<a href={part.href}>
      {part.text}
    </a>{/if}{/each}

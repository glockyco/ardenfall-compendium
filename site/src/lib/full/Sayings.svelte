<script lang="ts">
  import type { Saying } from "./creatures.server.ts";
  import Quote from "./Quote.svelte";

  /** What the books and items of the game say, in their own words. */
  const { sayings }: { sayings: readonly Saying[] } = $props();
</script>

{#each sayings as { text, from, href } (href)}
  <Quote {text}><a {href}>{from}</a></Quote>
{/each}

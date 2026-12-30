<script lang="ts">
  import type { LorePostView } from "./lore.ts";

  /** What the studio wrote about it outside the game. */
  const { quote, href, title, when }: LorePostView = $props();
</script>

<p class="quote">"{quote}"</p>
<p class="from"><a {href}>{title}</a>, {when}</p>

<style>
  p {
    max-width: var(--reading);
    margin: 0;
  }
  .from {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>

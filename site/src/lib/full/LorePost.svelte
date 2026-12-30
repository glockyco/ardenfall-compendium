<script lang="ts">
  import type { LorePost } from "../../../../pipeline/src/publish/document.ts";

  /** What the developers wrote about it outside the game. */
  const { quote, href, title, site, date }: LorePost = $props();
</script>

<p class="quote">"{quote}"</p>
<p class="from"><a {href}>{title}</a>, {site}, {date}</p>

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

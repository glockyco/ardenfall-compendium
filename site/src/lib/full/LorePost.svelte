<script lang="ts">
  import { typeset } from "./links.ts";
  import type { LorePost } from "../../../../pipeline/src/publish/document.ts";

  /** What the developers wrote about it outside the game. */
  const { quote, href, title, site, date }: LorePost = $props();
</script>

<blockquote class="spoken">"{typeset([{ text: quote }])[0]!.text}"</blockquote>
<p class="from"><a {href}>{title}</a>, {site}, {date}</p>

<style>
  blockquote,
  p {
    max-width: var(--reading);
    margin: 0;
  }
  .from {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>

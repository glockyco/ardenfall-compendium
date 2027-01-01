<script lang="ts">
  import { typeset } from "./links.ts";
  import type { LorePost } from "../../../../pipeline/src/publish/document.ts";

  /** What the developers wrote about it outside the game. */
  const { quote, href, title, site, date }: LorePost = $props();
</script>

<div>
  <blockquote class="spoken">"{typeset([{ text: quote }])[0]!.text}"</blockquote>
  <p class="from"><a {href}>{title}</a>, {site}, {date.replaceAll(" ", "\u00a0")}</p>
</div>

<style>
  /* It tells the words of the developers from what the game says. */
  div {
    padding-left: var(--space-3);
    border-left: 3px solid var(--accent);
  }
  blockquote,
  p {
    margin: 0;
  }
  .from {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>

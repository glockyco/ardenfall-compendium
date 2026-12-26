<script lang="ts">
  import type { Snippet } from "svelte";
  import { linkOnce } from "./statlinks.ts";

  interface Props {
    /** The address of the part on its page. */
    id?: string | undefined;
    title: string;
    /** The page of what the heading names. */
    href?: string | undefined;
    /** A part inside another one has a smaller heading. */
    level?: "h2" | "h3";
    /** The number of the part, as it stands on the map. */
    mark?: Snippet | undefined;
    children: Snippet;
  }
  const { id, title, href, level = "h2", mark, children }: Props = $props();
  const uid = $props.id();
  linkOnce();
  const name = $derived(id ?? uid);
</script>

{#snippet heading()}
  <svelte:element this={level} id={name}>
    {#if href}<a {href}>{title}</a>{:else}{title}{/if}
  </svelte:element>
{/snippet}

<!-- A part inside another one is no landmark. Several on a page can have the same heading. -->
<section class={level} aria-labelledby={level === "h3" ? undefined : name}>
  {#if mark}<div class="marked">{@render heading()}{@render mark()}</div>
  {:else}{@render heading()}{/if}
  {@render children()}
</section>

<style>
  /* A heading stands closer to what it names than to what comes before it. */
  .h2:not(:first-child) {
    margin-top: var(--space-part);
  }
  .marked {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .h2 .marked > :global(h2) {
    margin: 0;
  }
  .h2 > :global(h2),
  .marked > :global(h2) {
    margin-bottom: var(--space-3);
    font-size: var(--title-part);
    line-height: 1;
  }
  .h3:not(:first-child) {
    margin-top: var(--space-4);
  }
  :global(h2) + .h3:not(:first-child) {
    margin-top: 0;
  }
  .h3 > :global(h3) {
    margin: 0 0 var(--space-1);
    font: 700 var(--title-4) / 1.1 var(--display);
  }
</style>

<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** The address of the part on its page. */
    id?: string | undefined;
    title: string;
    /** The page of what the heading names. */
    href?: string | undefined;
    /** A part inside another one has a smaller heading. */
    level?: "h2" | "h3";
    /** Whether it is one of several short lists, which have the smaller heading too. */
    isMinor?: boolean;
    children: Snippet;
  }
  const { id, title, href, level = "h2", isMinor = false, children }: Props = $props();
  const uid = $props.id();
  const name = $derived(id ?? uid);
</script>

<!-- A part inside another one is no landmark. Several on a page can have the same heading. -->
<section class={isMinor ? "h3" : level} aria-labelledby={level === "h3" ? undefined : name}>
  <svelte:element this={level} id={name}>
    {#if href}<a {href}>{title}</a>{:else}{title}{/if}
  </svelte:element>
  {@render children()}
</section>

<style>
  /* A heading stands closer to what it names than to what comes before it. */
  .h2:not(:first-child) {
    margin-top: var(--space-part);
  }
  :global(.opening) + .h2 {
    margin-top: var(--space-5);
  }
  .h2 > :global(h2) {
    margin-bottom: 1.25rem;
    font-size: var(--title-part);
    line-height: 1;
  }
  .h3:not(:first-child) {
    margin-top: var(--space-4);
  }
  :global(h2) + .h3:not(:first-child) {
    margin-top: 0;
  }
  .h3 > :global(:is(h2, h3)) {
    margin: 0 0 var(--space-1);
    font: 700 var(--title-4) / 1.1 var(--display);
  }
</style>

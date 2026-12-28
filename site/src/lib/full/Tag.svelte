<script lang="ts">
  import { ruleUrl } from "./statlinks.ts";

  /** A word or two that set something apart. Red is only for a crime, and leads to what one costs. */
  const { text, isCrime = false }: { text: string; isCrime?: boolean | undefined } = $props();
  const href = $derived(isCrime ? ruleUrl("bounty") : undefined);
</script>

<svelte:element this={href ? "a" : "span"} {href} class="tag" class:crime={isCrime}>
  {text}
</svelte:element>

<style>
  .tag {
    display: inline-block;
    padding: 0.05rem var(--space-2) 0.15rem;
    background: var(--panel-raised);
    color: var(--ink);
    font-size: var(--text-small);
    font-weight: 800;
    line-height: 1.3;
    text-decoration: none;
  }
  .crime {
    background: var(--crimson);
  }
  a:hover {
    color: var(--beam);
  }
</style>

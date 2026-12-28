<script lang="ts">
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  /** The kinds of items, each with a thing of it before its sun. */
  const { entries, at }: { entries: readonly MenuEntry[]; at: string | undefined } = $props();
</script>

<ul>
  {#each entries as { name, href, art } (href)}
    <li>
      <a {href} aria-current={href === at ? "page" : undefined}>
        <span class="figure"><MenuArt {art} sizes="9rem" /></span><b>{name}</b>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-3) 0;
  }
  li {
    width: calc(100% / var(--suns));
    padding-inline: 0.0625rem;
  }
  a {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    padding: var(--space-0) 0;
    color: var(--ink);
    text-align: center;
    text-decoration: none;
  }
  .figure {
    position: relative;
    width: var(--sun-size);
    height: calc(var(--sun-size) * 1.08);
    --sun-foot: 0cqh;
    --sun-width: 90;
    --foot: 5cqh;
    --broad: 95;
    --high: 95;
  }
  .figure > :global(.art) {
    overflow: visible;
    background: none;
  }
  b {
    font: var(--sun-name);
    text-wrap: balance;
  }
  a:hover b,
  a[aria-current] b {
    color: var(--beam);
  }
</style>

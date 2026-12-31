<script lang="ts">
  import { linesOf } from "../lines.ts";
  import type { MenuEntry } from "../menu.ts";
  import MenuArt from "./MenuArt.svelte";

  interface Props {
    entries: readonly MenuEntry[];
    /** The address that is open. */
    at?: string | undefined;
    /** How many fit into a line: on the narrowest phones, on other phones, on tablets and on wider screens. */
    most: readonly [number, number, number, number];
    /** The width of a picture, for the browser's choice of its size. */
    sizes?: string;
    /** Whether the names stand like headings where there is room, because the list is what the page begins with. */
    isLarge?: boolean;
  }
  /** Things before their suns, spread evenly over the lines. They lead to a page or to a part of one. */
  const { entries, at, most, sizes = "9rem", isLarge = false }: Props = $props();
  const NAMES = ["tiny", "phone", "tablet", "wide"];
  const widths = $derived(
    most.map((many, i) => ({ name: NAMES[i]!, ...linesOf(entries.length, many) })),
  );
  const across = $derived(widths.map(({ name, across }) => `--${name}: ${across}`).join("; "));
  /** A line with one less begins half a place farther in. */
  const beginning = (index: number) =>
    widths.flatMap(({ name, shorter }) => (shorter.has(index) ? `--at-${name}: 2` : [])).join("; ");
</script>

<ul style={across} class:large={isLarge}>
  {#each entries as { name, href, art }, index (href)}
    <li style={beginning(index) || undefined}>
      <a {href} aria-current={href === at ? "page" : undefined}>
        <span class="figure"><MenuArt {art} {sizes} /></span><b>{name}</b>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    --across: var(--wide);
    display: grid;
    /* Two columns for each, so that a line can begin with half a place. */
    grid-template-columns: repeat(calc(2 * var(--across)), minmax(0, 1fr));
    gap: var(--space-3) 0;
  }
  li {
    grid-column: var(--at-wide, auto) / span 2;
    padding-inline: 0.0625rem;
  }
  @media (max-width: 62rem) {
    ul {
      --across: var(--tablet);
    }
    li {
      grid-column-start: var(--at-tablet, auto);
    }
  }
  @media (max-width: 40rem) {
    ul {
      --across: var(--phone);
    }
    li {
      grid-column-start: var(--at-phone, auto);
    }
  }
  /* Four names in a line would touch. */
  @media (max-width: 22.5rem) {
    ul {
      --across: var(--tiny);
    }
    li {
      grid-column-start: var(--at-tiny, auto);
    }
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
    /* Something that lies across its sun may reach the name, which stays readable before it. */
    position: relative;
    z-index: 1;
    font: var(--font-tile);
    text-wrap: balance;
  }
  @media (min-width: 40.01rem) {
    .large b {
      font: var(--font-group);
    }
  }
  a:hover b,
  a[aria-current] b {
    color: var(--beam);
  }
</style>

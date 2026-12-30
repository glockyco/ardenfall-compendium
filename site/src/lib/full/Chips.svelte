<script lang="ts">
  import Icon from "./Icon.svelte";
  import KindIcon from "./KindIcon.svelte";
  import type { Look } from "./photos.ts";

  interface Chip {
    href: string;
    title: string;
    count?: number;
    /** The kind of mark beside the title. */
    kind?: string;
    /** The picture before the title. */
    look?: Look | undefined;
    isCurrent?: boolean;
  }
  interface Props {
    label: string;
    chips: readonly Chip[];
    /** For chips that change what the page shows instead of leading elsewhere. */
    onPick?: ((href: string) => void) | undefined;
    /** Whether a phone shows all of them, because a reader chooses among them first. */
    isWhole?: boolean;
  }
  const { label, chips, onPick, isWhole = false }: Props = $props();
  /** On a phone the row is wider than the page. It starts where the reader is. */
  function show(row: HTMLElement) {
    const current = row.querySelector<HTMLElement>("[aria-current]");
    if (current && row.scrollWidth > row.clientWidth)
      row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }
</script>

<!-- Links to the parts of a page, to its sisters or to its versions. -->
<nav aria-label={label}>
  <ul class:whole={isWhole} {@attach show}>
    {#each chips as { href, title, count, kind, look, isCurrent } (href)}
      <li>
        <a
          {href}
          aria-current={isCurrent ? (onPick ? "true" : "page") : undefined}
          onclick={onPick &&
            ((event) => {
              event.preventDefault();
              onPick(href);
            })}
        >
          {#if kind}<KindIcon id={kind} />{/if}
          {#if look}<Icon {look} size={21} />{/if}
          {title}
          {#if count}<small>{count}</small>{/if}
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  nav {
    margin-top: var(--space-3);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  a {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    background: var(--panel);
    clip-path: var(--chipped);
    color: var(--ink);
    font-weight: 800;
    line-height: 1.15;
    text-decoration: none;
    transition: background var(--quick);
  }
  a:hover {
    background: var(--panel-raised);
    color: var(--ink);
  }
  a:focus-visible {
    outline-offset: -4px;
  }
  [aria-current] {
    background: var(--panel-raised);
    box-shadow: inset 0 -4px var(--beam);
  }
  small {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  /* Lines of about the same length, so that no chip stands alone in the last one. */
  @media (min-width: 40.01rem) {
    ul {
      display: block;
      margin-bottom: calc(-1 * var(--space-1));
      line-height: 0;
      text-wrap: balance;
    }
    /* Firefox balances nothing with list items that are blocks. */
    li {
      display: inline;
    }
    a {
      display: inline-flex;
      margin: 0 var(--space-1) var(--space-1) 0;
      vertical-align: top;
    }
  }
  /* Many of them would fill half of a phone, so they lie in one line that a finger moves. */
  @media (max-width: 40rem) {
    ul:not(.whole) {
      display: flex;
      flex-wrap: nowrap;
      margin-inline: calc(-1 * var(--sides));
      padding-inline: var(--sides);
      position: relative;
      overflow-x: auto;
      scrollbar-width: none;
      /* The edge fades, so that a cut name shows that the row goes on. The last one can still leave it. */
      padding-right: calc(var(--sides) + 2rem);
      mask-image: linear-gradient(to right, #000 calc(100% - 3.5rem), transparent);
    }
    li {
      flex: none;
    }
    .whole a {
      padding-inline: var(--space-2);
    }
  }
</style>

<script lang="ts">
  import KindIcon from "./KindIcon.svelte";

  interface Chip {
    href: string;
    title: string;
    count?: number;
    /** The kind of mark beside the title. */
    kind?: string;
    isCurrent?: boolean;
  }
  interface Props {
    label: string;
    chips: readonly Chip[];
    /** In columns of one width, for long names. */
    isEven?: boolean;
    /** For chips that change what the page shows instead of leading elsewhere. */
    onPick?: ((href: string) => void) | undefined;
  }
  /** Links to the parts of a page, to its sisters or to its versions. */
  /** On a phone the row is wider than the page. It starts where the reader is. */
  function show(row: HTMLElement) {
    const current = row.querySelector<HTMLElement>("[aria-current]");
    if (current && row.scrollWidth > row.clientWidth)
      row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }
  const { label, chips, isEven = false, onPick }: Props = $props();
</script>

<nav aria-label={label}>
  <ul class:even={isEven} {@attach show}>
    {#each chips as { href, title, count, kind, isCurrent } (href)}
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
    gap: 0.375rem;
  }
  a {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 2.75rem;
    padding: 0 0.875rem;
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
  .even {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr));
  }
  /* Many of them would fill half of a phone, so they lie in one line that a finger moves. */
  @media (max-width: 40rem) {
    ul {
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
  }
</style>

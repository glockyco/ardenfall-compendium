<script lang="ts">
  import KindIcon from "./KindIcon.svelte";

  interface Props {
    /** The kind of the mark, or the number of the place on the map of an item. */
    kind?: string | undefined;
    number?: number | undefined;
    unconfirmed?: boolean;
    /** What it shows. */
    name: string;
    isChosen?: boolean;
    /** Without it the mark is only a drawing, such as on a page without scripts. */
    onShow?: (() => void) | undefined;
  }
  const { kind, number, unconfirmed = false, name, isChosen = false, onShow }: Props = $props();
  const label = $derived(`Show ${number ? `${number} (${name})` : name} on the map`);
</script>

<!-- The mark as it stands on the map. Pressing it shows the place there. -->
{#snippet mark()}
  {#if number}<b>{number}</b>{:else if kind}<KindIcon id={kind} {unconfirmed} />{/if}
{/snippet}

{#if onShow}
  <button type="button" title={label} aria-label={label} aria-pressed={isChosen} onclick={onShow}>
    {@render mark()}
  </button>
{:else}<span>{@render mark()}</span>{/if}

<style>
  button,
  span {
    display: inline-grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    /* The area for a finger is larger than the mark, which stands in the line of the text. */
    margin: -0.625rem -0.25rem -0.625rem -0.5rem;
    background: none;
    color: var(--ink-dark);
    vertical-align: middle;
  }
  button {
    cursor: pointer;
  }
  b {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    background: var(--ink);
    font:
      800 1rem/1 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  button :global(circle) {
    transition: fill var(--quick);
  }
  button:hover b {
    background: var(--beam);
  }
  button:hover :global(circle) {
    fill: var(--beam);
  }
  button:hover :global(.unconfirmed circle) {
    fill: none;
    stroke: var(--beam);
  }
</style>

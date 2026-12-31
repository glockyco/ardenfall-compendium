<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    onclick: () => void;
    element?: HTMLButtonElement | undefined;
    children: Snippet;
  }
  /**
   * The one thing to do on a page, such as to play. It has the painted light surface of the search on home, so there is
   * never a second one on a page.
   */
  let { onclick, element = $bindable(), children }: Props = $props();
</script>

<button type="button" bind:this={element} {onclick}>{@render children()}</button>

<style>
  button {
    min-width: 12rem;
    min-height: 3.75rem;
    padding: 0 var(--space-5) var(--space-0);
    border: 0;
    background: var(--ink);
    clip-path: var(--chipped);
    color: var(--ink-dark);
    font: var(--font-group);
    cursor: pointer;
    transition: background var(--quick);
  }
  button:hover {
    background: var(--beam);
  }
  button:focus-visible {
    outline-color: var(--ink-dark);
    outline-offset: -7px;
  }
  @media (max-width: 40rem) {
    button {
      width: 100%;
    }
  }
</style>

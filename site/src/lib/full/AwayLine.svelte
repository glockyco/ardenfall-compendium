<script lang="ts">
  import { onMount, type Snippet } from "svelte";

  interface Props {
    /** What the line leads to: the map or the filters of a list. */
    target: HTMLElement;
    /** The part of the page to which that belongs. */
    around: HTMLElement;
    onclick: () => void;
    /** Its sign and its name. */
    children: Snippet;
  }
  /**
   * A line along the lower edge of a narrow window that leads to something the reader has scrolled away from. It cuts off no
   * part of a row, and it goes as soon as that thing is in view.
   */
  const { target, around, onclick, children }: Props = $props();
  let isAway = $state(false);
  onMount(() => {
    let isSeen = true;
    let isBelow = false;
    const say = () => (isAway = isBelow && !isSeen);
    const seen = new IntersectionObserver((entries) => {
      isSeen = entries.at(-1)!.isIntersecting;
      say();
    });
    // Only the lowest part of the window counts, where the line stands. It must not cover the end of the site.
    const below = new IntersectionObserver(
      (entries) => {
        isBelow = entries.at(-1)!.isIntersecting;
        say();
      },
      { rootMargin: "-90% 0px 0px 0px" },
    );
    seen.observe(target);
    below.observe(around);
    return () => {
      seen.disconnect();
      below.disconnect();
    };
  });
</script>

{#if isAway}<button type="button" {onclick}>{@render children()}</button>{/if}

<style>
  button {
    position: fixed;
    inset: auto 0 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 2.75rem;
    padding: 0 0 env(safe-area-inset-bottom);
    border: 0;
    border-top: 1px solid var(--line-control);
    background: var(--ground-deep);
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }
  button:hover {
    color: var(--beam);
  }
  button > :global(svg) {
    width: 1.5rem;
    height: 1.5rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linejoin: round;
  }
  /* A wide window has the map beside the text, and the head of a list stays in view. */
  @media (min-width: 62.01rem) {
    button {
      display: none;
    }
  }
</style>

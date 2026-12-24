<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Scene } from "#lib/guide/scenes.ts";

  interface Props {
    id: string;
    title: string;
    /** The pin on the map that belongs to the section. */
    pin?: string | undefined;
    /** The place or the danger that the section is about, as the game shows it. */
    scene?: Scene | undefined;
    /** What stands in the corner of the scene on a narrow screen. */
    inset?: Snippet | undefined;
    /** The number, letter or icon beside the title. */
    mark: Snippet;
    /** Whether the mark is small and stays below the picture on a narrow screen. */
    plain?: boolean;
    children: Snippet;
  }
  const { id, title, pin, scene, inset, mark, plain = false, children }: Props = $props();
</script>

<section {id} data-pin={pin} class:scenic={scene} aria-labelledby="{id}-title">
  {#if scene}
    <div class="scene">
      <img
        src={scene.src}
        srcset={scene.srcset}
        sizes="(max-width: 56.2475rem) 100vw, 42rem"
        width="1200"
        height="600"
        alt={scene.alt}
        loading="lazy"
      />
      {#if inset}<div class="inset">{@render inset()}</div>{/if}
    </div>
  {/if}
  <div class="head" class:plain>
    {@render mark()}
    <h3 id="{id}-title">{title}</h3>
  </div>
  <div class="body">{@render children()}</div>
</section>

<style>
  section {
    padding-bottom: var(--space-5);
  }
  .head {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .body {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  /* The picture runs to the edge of the window, and the ground paints over its lower edge. */
  .scene {
    position: relative;
    margin-left: calc(-1 * max(var(--gutter), 50vw - 45rem));
    clip-path: polygon(0 0, 100% 0, calc(100% - 1.75rem) 100%, 0 100%);
  }
  .scene img {
    width: 100%;
    height: auto;
    aspect-ratio: 2.1;
    object-fit: cover;
  }
  .scene::after {
    content: "";
    position: absolute;
    inset: auto 0 -1px;
    height: 2.5rem;
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 25% 100% / auto 100% repeat-x;
  }
  .inset {
    display: none;
  }
  .scenic .head {
    align-items: flex-end;
    margin-top: calc(-0.55 * var(--mark, 3rem));
  }
  .scenic h3 {
    text-shadow:
      0 0 0.75rem var(--ground),
      0 0 0.25rem var(--ground);
  }
  @media (max-width: 56.2475rem) {
    .scene {
      margin-right: calc(-1 * var(--gutter));
      clip-path: none;
    }
    .scene img {
      aspect-ratio: 1.75;
    }
    .inset {
      display: block;
    }
    /* A long name grows downward, so that it never lies on the picture. */
    .scenic .head.plain {
      align-items: flex-start;
      margin-top: var(--space-2);
    }
  }
</style>

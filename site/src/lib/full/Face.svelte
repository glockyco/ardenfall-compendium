<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import type { Photo } from "./photos.ts";

  /** The small round face of someone whose name stands beside it. */
  const { picture, isLarge = false }: { picture?: Photo | undefined; isLarge?: boolean } = $props();
</script>

<span class:large={isLarge}>
  {#if picture}
    <img
      src={picture.src}
      srcset={picture.srcset}
      sizes={isLarge ? "7rem" : "2.75rem"}
      alt=""
      loading="lazy"
    />
  {:else}<KindIcon id="people" />{/if}
</span>

<style>
  span {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    overflow: hidden;
    border-radius: 50%;
    background: var(--sun-person);
  }
  /* Beside what they say. */
  .large {
    width: clamp(4rem, 10vw, 7rem);
    height: clamp(4rem, 10vw, 7rem);
  }
  .large > :global(svg) {
    width: 60%;
    height: 60%;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    /* So small, only the head tells who it is. */
    scale: 1.45;
    transform-origin: 50% 8%;
  }
</style>

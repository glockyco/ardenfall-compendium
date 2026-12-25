<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import type { Photo } from "./photos.ts";

  /** The small round face of someone whose name stands beside it. */
  const { picture }: { picture?: Photo | undefined } = $props();
</script>

<span>
  {#if picture}
    <img src={picture.src} srcset={picture.srcset} sizes="3.25rem" alt="" loading="lazy" />
  {:else}<KindIcon id="people" />{/if}
</span>

<style>
  span {
    flex: none;
    display: grid;
    place-items: center;
    width: 3.25rem;
    height: 3.25rem;
    overflow: hidden;
    border-radius: 50%;
    background: var(--sun-person);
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
  @media (max-width: 40rem) {
    span {
      width: 2.75rem;
      height: 2.75rem;
    }
  }
</style>

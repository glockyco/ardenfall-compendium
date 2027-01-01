<script lang="ts">
  import type { Look } from "./photos.ts";

  /**
   * An item in a row before a small sun, as on its page: as it looks in the game, or else the game's symbol. The name
   * always stands beside it, so it has no text. `size` is that of the symbol. A place fills a frame of its own,
   * and a person or a creature stands in the round of its sun.
   */
  const {
    look,
    size,
    hasShoulders = false,
  }: {
    look: Look | undefined;
    size: number;
    /** Whether a person shows more than the head. */ hasShoulders?: boolean;
  } = $props();
</script>

{#if typeof look === "string"}
  {#if look}
    <span class="sun symbol" style:--size="{size * 1.5}px">
      <img src={look} alt="" width={size} height={size} loading="lazy" />
    </span>
  {/if}
{:else if look?.isScene}
  <span class="view" style:--size="{size * 1.5}px" style:--sky={look.sky}>
    <img src={look.src} alt="" loading="lazy" />
  </span>
{:else if look?.isMedal}
  <img class="medal" style:--size="{size * 1.5}px" src={look.src} alt="" loading="lazy" />
{:else if look?.figure}
  <span class="figure {look.figure}" class:shoulders={hasShoulders} style:--size="{size * 1.5}px">
    <img src={look.src} alt="" loading="lazy" />
  </span>
{:else if look}
  <span class="sun" style:--size="{size * 1.5}px">
    <img
      class:across={look.across}
      style:--lift={look.across}
      src={look.src}
      alt=""
      width={size * 1.5}
      height={size * 1.5}
      loading="lazy"
    />
  </span>
{/if}

<style>
  img {
    flex: none;
    object-fit: contain;
  }
  .view {
    position: relative;
    display: block;
    width: var(--size);
    aspect-ratio: 3 / 2;
    overflow: hidden;
    background: var(--panel);
    clip-path: var(--chipped);
  }
  .view img {
    position: absolute;
    inset: auto 0 0;
    width: 100%;
    height: calc(100% / (1 - var(--sky, 0)));
    object-fit: cover;
  }
  .medal {
    width: var(--size);
    height: var(--size);
    border: 2px solid var(--line-control);
    border-radius: 50%;
  }
  .figure {
    display: block;
    width: var(--size);
    height: var(--size);
    overflow: hidden;
    border-radius: 50%;
    background: var(--sun-creature);
  }
  .figure img {
    width: 100%;
    height: 100%;
    object-position: 50% 100%;
  }
  .person {
    background: var(--sun-person);
  }
  /* So small, only the head tells who it is. */
  .person img {
    scale: 1.45;
    transform-origin: 50% 8%;
  }
  .person.shoulders img {
    scale: 1.15;
    transform-origin: 50% 20%;
  }
  .sun {
    --sun: var(--sun-thing);
    position: relative;
    display: grid;
    place-items: center;
    width: var(--size);
    height: var(--size);
  }
  .sun::before {
    width: 86%;
  }
  .sun img {
    position: relative;
    /* A rim of light, without which a thin or dark thing is lost on its sun. */
    --rim: drop-shadow(0 0 0.6px color-mix(in srgb, var(--ink) 90%, transparent))
      drop-shadow(0 0 0.6px color-mix(in srgb, var(--ink) 60%, transparent));
    filter: var(--rim);
  }
  /* Something slim lies across its sun and stands out of it at both ends. Smaller, a sword would be a line. */
  .sun .across {
    position: absolute;
    top: 50%;
    left: 50%;
    translate: -50% -50%;
    width: auto;
    max-width: none;
    height: calc(var(--size) * 1.55);
    rotate: 40deg;
    filter: brightness(var(--lift)) var(--rim);
  }
</style>

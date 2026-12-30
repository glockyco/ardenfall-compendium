<script lang="ts">
  import MedalCase from "./MedalCase.svelte";
  import type { MenuArt } from "../menu.ts";
  import type { Photo } from "#lib/full/photos.ts";

  /** What stands for a page in the menu. It fills its parent. */
  const { art, sizes }: { art: MenuArt; sizes: string } = $props();
  const { scene, cutout, sun, symbol, medals, tone } = $derived(art);
  const isWide = $derived(cutout !== undefined && cutout.width > cutout.height);
</script>

{#snippet img(photo: Photo, name: string)}
  <img
    class={name}
    class:wide={isWide}
    class:across={photo.isAcross}
    style:--lift={photo.lift}
    src={photo.src}
    srcset={photo.srcset}
    {sizes}
    alt=""
    loading="lazy"
    decoding="async"
  />
{/snippet}

<span class="art" style:--sun={sun && `var(--sun-${sun})`} style:--tone={tone}>
  {#if medals}<MedalCase icons={medals} />{/if}
  {#if scene}{@render img(scene, art.isClose ? "scene close" : "scene")}{/if}
  {#if sun}<i class="disc"></i>{/if}
  {#if cutout}
    {@render img(cutout, art.isStanding ? "standing" : sun ? "floating" : "symbols")}
  {:else if symbol}{#if !sun}<i class="ring"></i>{/if}<img
      class="mark"
      src={symbol}
      alt=""
      loading="lazy"
    />{/if}
</span>

<style>
  /* Everything is measured by the smaller side, so that a scene holds together in a tall, a wide and a small tile. */
  .art {
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
    background: radial-gradient(
      circle at 50% 36%,
      var(--tone, var(--panel-raised)) 30%,
      var(--ground) 95%
    );
  }
  .art > * {
    --u: min(1cqh, 1.05cqw);
    position: absolute;
  }
  img {
    max-width: none;
    object-fit: contain;
    object-position: 50% var(--rest, 100%);
  }
  .scene {
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 50%;
  }
  .close {
    scale: 1.8;
  }
  .disc,
  .ring {
    left: 50%;
    bottom: var(--sun-foot, 16cqh);
    width: calc(var(--sun-width, 76) * var(--u));
    aspect-ratio: 1;
    translate: -50% 0;
  }
  .disc {
    border-radius: 50%;
    background: linear-gradient(
      color-mix(in srgb, var(--sun) 78%, var(--paint-dawn)),
      var(--sun) 45%,
      color-mix(in srgb, var(--sun) 62%, var(--ground))
    );
  }
  .ring {
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  .standing,
  .floating {
    left: 50%;
    translate: -50% 0;
    filter: drop-shadow(0 0.4rem 0.7rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  .standing {
    bottom: 0;
    height: calc(94 * var(--u));
  }
  .standing.wide {
    height: calc(76 * var(--u));
  }
  .floating {
    bottom: var(--foot, 14cqh);
    width: calc(var(--broad, 100) * var(--u));
    height: calc(var(--high, 84) * var(--u));
  }
  .floating.wide {
    bottom: var(--foot, 20cqh);
    width: calc(var(--broad, 120) * var(--u));
    height: calc(var(--high, 74) * var(--u));
  }
  /* As on a card, something slim lies across its sun. */
  .floating.across {
    bottom: calc(var(--sun-foot, 16cqh) + (var(--sun-width, 76) * var(--u)) / 2);
    width: auto;
    height: calc(1.3 * var(--sun-width, 76) * var(--u));
    translate: -50% 50%;
    rotate: 40deg;
    filter: brightness(var(--lift, 1));
  }
  .symbols {
    top: calc(var(--symbols-at, 37cqh) - 32 * var(--u));
    left: 50%;
    width: calc(84 * var(--u));
    height: calc(64 * var(--u));
    object-position: 50% 50%;
    translate: -50% 0;
  }
  .mark {
    left: 25cqw;
    bottom: 21cqh;
    width: 50cqw;
    height: 50cqh;
  }
  /* In the middle of its sun. */
  .disc ~ .mark {
    bottom: calc(var(--sun-foot, 16cqh) + (var(--sun-width, 76) * var(--u)) / 2 - 27cqh);
    left: 23cqw;
    width: 54cqw;
    height: 54cqh;
  }
  .art:is(:global(a:hover *)) :is(.disc, .scene) {
    filter: brightness(1.15);
  }
</style>

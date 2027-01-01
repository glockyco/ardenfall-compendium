<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { picture } from "#lib/pictures.ts";
  import { guessPath } from "#lib/site.ts";

  const wide = picture("rain-wide");
  const tall = picture("rain-tall");

  // A broken address of a round, such as one with too many points, leads to the start of the game.
  onMount(() => {
    if (location.pathname.startsWith(`${guessPath}/`)) location.replace(guessPath);
  });
</script>

<Head title="Page not found" description="There is no page at this address." />

<div class="lost">
  <div class="window">
    <div class="scene">
      <picture>
        <source media="(max-width: 48rem)" srcset={tall.src} width="1160" height="2160" />
        <img
          src={wide.src}
          srcset={wide.srcset}
          sizes="max(100vw, 178svh)"
          width="3840"
          height="2160"
          alt="A lighthouse over a harbor in the rain"
        />
      </picture>
    </div>
  </div>
  <div class="text">
    <p class="code" aria-hidden="true">404</p>
    <h1>This page doesn't exist.</h1>
    <div class="buttons">
      <a class="button" href="/map">Map</a>
      <button type="button" class="button quiet" command="show-modal" commandfor="search">
        Search
      </button>
    </div>
  </div>
</div>

<style>
  .lost {
    position: relative;
    display: grid;
    align-items: end;
    min-height: clamp(36rem, calc(100svh - var(--header)), 58rem);
    background: var(--paint-sea);
  }
  .window {
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
  }
  .scene {
    --ratio: 1.7778;
    --lamp: 0.863;
    --wide: max(100cqw, 100cqh * var(--ratio));
    position: absolute;
    left: calc((100cqw - var(--wide)) * var(--lamp));
    width: var(--wide);
    aspect-ratio: var(--ratio);
  }
  .scene img {
    width: 100%;
    height: 100%;
  }
  .window::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--paint-sea-deep) 92%, transparent) 25%,
      transparent 75%
    );
  }
  .text {
    position: relative;
    padding: 14rem var(--sides) calc(var(--brush) + var(--space-5));
  }
  .code {
    color: var(--paint-gold-light);
    font: var(--font-code);
  }
  h1 {
    margin: var(--space-3) 0 var(--space-4);
  }
  button {
    border: 0;
    background: none;
    font: var(--font-name);
    cursor: pointer;
  }
  /* Without scripts there is no search. */
  :global(.scriptless) button {
    visibility: hidden;
  }
  @media (scripting: none) {
    button {
      visibility: hidden;
    }
  }
  @media (max-width: 48rem) {
    .scene {
      --ratio: 0.537;
      --lamp: 0.65;
    }
    .window::after {
      background: linear-gradient(
        to top,
        color-mix(in srgb, var(--paint-sea-deep) 94%, transparent) 45%,
        transparent 80%
      );
    }
  }
</style>

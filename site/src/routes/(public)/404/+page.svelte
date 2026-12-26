<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { picture } from "#lib/pictures.ts";
  import { siteName } from "#lib/site.ts";

  const wide = picture("rain-wide");
  const tall = picture("rain-tall");
</script>

<Head title="Page not found | {siteName}" description="There is no page at this address." />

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
    background: #26337a;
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
    background: linear-gradient(to top, rgb(13 14 46 / 92%) 25%, rgb(13 14 46 / 0%) 75%);
  }
  .text {
    position: relative;
    padding: 14rem var(--sides) calc(var(--brush) + var(--space-5));
  }
  .code {
    color: var(--beam);
    font: 700 clamp(6rem, 17vw, 13rem) / 0.8 var(--display);
  }
  h1 {
    margin: var(--space-3) 0 var(--space-4);
  }
  button {
    border: 0;
    background: none;
    font: inherit;
    font-weight: 800;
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
      background: linear-gradient(to top, rgb(13 14 46 / 94%) 45%, rgb(13 14 46 / 0%) 80%);
    }
  }
</style>

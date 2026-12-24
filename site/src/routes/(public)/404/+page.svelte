<script lang="ts">
  import Beam from "#lib/components/Beam.svelte";
  import Head from "#lib/components/Head.svelte";
  import { picture } from "#lib/pictures.ts";
  import { guidePath, siteName } from "#lib/site.ts";

  const wide = picture("rain-wide");
  const tall = picture("rain-tall");
</script>

<Head title="Page not found | {siteName}" description="This address has no page." />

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
          alt="A lighthouse over a harbour in the rain"
        />
      </picture>
      <span class="wide"><Beam x={86.3} y={25.8} from={189} to={216} /></span>
      <span class="tall"><Beam x={65} y={25.8} from={186} to={215} /></span>
    </div>
  </div>
  <div class="text">
    <p class="code" aria-hidden="true">404</p>
    <h1>Page not found</h1>
    <p>
      The pages of the old Demo compendium are gone. The full compendium opens after Ardenfall is
      released, which is planned for 25 January 2027. The guide to the Demo quest "Between a rock
      and a hard place" is ready now.
    </p>
    <div class="buttons">
      <a class="button" href={guidePath}>Read the quest guide</a>
      <a class="button quiet" href="/">Home</a>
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
  .scene > span {
    display: contents;
  }
  .scene > .tall {
    display: none;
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
    margin-top: var(--space-3);
  }
  p:not(.code) {
    max-width: 38rem;
    margin: var(--space-3) 0 var(--space-4);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  @media (max-width: 48rem) {
    .scene {
      --ratio: 0.537;
      --lamp: 0.65;
    }
    .scene > .wide {
      display: none;
    }
    .scene > .tall {
      display: contents;
    }
    .window::after {
      background: linear-gradient(to top, rgb(13 14 46 / 94%) 45%, rgb(13 14 46 / 0%) 80%);
    }
  }
</style>

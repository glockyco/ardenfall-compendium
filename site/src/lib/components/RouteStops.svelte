<script lang="ts">
  import type { Route } from "#lib/guide/content.ts";
  import { picture } from "#lib/pictures.ts";
  import type { Tone } from "#lib/map/pins.ts";
  import Rich from "./Rich.svelte";

  /** A way that is hard to find, stop by stop. */
  const { route, tone }: { route: Route; tone: Tone } = $props();
</script>

<section
  id={route.id}
  data-pin={route.pin}
  aria-labelledby="{route.id}-title"
  style:--tone="var(--tone-{tone})"
>
  <h4 id="{route.id}-title">{route.title}</h4>
  <ol>
    {#each route.stops as stop (stop.title)}
      <li>
        <img
          {...picture(stop.picture.name)}
          sizes="(max-width: 34rem) 34vw, 19rem"
          width="720"
          height="480"
          alt={stop.picture.alt}
          loading="lazy"
        />
        <div>
          <h5>{stop.title}</h5>
          {#each stop.body as text, line (line)}<p><Rich {text} /></p>{/each}
        </div>
      </li>
    {/each}
  </ol>
</section>

<style>
  section {
    margin-block: var(--space-2);
  }
  h4,
  h5 {
    margin: 0;
    font: 700 1.5rem/1.1 var(--display);
  }
  h5 {
    font:
      800 1.1875rem/1.2 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  ol {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4) var(--space-3);
    margin-top: var(--space-3);
    counter-reset: stop;
  }
  li {
    position: relative;
    counter-increment: stop;
  }
  li::before {
    content: counter(stop);
    position: absolute;
    top: -0.4rem;
    left: -0.4rem;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: 2px solid var(--ground);
    border-radius: 50%;
    background: var(--tone);
    color: var(--ink-dark);
    font-size: 1.125rem;
    font-weight: 800;
    line-height: 1;
  }
  img {
    width: 100%;
    height: auto;
    clip-path: var(--chipped);
  }
  div {
    margin-top: var(--space-2);
  }
  p {
    margin-top: 0.3rem;
    line-height: 1.42;
  }
  @container (max-width: 34rem) {
    ol {
      grid-template-columns: 1fr;
    }
    li {
      display: grid;
      grid-template-columns: 7.5rem minmax(0, 1fr);
      gap: 0.875rem;
    }
    div {
      margin-top: 0;
    }
    img {
      aspect-ratio: 1;
      object-fit: cover;
    }
  }
</style>

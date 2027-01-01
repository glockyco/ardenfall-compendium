<script lang="ts">
  import { picture } from "#lib/pictures.ts";
  import NewHere from "#lib/full/NewHere.svelte";
  import type { StartLink } from "#lib/full/start.server.ts";
  import { siteName } from "#lib/site.ts";

  const { start }: { start: StartLink | undefined } = $props();
  /** The harbor with the name of the site and its search. It leaves room for what follows in the first screen. */
  const wide = picture("harbor-wide");
  const tall = picture("harbor-tall");
</script>

<section class="hero" aria-label={siteName}>
  <picture>
    <source
      media="(max-width: 34rem)"
      srcset={tall.srcset}
      sizes="100vw"
      width="1920"
      height="2160"
    />
    <img
      src={wide.src}
      srcset={wide.srcset}
      sizes="100vw"
      width="3840"
      height="2160"
      alt="The harbor of Akaga in the evening, with a tall lighthouse, corals and the ribs of a huge creature over the houses"
      fetchpriority="high"
    />
  </picture>
  <div class="lead">
    <div>
      <h1>Ardenfall <span>Compendium</span></h1>
      <p>Fan-made wiki, guides, and map for the open-world RPG by Spellcast Studios</p>
    </div>
    <div class="ways">
      <!-- It opens the window of the search in the header, also before the scripts run. -->
      <button type="button" class="search" command="show-modal" commandfor="search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6" />
        </svg>
        Search for a quest, an item or a place
      </button>
      {#if start}<NewHere {start} />{/if}
    </div>
  </div>
</section>

<style>
  /* All of the harbor from the tip of the lighthouse to the pier stays free. The title begins on the water below it. */
  .hero {
    --seen: max(20rem, min(33.8vw, max(28rem, 72svh)));
    --water: 16.5vw;
    position: relative;
    overflow: hidden;
  }
  img {
    position: absolute;
    top: 0;
    width: 100%;
    height: calc(var(--seen) + var(--water));
    object-fit: cover;
    object-position: 60% 100%;
  }
  .lead {
    position: relative;
    display: grid;
    align-content: start;
    justify-items: center;
    gap: var(--space-3);
    padding: calc(var(--seen) + var(--space-2)) var(--sides) var(--space-4);
    background: linear-gradient(
      transparent calc(var(--seen) - 2.5rem),
      color-mix(in srgb, var(--ground) 82%, transparent) calc(var(--seen) + 1rem),
      var(--ground) calc(var(--seen) + min(var(--water), 9rem))
    );
    text-align: center;
  }
  h1 {
    font: var(--font-home);
  }
  span {
    color: var(--paint-dawn);
  }
  h1 + p {
    /* It stands in one line in the middle of a wide window. */
    max-width: none;
    margin-top: var(--space-2);
    font: var(--font-lead);
    text-wrap: balance;
  }
  /* Side by side they take no height from the picture, and the quests below begin in the first screen. */
  .ways {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    width: min(100%, 46rem);
  }
  .search {
    display: flex;
    flex: 1 0 min(100%, 28rem);
    align-items: center;
    gap: var(--space-3);
    min-height: 4rem;
    padding: 0 var(--space-4);
    border: 0;
    background: var(--ink);
    clip-path: var(--chipped);
    color: var(--ink-dark);
    font: var(--font-lead);
    text-align: left;
    cursor: pointer;
  }
  .search:hover {
    background: var(--beam);
  }
  .search:focus-visible {
    outline-color: var(--ink-dark);
    outline-offset: -7px;
  }
  /* Without scripts there is no search. */
  :global(.scriptless) .search {
    display: none;
  }
  @media (scripting: none) {
    .search {
      display: none;
    }
  }
  svg {
    flex: none;
    width: 1.625rem;
    height: 1.625rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.7;
  }
  @media (max-width: 34rem) {
    .hero {
      --seen: 71vw;
      --water: 30vw;
    }
    h1 {
      font: var(--font-home);
    }
    h1 span {
      display: block;
    }
    .search {
      gap: var(--space-2);
      min-height: 3.5rem;
      padding: 0 var(--space-3);
      font: var(--font-lead);
    }
  }
</style>

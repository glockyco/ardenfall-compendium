<script lang="ts">
  import { picture } from "#lib/pictures.ts";
  import { isDemo } from "#lib/build.ts";
  import { siteName } from "#lib/site.ts";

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
  <div class="lead brushed">
    <div>
      <h1>Ardenfall <span>Compendium</span></h1>
      <p>
        Fan-made wiki, guides, and map for {isDemo ? "the Demo of " : ""}the open-world RPG by
        Spellcast Studios
      </p>
    </div>
    <!-- It opens the window of the search in the header, also before the scripts run. -->
    <button type="button" class="search" command="show-modal" commandfor="search">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6" />
      </svg>
      Search for an item, a person or a place
    </button>
  </div>
</section>

<style>
  /* The quest and the first doors begin without scrolling. */
  img {
    width: 100%;
    height: clamp(16rem, 100svh - 29.5rem, 46vw);
    object-fit: cover;
    object-position: 50% 30%;
  }
  .lead {
    display: grid;
    gap: var(--space-3) var(--space-6);
    padding: var(--space-3) var(--sides) var(--space-4);
    background: var(--ground);
  }
  h1 {
    font: 700 clamp(3.25rem, 5.2vw, 5.5rem) / 0.95 var(--display);
  }
  span {
    color: #ffc9a0;
  }
  p {
    margin-top: 0.5rem;
    text-wrap: balance;
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 3.5rem;
    padding: 0 1.25rem;
    border: 0;
    background: var(--panel-raised);
    clip-path: var(--chipped);
    color: var(--ink-soft);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .search:hover {
    color: var(--beam);
  }
  .search:focus-visible {
    outline-offset: -4px;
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
    width: 1.375rem;
    height: 1.375rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.7;
  }
  @media (min-width: 62.01rem) {
    .lead {
      grid-template-columns: max-content minmax(18rem, 30rem);
      align-items: center;
      justify-content: space-between;
    }
    h1 {
      font-size: clamp(3.25rem, 4.6vw, 5rem);
    }
  }
  @media (max-width: 34rem) {
    img {
      height: clamp(13rem, 100svh - 36rem, 90vw);
      object-position: 60% 42%;
    }
    h1 {
      font-size: min(15vw, 3.5rem);
    }
    h1 span {
      display: block;
    }
  }
</style>

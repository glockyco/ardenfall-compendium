<script lang="ts">
  import Cards from "#lib/full/Cards.svelte";
  import type { homeParts } from "#lib/full/home.server.ts";

  /** Some of the people, creatures, items and places, with a way to all of them. */
  const { parts }: { parts: ReturnType<typeof homeParts> } = $props();
</script>

<div class="kinds">
  {#each parts as { id, title, href, items } (id)}
    <section class={id} aria-labelledby="home-{id}">
      <div class="head">
        <h2 id="home-{id}">{title}</h2>
        <a class="button quiet" {href}>All {title.toLowerCase()}</a>
      </div>
      {#if id === "places"}
        <ul>
          {#each items as { name, href: own, picture }, at (own)}
            <li>
              <a href={own}>
                <img
                  src={picture.src}
                  srcset={picture.srcset}
                  sizes={at === 0
                    ? "(max-width: 62rem) 55vw, 24rem"
                    : "(max-width: 62rem) 36vw, 16rem"}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <span>{name}</span>
              </a>
            </li>
          {/each}
        </ul>
      {:else}<div class="cards"><Cards {items} /></div>{/if}
    </section>
  {/each}
</div>

<style>
  .kinds {
    display: grid;
    gap: var(--space-2);
    padding: 0 var(--sides) calc(var(--space-5) + var(--brush));
  }
  section {
    display: flex;
    flex-direction: column;
    padding: var(--space-3) var(--space-4) var(--space-4);
    background: var(--panel);
    clip-path: var(--chipped);
  }
  .people {
    --sun-person: #c9502f;
    background: var(--crimson);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }
  h2 {
    font-size: var(--title-part);
    line-height: 1;
  }
  .cards {
    --cards: 3;
    --least: 0rem;
    margin-top: auto;
  }
  ul {
    display: grid;
    flex: 1;
    grid-template: 1fr 1fr / 3fr 2fr;
    gap: var(--space-1);
    min-height: 15rem;
  }
  li:first-child {
    grid-row: 1 / 3;
  }
  li a {
    position: relative;
    display: block;
    height: 100%;
    overflow: hidden;
    clip-path: var(--chipped);
    color: var(--ink);
  }
  /* The cut edge hides an outline outside, and the picture one inside, so it lies over both. */
  li a:focus-visible {
    outline: none;
  }
  li a:focus-visible::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 2;
    outline: 3px solid var(--beam);
    outline-offset: -6px;
  }
  li img {
    position: absolute;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--calm);
  }
  li a::after {
    content: "";
    position: absolute;
    inset: 45% 0 0;
    background: linear-gradient(to top, rgb(24 7 10 / 88%) 25%, rgb(24 7 10 / 0%));
  }
  li span {
    position: absolute;
    right: var(--space-2);
    bottom: var(--space-2);
    left: var(--space-2);
    z-index: 1;
    font: 700 var(--title-4) / 1.05 var(--display);
  }
  li a:hover img {
    filter: brightness(1.18);
  }
  @media (min-width: 62.01rem) {
    .kinds {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (max-width: 40rem) {
    section {
      padding: var(--space-3) var(--space-2);
    }
    /* Three to a line leave little room for a long name. */
    .cards {
      --gap: 0.5rem;
      --title-4: min(1.0625rem, 4.3vw);
    }
  }
</style>

<script lang="ts">
  import { useDone } from "#lib/full/done.svelte.ts";
  import type { Photo } from "#lib/full/photos.ts";

  interface Props {
    /** Each region with the addresses of its quests. */
    regions: readonly { id: string; name: string; quests: readonly string[] }[];
    givers: readonly Photo[];
  }
  /** The quests of each region from the start of the game outward, and how many of them the reader has ticked. */
  const { regions, givers }: Props = $props();
  const done = useDone();
  const doneOf = (quests: readonly string[]) => quests.filter((id) => done.has(id)).length;
  const countOf = (quests: readonly string[]) => (doneOf(quests) > 0 ? `${doneOf(quests)} of ${quests.length} done` : `${quests.length} quest${quests.length === 1 ? "" : "s"}`); // prettier-ignore
</script>

<section aria-labelledby="home-quests">
  <h2 id="home-quests"><a href="/quests" data-no-card>Quests</a></h2>
  <ul>
    {#each regions as { id, name, quests } (id)}
      <li><a href="/quests#{id}" data-no-card><b>{name}</b><small>{countOf(quests)}</small></a></li>
    {/each}
  </ul>
  <span class="givers" aria-hidden="true">
    {#each givers as { src, srcset } (src)}<img
        {src}
        {srcset}
        sizes="14rem"
        alt=""
        loading="lazy"
        decoding="async"
      />{/each}
  </span>
</section>

<style>
  section {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100%;
    padding: var(--inset);
    overflow: hidden;
    clip-path: var(--chipped);
    background: linear-gradient(
      160deg,
      color-mix(in srgb, var(--crimson) 82%, var(--accent)),
      var(--crimson) 45%,
      color-mix(in srgb, var(--crimson) 45%, var(--ground))
    );
  }
  h2 {
    margin-bottom: var(--space-2);
    font: var(--font-poster);
  }
  a {
    color: var(--ink);
    text-decoration: none;
  }
  /* The rows share the height that the tiles beside it need. */
  ul {
    position: relative;
    display: grid;
    grid-auto-rows: minmax(2.75rem, 1fr);
    z-index: 1;
    width: min(100%, 18rem);
  }
  li a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    height: 100%;
    border-top: 1px solid color-mix(in srgb, var(--ink) 25%, transparent);
  }
  b {
    font: var(--font-tile);
  }
  small {
    font: var(--font-small);
    white-space: nowrap;
  }
  h2 a:hover,
  li a:hover b {
    color: var(--beam);
  }
  .givers {
    position: absolute;
    inset: 0 0 0 auto;
    width: calc(100% - 22rem);
    container-type: size;
  }
  .givers::before {
    content: "";
    position: absolute;
    bottom: -18cqh;
    left: 50%;
    width: min(100cqw, 104cqh);
    aspect-ratio: 1;
    border-radius: 50%;
    background: linear-gradient(var(--paint-dusk), var(--paint-dusk-deep) 85%);
    translate: -50% 0;
  }
  img {
    --tall: min(78cqh, 56cqw);
    position: absolute;
    bottom: 0;
    left: 50%;
    z-index: 2;
    max-width: none;
    height: var(--tall);
    translate: -50% 0;
    filter: drop-shadow(0 0 0.7rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  img:nth-child(2) {
    z-index: 1;
    translate: calc(-50% - 0.42 * var(--tall)) 0;
    height: calc(0.92 * var(--tall));
  }
  img:nth-child(3) {
    z-index: 1;
    translate: calc(-50% + 0.42 * var(--tall)) 0;
  }
  /* On a tablet they stand below the rows, and a phone has the rows alone. */
  @media (max-width: 75rem) {
    section {
      grid-template-rows: auto auto minmax(17rem, 1fr);
    }
    ul {
      width: 100%;
    }
    .givers {
      position: relative;
      inset: auto;
      width: auto;
      margin: 0 calc(-1 * var(--inset)) calc(-1 * var(--inset));
    }
  }
  @media (max-width: 47.99rem) {
    section {
      grid-template-rows: auto auto;
    }
    .givers {
      display: none;
    }
  }
</style>

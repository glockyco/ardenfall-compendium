<script lang="ts">
  import { endings, toneOf } from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { picture } from "#lib/pictures.ts";
  import { guidePath } from "#lib/site.ts";
  import Medallion from "./Medallion.svelte";

  /** The quest that players ask about most, with the icon of the achievement for each of its endings. */
  /** `hrefs` holds the address of each ending by its id. */
  const { hrefs }: { hrefs: Record<string, string> } = $props();
  const creature = picture("creature");
</script>

<article>
  <!-- The tile has the name and the picture that the card would repeat. -->
  <h2><a href={guidePath} data-no-card>Between a rock and a hard place</a></h2>
  <img
    src={creature.src}
    srcset={creature.srcset}
    sizes="(max-width: 62rem) 90vw, 42rem"
    width="2650"
    height="1600"
    alt="The Giant Creature, a horned fish with whiskers"
    decoding="async"
  />
  <ul>
    {#each endings as { id, pin, achievement } (id)}
      <li>
        <a href={hrefs[id]}>
          <Medallion icon={icons[id]!} tone={toneOf(pin)} />
          <strong>{achievement}</strong>
        </a>
      </li>
    {/each}
  </ul>
</article>

<style>
  article {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    height: 100%;
    padding: var(--space-4) var(--space-3) var(--space-3);
    overflow: hidden;
    clip-path: var(--chipped);
    background: linear-gradient(var(--crimson) 45%, var(--ground) 80%);
    text-align: center;
  }
  /* The creature takes the room that is left, with the low sun behind it. */
  img {
    flex: 1;
    width: 100%;
    min-height: 0;
    object-fit: contain;
    background: radial-gradient(circle closest-side at 50% 46%, #cf5a30 96%, transparent 97%);
  }
  h2 {
    font: 700 clamp(2.25rem, 3.3vw, 3.25rem) / 0.95 var(--display);
    text-wrap: balance;
  }
  h2 a {
    color: var(--ink);
    text-decoration: none;
  }
  /* All of it leads to the quest, but for the endings. */
  h2 a::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  article:has(h2 a:hover) h2 a {
    color: var(--beam);
  }
  h2 a:focus-visible {
    outline: none;
  }
  h2 a:focus-visible::after {
    outline: 3px solid var(--beam);
    outline-offset: -6px;
  }
  /* The gaps between the endings belong to the quest too. */
  ul {
    --medallion: clamp(4.5rem, 7vw, 6.5rem);
    position: relative;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-2);
    pointer-events: none;
  }
  li a {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    color: var(--ink);
    text-decoration: none;
    pointer-events: auto;
  }
  strong {
    margin-top: var(--space-2);
    font: 700 clamp(1.1875rem, 1.5vw, 1.4375rem) / 1.02 var(--display);
    text-wrap: balance;
    transition: color var(--quick);
  }
  li a:hover strong {
    color: var(--beam);
  }
  @media (max-width: 62rem) {
    img {
      flex: none;
      height: clamp(13rem, 45vw, 22rem);
      margin: 0 calc(-1 * var(--space-2));
      width: calc(100% + 2 * var(--space-2));
    }
  }
  @media (max-width: 40rem) {
    article {
      padding: var(--space-3) var(--space-2);
    }
    /* Three and two of them, in the middle. */
    ul {
      --medallion: 5.25rem;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--space-3) var(--space-2);
    }
    li {
      width: calc((100% - 2 * var(--space-2)) / 3);
    }
  }
</style>

<script lang="ts">
  import type { homeQuests } from "#lib/full/home.server.ts";
  import { picture } from "#lib/pictures.ts";

  /** The way to the quests, with one of each region and the creature that blocks the first road. */
  const { quests }: { quests: ReturnType<typeof homeQuests> } = $props();
  const creature = picture("creature");
</script>

<article>
  <h2><a href="/quests" data-no-card>Quests</a></h2>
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
    {#each quests as { name, href, face } (href)}
      <li>
        <a {href}>
          <span>
            <i>
              {#if face}<img
                  src={face.src}
                  srcset={face.srcset}
                  sizes="10rem"
                  alt=""
                  loading="lazy"
                />{/if}
            </i>
          </span>
          <strong>{name}</strong>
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
    background: linear-gradient(var(--crimson) 45%, var(--ground) 82%);
    text-align: center;
  }
  /* The creature takes the room that is left, with the low sun behind it. */
  article > img {
    flex: 1;
    width: 100%;
    min-height: 0;
    object-fit: contain;
    background: radial-gradient(circle closest-side at 50% 46%, #cf5a30 96%, transparent 97%);
  }
  h2 {
    font: 700 clamp(2.75rem, 4.4vw, 4.25rem) / 0.9 var(--display);
  }
  h2 a {
    color: var(--ink);
    text-decoration: none;
  }
  /* All of it leads to the quests, but for the five below. */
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
  span {
    position: relative;
    display: block;
    width: var(--medallion);
    aspect-ratio: 1;
  }
  span::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--tone);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  li:nth-child(1) {
    --tone: var(--tone-blossom);
  }
  li:nth-child(2) {
    --tone: var(--tone-flower);
  }
  li:nth-child(3) {
    --tone: var(--tone-plant);
  }
  li:nth-child(4) {
    --tone: var(--tone-vine);
  }
  li:nth-child(5) {
    --tone: var(--tone-creature);
  }
  i {
    position: absolute;
    inset: 13%;
    overflow: hidden;
    border-radius: 50%;
    background: var(--ground-deep);
  }
  /* So small, the head tells who it is. */
  i img {
    width: 100%;
    height: 100%;
    scale: 1.45;
    transform-origin: 50% 8%;
    object-fit: contain;
    object-position: 50% 100%;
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
  @media (prefers-reduced-motion: no-preference) {
    span::before {
      transition: rotate var(--slow) var(--ease);
    }
    a:hover > span::before {
      rotate: 110deg;
    }
  }
  @media (max-width: 62rem) {
    article > img {
      flex: none;
      height: clamp(13rem, 45vw, 22rem);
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

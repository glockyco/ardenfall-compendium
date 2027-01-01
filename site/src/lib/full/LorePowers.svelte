<script lang="ts">
  import type { LorePost as Post } from "../../../../pipeline/src/publish/document.ts";
  import type { homeWorld } from "./homeworld.server.ts";
  import type { Piece } from "./links.ts";
  import LorePost from "./LorePost.svelte";
  import Pieces from "./Pieces.svelte";

  /** Who rules which part of the world, beside a map of the parts. */
  interface Props {
    text: readonly Piece[];
    post: Post | null;
    all: readonly {
      name: string;
      href: string | undefined;
      rules: readonly string[];
      text: readonly Piece[];
      post: Post | null;
      emblem: string | undefined;
    }[];
    world: ReturnType<typeof homeWorld>;
  }
  const { text, post: first, all, world }: Props = $props();
  const rulersOf = (region: string) =>
    all.flatMap(({ name, rules, emblem }) => emblem && rules.includes(region) ? [{ name, emblem }] : []); // prettier-ignore
</script>

<div class="powers">
  <div>
    {#if text.length > 0}<p><Pieces pieces={text} /></p>{/if}
    {#if first}<div class="added"><LorePost {...first} /></div>{/if}
  </div>
  <a class="ground" href="/map" style:--shape={world.picture.width / world.picture.height}>
    <img src={world.picture.src} srcset={world.picture.srcset} sizes="24rem" alt="Map" />
    {#each world.regions as { name, href, right, down } (name)}
      {@const rulers = rulersOf(href)}
      <b style="left:{right}%;top:{down}%">
        {#if rulers.length > 0}
          <span>
            {#each rulers as ruler (ruler.name)}<img src={ruler.emblem} alt={ruler.name} />{/each}
          </span>
        {/if}
        {name}
      </b>
    {/each}
  </a>
  <ul>
    {#each all as { name, text: about, href, emblem, post } (name)}
      <li>
        {#if emblem}<img src={emblem} alt="" />{/if}
        <div>
          <h3>
            {#if href}<a {href}>{name}</a>{:else}{name}{/if}
          </h3>
          <p><Pieces pieces={about} /></p>
          {#if post}<div class="added"><LorePost {...post} /></div>{/if}
        </div>
      </li>
    {/each}
  </ul>
</div>

<style>
  .powers {
    display: grid;
    gap: var(--space-5);
  }
  ul {
    display: grid;
    gap: var(--space-4);
  }
  li {
    display: grid;
    grid-template-columns: 3.5rem minmax(0, 1fr);
    gap: var(--space-3);
    align-items: start;
  }
  li > img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: contain;
  }
  li > div {
    grid-column: 2;
  }
  h3 {
    font: var(--font-group);
  }
  p {
    margin-top: var(--space-1);
  }
  .added {
    margin-top: var(--space-2);
  }
  /* The words begin where the text above them does, and the line stands beside it. */
  li .added {
    margin-left: calc(-3px - var(--space-3));
  }
  .ground {
    position: relative;
    justify-self: center;
    align-self: start;
    width: min(100%, 19rem);
    aspect-ratio: var(--shape);
  }
  .ground > img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  b {
    position: absolute;
    width: max-content;
    max-width: 8rem;
    translate: -50% -50%;
    color: var(--ink);
    font: var(--font-tile);
    text-align: center;
    text-shadow:
      0 0 0.35rem var(--ground-deep),
      0 0 0.75rem var(--ground-deep);
  }
  span {
    display: flex;
    justify-content: center;
    gap: var(--space-1);
  }
  span img {
    width: 2rem;
    height: 2rem;
    object-fit: contain;
    filter: drop-shadow(0 0 0.2rem var(--ground-deep)) drop-shadow(0 0 0.2rem var(--ground-deep));
  }
  @media (min-width: 62.01rem) {
    /* The two columns of the page. */
    .powers {
      grid-template: auto 1fr / repeat(12, minmax(0, 1fr));
    }
    .powers > * {
      grid-column: 1 / span 7;
    }
    .powers > .ground {
      grid-area: 1 / 8 / span 2 / span 5;
      position: sticky;
      top: 6rem;
      width: min(100%, 24rem);
    }
  }
</style>

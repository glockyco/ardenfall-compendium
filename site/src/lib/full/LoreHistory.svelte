<script lang="ts">
  import type { LorePost as Post } from "../../../../pipeline/src/publish/document.ts";
  import type { Piece } from "./links.ts";
  import LorePost from "./LorePost.svelte";
  import type { Photo } from "./photos.ts";
  import Pieces from "./Pieces.svelte";

  /** What happened, in one line of events for each part of the world, the oldest first. */
  interface Props {
    post: Post | null;
    lines: readonly {
      title: string;
      events: readonly { name: string; when: string; picture: Photo; text: readonly Piece[] }[];
    }[];
  }
  const { post, lines }: Props = $props();
</script>

{#if post}<LorePost {...post} />{/if}
<div class="lines">
  {#each lines as { title, events } (title)}
    <section>
      <h3>{title}</h3>
      <ol>
        {#each events as { when, name, text, picture } (name)}
          <li>
            <!-- The picture is wider than the part of it that shows. -->
            <img src={picture.src} srcset={picture.srcset} sizes="12rem" alt="" loading="lazy" />
            <div>
              <p class="when">{when}</p>
              <h4>{name}</h4>
              <p><Pieces pieces={text} /></p>
            </div>
          </li>
        {/each}
      </ol>
    </section>
  {/each}
</div>

<style>
  .lines {
    display: grid;
    gap: var(--space-5);
    margin-top: var(--space-4);
  }
  h3 {
    font: var(--font-group);
  }
  ol {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-3);
  }
  li {
    display: grid;
    grid-template-columns: clamp(6rem, 24vw, 9rem) minmax(0, 1fr);
    gap: var(--space-3);
    align-items: start;
  }
  img {
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  p {
    margin: 0;
  }
  .when {
    color: var(--ink-soft);
    font: var(--font-label);
  }
  h4 {
    font: var(--font-name);
    margin-block: var(--space-0) var(--space-1);
  }
  @media (min-width: 62.01rem) {
    /* The two columns of the page. */
    .lines {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    section {
      grid-column: span 7;
    }
    section:nth-child(even) {
      grid-column: span 5;
    }
  }
</style>

<script lang="ts">
  import type { CardItem } from "./cards.ts";
  import { hang } from "./gallery.ts";
  import type { Photo } from "./photos.ts";

  interface Props {
    pictures: readonly (CardItem & { picture: Photo })[];
    /** What the address of each picture ends with, so that its arrows stay within a choice. */
    query?: string;
    /** Whether the first one has a line of its own. */
    isLed?: boolean;
  }
  /** Pictures in lines of different heights, as they hang in a gallery. On a phone they stand in pairs. */
  const { pictures, query = "", isLed = true }: Props = $props();
  const hung = $derived(hang(pictures, isLed));
</script>

<ul>
  {#each hung as { one, span, shape, isWhole } (one.href)}
    <li class:whole={isWhole} style:--span={span} style:--shape={shape}>
      <div class="frame">
        <img
          src={one.picture.src}
          srcset={one.picture.srcset}
          sizes="(max-width: 40rem) {isWhole ? 92 : 45}vw, {Math.round((75 * span) / 12)}rem"
          alt=""
          loading="lazy"
          decoding="async"
        />
      </div>
      <h3><a href="{one.href}{query}">{one.name}</a></h3>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: var(--space-1);
    container-type: inline-size;
  }
  li {
    position: relative;
    display: grid;
    align-items: end;
    grid-column: span var(--span);
    height: calc(100cqw / var(--shape));
    overflow: hidden;
    clip-path: var(--chipped);
  }
  .frame {
    position: absolute;
    inset: 0;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: filter var(--calm);
  }
  li:has(a:hover) img {
    filter: brightness(1.18);
  }
  .frame::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: 5rem;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--ground-deep) 85%, transparent) 20%,
      transparent
    );
  }
  /* It has no position, because the link has to span the picture and not the name. */
  h3 {
    z-index: 1;
    padding: 0 var(--space-3) var(--space-2);
    font: var(--font-tile);
  }
  a {
    color: var(--ink);
    text-decoration: none;
  }
  /* The whole picture leads to its page. */
  a::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  a:hover {
    color: var(--beam);
  }
  a:focus-visible {
    outline: none;
  }
  li:has(a:focus-visible)::after {
    content: "";
    position: absolute;
    inset: 0.35rem;
    border: 3px solid var(--beam);
    pointer-events: none;
  }
  /* As on the cards of places, the names stand below the pictures, where they cover nothing. */
  @media (max-width: 40rem) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3) var(--space-2);
    }
    li {
      display: block;
      grid-column: auto;
      height: auto;
      clip-path: none;
    }
    .whole {
      grid-column: 1 / -1;
    }
    .frame {
      position: relative;
      aspect-ratio: 4 / 3;
      clip-path: var(--chipped);
    }
    .whole .frame {
      aspect-ratio: 16 / 9;
    }
    .frame::after {
      content: none;
    }
    h3 {
      padding: var(--space-1) 0 0;
    }
  }
</style>

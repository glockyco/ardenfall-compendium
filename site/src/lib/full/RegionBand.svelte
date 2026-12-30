<script lang="ts">
  import type { Photo } from "./photos.ts";

  interface Props {
    /** The address of the part that it heads. */
    id: string;
    name: string;
    href?: string | undefined;
    picture?: Photo | undefined;
    /** Such as `12 quests`. */
    count: string;
  }
  /** The name of a region before a picture of it, above what a list holds from there. */
  const { id, name, href, picture, count }: Props = $props();
</script>

<header>
  {#if picture}
    <img
      src={picture.src}
      srcset={picture.srcset}
      sizes="(max-width: 62rem) 100vw, 75rem"
      alt=""
      loading="lazy"
      decoding="async"
      style:object-position="50% {50 + 60 * (picture.sky ?? 0)}%"
    />
  {/if}
  <h2 {id}>
    {#if href}<a {href}>{name}</a>{:else}{name}{/if}
  </h2>
  <p>{count}</p>
</header>

<style>
  header {
    position: relative;
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 9rem;
    padding: var(--space-3);
    overflow: hidden;
    clip-path: var(--chipped);
    background: var(--panel);
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  header::before {
    content: "";
    position: absolute;
    inset: 25% 0 0;
    z-index: 1;
    background: linear-gradient(to top, rgb(24 7 10 / 90%) 15%, rgb(24 7 10 / 0%));
  }
  h2,
  p {
    position: relative;
    z-index: 2;
  }
  h2 {
    font: 700 var(--title-part) / 1 var(--display);
  }
  h2 a {
    color: var(--ink);
    text-decoration: none;
  }
  h2 a::after {
    content: "";
    position: absolute;
    inset: -10rem -100vw -1rem;
  }
  header:hover h2 a {
    color: var(--beam);
  }
  p {
    flex: none;
    font-size: var(--text-small);
  }
</style>

<script lang="ts">
  import type { Snippet } from "svelte";
  import PagePicture from "./PagePicture.svelte";
  import type { Photo } from "./photos.ts";

  interface Props {
    /** The name and the kind, which stand above the picture on a phone. */
    title: Snippet;
    picture?: Photo | undefined;
    /** The game's drawing, for something without a picture. */
    icon?: string | undefined;
    alt?: string | undefined;
    /** What it is or does. */
    children?: Snippet | undefined;
  }
  /** The beginning of a page about a thing: its name and what it does, with its picture on the right. */
  const { title, picture, icon, alt = "", children }: Props = $props();
</script>

<header class:pictured={picture ?? icon}>
  <div class="title">{@render title()}</div>
  <div class="picture"><PagePicture {picture} {icon} {alt} /></div>
  <div class="rest">{@render children?.()}</div>
</header>

<style>
  header {
    padding: var(--space-4) var(--sides) var(--space-5);
  }
  .rest {
    max-width: 52rem;
  }
  @media (min-width: 62.01rem) {
    .pictured {
      display: grid;
      grid-template: "title picture" auto "rest picture" 1fr / minmax(0, 1fr) 20rem;
      column-gap: var(--space-5);
    }
    .title {
      grid-area: title;
    }
    .rest {
      grid-area: rest;
    }
    .picture {
      grid-area: picture;
    }
  }
</style>

<script lang="ts">
  import { picture } from "#lib/pictures.ts";

  interface Props {
    /** Its name in `src/lib/assets`. */
    name: string;
    alt: string;
    width: number;
    height: number;
    sizes: string;
    caption?: string;
  }
  /** A capture of the game beside a rule. It keeps its place while it loads. */
  const { name, alt, width, height, sizes, caption }: Props = $props();
</script>

<figure>
  <img {...picture(name)} {sizes} {width} {height} {alt} loading="lazy" />
  {#if caption}<figcaption>{caption}</figcaption>{/if}
</figure>

<style>
  figure {
    margin: 0;
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    clip-path: var(--chipped);
  }
  figcaption {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>

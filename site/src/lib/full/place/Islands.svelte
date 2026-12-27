<script lang="ts">
  import Facts from "../Facts.svelte";
  import Opening from "../Opening.svelte";
  import Part from "../Part.svelte";
  import Pieces from "../Pieces.svelte";
  import PlaceFrame from "./PlaceFrame.svelte";
  import SpotRows from "./SpotRows.svelte";
  import type { IslandsData } from "./views.ts";

  /** The islands in the sky: the way to each on the map, then what each one holds. */
  const { data }: { data: IslandsData } = $props();
</script>

<PlaceFrame
  head={data.head}
  name={data.name}
  picture={data.picture}
  marked={data.marks}
  others={data.islands.flatMap(({ rows, beasts }) => [...rows, ...beasts])}
  names={data.names}
  worldMap={data.worldMap}
>
  {#snippet above()}
    <Opening pieces={data.intro} />
    <Facts facts={data.facts} isWide />
  {/snippet}
  {#snippet beside(shows)}
    <Part id="up" title="The way up"><SpotRows rows={data.marks} {shows} /></Part>
    <Part id="down" title="The way down">
      {#each data.down as line, at (at)}<p><Pieces pieces={line} /></p>{/each}
    </Part>
  {/snippet}
  {#snippet below(shows)}
    {#each data.islands as { id, name, picture, alt, rows, beasts } (id)}
      <Part {id} title={name}>
        <div class="island">
          <img
            src={picture.src}
            srcset={picture.srcset}
            sizes="(max-width: 62rem) 92vw, 42rem"
            width={picture.width}
            height={picture.height}
            {alt}
            loading="lazy"
          />
          <div><SpotRows rows={[...rows, ...beasts]} {shows} /></div>
        </div>
      </Part>
    {/each}
  {/snippet}
</PlaceFrame>

<style>
  .island {
    --columns: 1;
    display: grid;
    gap: var(--space-3) var(--space-5);
  }
  img {
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  p + p {
    margin-top: var(--space-2);
  }
  /* The columns of `Page`: the picture has seven of them. */
  @media (min-width: 62.01rem) {
    .island {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: start;
    }
    img {
      grid-column: span 7;
    }
    .island > div {
      grid-column: span 5;
    }
  }
</style>

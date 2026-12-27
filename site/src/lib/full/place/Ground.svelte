<script lang="ts">
  import Cards from "../Cards.svelte";
  import Facts from "../Facts.svelte";
  import Opening from "../Opening.svelte";
  import Part from "../Part.svelte";
  import type { PlaceCard } from "../rows.ts";
  import PlaceFrame from "./PlaceFrame.svelte";
  import SpotRows from "./SpotRows.svelte";
  import type { GroundData } from "./views.ts";

  /** A cave or a wild area: why to go there, how strong its creatures are, and what lies there for the taking. */
  const { data }: { data: GroundData } = $props();
  const marked = $derived([...data.beside, ...data.across].flatMap(({ rows }) => rows));
  /** What lies in the cave. An empty one opens on its entrance. */
  const inner = $derived(marked.filter(({ spots }) => spots.some(({ inside }) => inside)));
</script>

<PlaceFrame
  head={data.head}
  name={data.name}
  picture={data.picture}
  marked={[...marked, ...data.beasts, ...data.unlisted]}
  first={inner.length > 0 ? inner : undefined}
  others={[...data.near]}
  centre={data.centre}
  names={data.names}
  worldMap={data.worldMap}
  insides={data.insides}
>
  {#snippet above()}
    <Opening pieces={data.intro} />
    <Facts facts={data.facts} isWide />
  {/snippet}
  {#snippet beside(shows)}
    {#each data.beside as { id, title, rows, picture } (id)}
      <Part {id} {title}>
        {#if picture}
          <img
            src={picture.src}
            srcset={picture.srcset}
            sizes="(max-width: 62rem) 92vw, 30rem"
            width={picture.width}
            height={picture.height}
            alt={picture.alt}
            loading="lazy"
          />
        {/if}
        <SpotRows {rows} {shows} />
      </Part>
    {/each}
  {/snippet}
  {#snippet below(shows)}
    {#each data.across as { id, title, rows } (id)}
      <Part {id} {title}><SpotRows {rows} {shows} /></Part>
    {/each}
    {#if data.beasts.length > 0}
      <Part id="creatures" title="Creatures">
        <Cards items={data.beasts as PlaceCard[]} chosen={shows.chosen} onShow={shows.onShow} />
      </Part>
    {/if}
    {#if data.near.length > 0}
      <Part id="near" title="Nearby"><Cards items={data.near} /></Part>
    {/if}
  {/snippet}
</PlaceFrame>

<style>
  img {
    width: 100%;
    height: auto;
    margin-bottom: var(--space-3);
    clip-path: var(--chipped);
  }
</style>
